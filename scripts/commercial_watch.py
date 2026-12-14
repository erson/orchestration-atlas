"""Monitor reviewed plan pages. Candidate links stay in the review queue."""
import argparse
import hashlib
from html.parser import HTMLParser
from http.client import HTTPException
import json
import os
import re
import time
from urllib.parse import urlsplit
from urllib.request import Request, build_opener, HTTPRedirectHandler
from concurrent.futures import ThreadPoolExecutor

if __package__:
    from . import update
else:
    import update

STORE = update.ROOT / "data/commercial-watch.json"
SEARCHES = (
    '"parallel coding agents" "pricing" in:readme',
    '"agent orchestration" "paid" in:readme',
    '"multiple agents" "pricing" "worktrees" in:readme',
)
SIGNAL = re.compile(r"(?i)(?:[$€£]\s?\d[\d,.]*|\b\d[\d,.]*\s?(?:USD|EUR|GBP)\b|"
                    r"\b(?:free|starter|pro|team|enterprise|business|premium|ultra|max|plus|"
                    r"monthly|yearly|per seat|per month|contact sales|usage.based|one.time)\b)")


class SameSite(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        old, new = urlsplit(req.full_url), urlsplit(newurl)
        if new.scheme != "https" or new.hostname.removeprefix("www.") != old.hostname.removeprefix("www."):
            return None
        return super().redirect_request(req, fp, code, msg, headers, newurl)


class PriceText(HTMLParser):
    def __init__(self):
        super().__init__()
        self.skip = 0
        self.words = []

    def handle_starttag(self, tag, attrs):
        if tag in ("script", "style", "head", "svg", "template"):
            self.skip += 1

    def handle_endtag(self, tag):
        if tag in ("script", "style", "head", "svg", "template"):
            self.skip = max(0, self.skip - 1)

    def handle_data(self, text):
        if not self.skip:
            self.words.append(text)

    def fingerprint(self):
        text = " ".join(" ".join(self.words).lower().split())
        signals = SIGNAL.findall(text)
        if not signals:
            return None
        return hashlib.sha256("|".join(signals).encode()).hexdigest()


def check(item):
    # Only fetch plan links from the curated document, never search results.
    try:
        req = Request(item["pricing"], headers={"User-Agent": "OrchestrationAtlas/1.0 (public plan check)"})
        with build_opener(SameSite()).open(req, timeout=10) as response:
            body = response.read(2_000_001)
            if len(body) > 2_000_000:
                return None
            parser = PriceText()
            parser.feed(body.decode("utf-8", errors="replace"))
            parser.close()
            return parser.fingerprint()
    except (OSError, ValueError, HTTPException):
        return None


def observation(item, prior, digest, day):
    key = [item["pricing"], item["plan"]]
    old = prior if prior.get("source") == key else {}
    baseline = old.get("baseline") or digest
    changed = digest != baseline if digest else old.get("changed", False)
    return {"source": key, "baseline": baseline, "changed": changed,
            "last_ok": day if digest else old.get("last_ok"), "readable": bool(digest)}


def candidate_evidence(repo, homepage, readme):
    """Require both an orchestration claim and a first-party billing signal."""
    if not readme or re.search(r"(?i)/(awesome|list-|.*-news)", repo):
        return False
    if not re.search(r"(?i)(parallel|orchestrat\w*|multiple|multi)[ -](?:\w+[ -]){0,3}agents?", readme):
        return False
    host = re.escape(homepage.removeprefix("www."))
    return bool(re.search(rf"(?i)https://(?:[\w-]+\.)*{host}/(?:[\w-]+/)*(?:pricing|plans|billing)\b", readme)
                or re.search(r"(?im)^#{1,4} .*(?:pricing|paid plans).*$[\s\S]{0,500}?\$\d", readme))


def discover(products, repos):
    hosts = {urlsplit(t[k]).hostname.removeprefix("www.") for t in products for k in ("url", "pricing")}
    known = {re.sub(r"[^a-z0-9]", "", t["name"].lower()) for t in products}
    pending = {}
    for search in SEARCHES:
        data, errors = update.graphql("""
        query($q:String!) { search(query:$q,type:REPOSITORY,first:35) {
          nodes { ... on Repository {nameWithOwner homepageUrl isPrivate} }
        }}""", {"q": search + " archived:false fork:false stars:>=10 sort:updated"})
        if errors:
            raise ValueError("Commercial discovery returned incomplete data")
        for result in data["search"]["nodes"]:
            if not result or result.get("isPrivate"):
                continue
            repo = result["nameWithOwner"]
            try:
                home = urlsplit(result.get("homepageUrl") or "")
            except ValueError:
                continue
            if home.scheme != "https" or not home.hostname or home.hostname in ("github.com","github.io"):
                continue
            if (repo.lower() in repos or not update.REPO_NAME.fullmatch(repo)
                    or home.hostname.removeprefix("www.") in hosts
                    or re.sub(r"[^a-z0-9]", "", repo.split("/")[1].lower()) in known):
                continue
            pending[repo] = home.hostname
    results = []
    names = sorted(pending, key=str.lower)
    for start in range(0, len(names), update.README_BATCH):
        texts = update.fetch_readmes(names[start:start+update.README_BATCH])
        results.extend(k for k, text in texts.items() if candidate_evidence(k, pending[k], text))
    return results


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--acknowledge", metavar="PRODUCT", help="accept a manually reviewed plan page")
    args = parser.parse_args()
    guide = update.parse_commercial((update.ROOT/"COMMERCIAL.md").read_text(encoding="utf-8"))
    old = json.loads(STORE.read_text(encoding="utf-8")) if STORE.exists() else {}
    previous = old.get("products", {})
    day = update.TODAY.isoformat()
    if args.acknowledge:
        item = next((p for p in guide["products"] if p["name"] == args.acknowledge), None)
        if not item or not (digest := check(item)):
            raise SystemExit("Unknown product or unreadable pricing page")
        old.setdefault("products", {})[item["name"]] = observation(item, {}, digest, day)
        update.write_atomic(STORE, json.dumps(old, indent=2, sort_keys=True) + "\n")
        return
    products = guide["products"]
    with ThreadPoolExecutor(max_workers=4) as pool:
        results = {p["name"]: observation(p, previous.get(p["name"],{}), digest, day)
                   for p, digest in zip(products, pool.map(check, products))}
    changes = [name for name,r in results.items() if r["changed"]]
    missing = [name for name,r in results.items() if not r["readable"]]
    indexed = json.loads(update.PROJECTS_FILE.read_text(encoding="utf-8"))["projects"]
    update.DEADLINE = time.monotonic()+90
    candidates = discover(products, {p["repo"].lower() for p in indexed})
    new = set(candidates) - set(old.get("candidates", []))
    report = ["## Commercial guide", f"{len(results)-len(missing)}/{len(results)} pricing pages readable.",
              "Plan signals changed: " + (", ".join(changes) or "none"),
              "Manual check needed: " + (", ".join(missing) or "none"),
              f"### Leads to review ({len(candidates)}, {len(new)} new)",
              "README search matches only. Verify orchestration and a paid offering before listing.",
              *(f"- [{repo}](https://github.com/{repo})" + (" (new)" if repo in new else "") for repo in candidates)]
    print("\n".join(report))
    if os.getenv("GITHUB_STEP_SUMMARY"):
        with open(os.environ["GITHUB_STEP_SUMMARY"],"a",encoding="utf-8") as log:
            print("\n\n".join(report), file=log)
    if len(missing)==len(results):
        raise SystemExit("No pricing evidence retrieved. Kept the prior watch file.")
    update.write_atomic(STORE, json.dumps({"date":day,"products":results,"candidates":candidates},
                                         indent=2,sort_keys=True)+"\n")


if __name__ == "__main__":
    main()
