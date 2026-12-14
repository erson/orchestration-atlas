"""Collect six complete UTC calendar months on each project's default branch."""

from datetime import timedelta
import json
import os
import time

if __package__:
    from . import update
else:
    import update


def intervals(today):
    end = today.replace(day=1)
    months = []
    for _ in range(6):
        last = end - timedelta(days=1)
        end = last.replace(day=1)
        months.append((end.isoformat() + "T00:00:00Z", last.isoformat() + "T23:59:59Z"))
    return months[::-1]


def fetch(repos, periods):
    fields = []
    args = []
    values = {}
    for i, (start, stop) in enumerate(periods):
        args.extend([f"$a{i}:GitTimestamp!", f"$b{i}:GitTimestamp!"])
        values[f"a{i}"], values[f"b{i}"] = start, stop
        fields.append(f"m{i}: history(since:$a{i},until:$b{i}) {{totalCount}}")
    queries = []
    for i, repo in enumerate(repos):
        args.extend([f"$o{i}:String!", f"$n{i}:String!"])
        values[f"o{i}"], values[f"n{i}"] = update.split_repo(repo)
        queries.append(f"r{i}:repository(owner:$o{i},name:$n{i}) {{isPrivate createdAt "
                       "defaultBranchRef {target {... on Commit {" + " ".join(fields) + "}}}}")
    query = "query(" + ",".join(args) + ") {" + "\n".join(queries) + "}"
    try:
        data, errors = update.graphql(query, values, retry_transient=len(repos) == 1)
    except update.GhError as error:
        if len(repos) == 1 or error.code not in update.TRANSIENT | {None}:
            raise
        mid = len(repos) // 2
        return {**fetch(repos[:mid], periods), **fetch(repos[mid:], periods)}
    if any(e.get("type") != "NOT_FOUND" for e in errors):
        print("Some repository history fields were unavailable", flush=True)
    records = {}
    for i, repo in enumerate(repos):
        entry = data.get(f"r{i}")
        if not entry or entry["isPrivate"]:
            continue
        target = (entry.get("defaultBranchRef") or {}).get("target") or {}
        counts = [(target.get(f"m{n}") or {}).get("totalCount") for n in range(len(periods))]
        if all(isinstance(n, int) and n >= 0 for n in counts):
            # The repository did not yet exist on GitHub in earlier months.
            records[repo.lower()] = [n if entry["createdAt"] <= stop else None
                                     for n, (_, stop) in zip(counts, periods)]
    return records


def main():
    path = update.ROOT / "data/monthly-commits.json"
    periods = intervals(update.TODAY)
    months = [start[:7] for start, _ in periods]
    cached = json.loads(path.read_text(encoding="utf-8")) if path.exists() else {}
    previous = cached.get("repos", {}) if cached.get("months") == months else {}
    projects = json.loads(update.PROJECTS_FILE.read_text(encoding="utf-8"))["projects"]
    metrics = json.loads(update.METRICS_FILE.read_text(encoding="utf-8"))["repos"]
    # Recheck inaccessible projects through the existing metrics rotation.
    eligible = {p["repo"].lower(): p["repo"] for p in projects
                if not metrics.get(p["repo"].lower(), {}).get("error")}
    records = {key: previous[key] for key in eligible if key in previous}
    update.DEADLINE = time.monotonic() + 265
    progress = path.with_suffix(".tmp")
    if progress.exists():
        partial = json.loads(progress.read_text(encoding="utf-8"))
        if partial.get("months") == months:
            records.update({k: v for k, v in partial["repos"].items() if k in eligible})
    pending = [name for key, name in eligible.items() if key not in records]
    for start in range(0, len(pending), 12):
        batch = pending[start:start + 12]
        records.update(fetch(batch, periods))
        update.write_atomic(progress, json.dumps({"months": months, "repos": records}))
        if start % 120 == 0:
            print(f"{len(records)} histories available", flush=True)
    coverage = f"{months[0]} through {months[-1]}: {len(records)}/{len(eligible)} eligible projects"
    print(coverage)
    if os.getenv("GITHUB_STEP_SUMMARY"):
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as log:
            print("## Monthly commit coverage\n\n" + coverage, file=log)
    if not eligible or len(records) < len(eligible) * .9:
        raise RuntimeError("Incomplete monthly run, retaining the previous dataset")
    if len(records) < len(eligible):
        print(f"::warning::{len(eligible) - len(records)} monthly histories missing. Retrying next run.")
    if records != previous:
        output = {"months": months, "repos": records}
        update.write_atomic(path, json.dumps(output, indent=2, sort_keys=True, ensure_ascii=False) + "\n")
    progress.unlink(missing_ok=True)
    print(f"{months[0]} through {months[-1]}: {len(records)} histories for {len(projects)} projects")


if __name__ == "__main__":
    main()
