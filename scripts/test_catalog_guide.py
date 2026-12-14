"""Offline regression checks for the catalog, README guide and weekly link summary."""

import base64
import json
import unittest
import xml.etree.ElementTree as ET
from datetime import date
from unittest.mock import patch

from scripts import monthly_commits, update


class CatalogGuideTests(unittest.TestCase):
    def test_commercial_guide_embeds_documented_links_separately(self):
        guide = (update.ROOT / "COMMERCIAL.md").read_text(encoding="utf-8")
        page = update.render_explorer({"categories": []}, [], weeks=[])
        data = json.loads(page.split('id="catalog">', 1)[1].split("</script>", 1)[0])
        self.assertEqual(data["projects"], [])
        commercial = data["commercial"]
        self.assertEqual(len(commercial["products"]), guide.count("- **["))
        self.assertIn('href="#commercial"', page)
        for product in commercial["products"]:
            self.assertIn(f"**[{product['name']}]({product['url']})**", guide)
            self.assertIn(f"[{product['plan']}]({product['pricing']})", guide)
            self.assertIn(product["group"], commercial["groups"])

    def test_commercial_guide_rejects_bad_counts_duplicates_and_non_https_links(self):
        entry = "- **[Tool](https://test.example/docs)** — Runs agents. [Pro](https://test.example/plans)"
        header = "**1 candidates reviewed on 14 December 2026**\n## Editors\n"
        for text in (header, header.replace("1 candidates", "2 candidates") + entry + "\n" + entry,
                     header + entry.replace("https://test.example/docs", "javascript:alert(1)"),
                     header + entry.replace("https://test.example/plans", "file:///local")):
            with self.subTest(markdown=text), self.assertRaises(ValueError):
                update.parse_commercial(text)

    def test_history_uses_complete_utc_months_including_leap_day(self):
        periods = monthly_commits.intervals(date(2024, 3, 12))
        self.assertEqual(len(periods), 6)
        self.assertEqual(periods[0][0], "2023-09-01T00:00:00Z")
        self.assertEqual(periods[-1], ("2024-02-01T00:00:00Z", "2024-02-29T23:59:59Z"))

    def test_history_distinguishes_zero_missing_and_pre_creation_months(self):
        def data(counts):
            target = {f"m{i}": {"totalCount": n} for i, n in enumerate(counts)}
            return {"createdAt": "2024-01-01T00:00:00Z", "isPrivate": False,
                    "defaultBranchRef": {"target": target}}

        repos = ["Org/New", "Org/NoData", "Org/Unavailable", "Org/Private"]
        response = {"r0": data([30, 20, 10, 4, 0, 7]), "r1": data([0, 1]),
                    "r2": None, "r3": {"isPrivate": True}}
        periods = monthly_commits.intervals(date(2024, 3, 1))
        with patch.object(update, "graphql", return_value=(response, [])):
            result = monthly_commits.fetch(repos, periods)
        self.assertEqual(result, {"org/new": [None, None, None, None, 0, 7]})

    def test_embedded_history_matches_the_stored_series(self):
        stored = json.loads((update.ROOT / "data/monthly-commits.json").read_text(encoding="utf-8"))
        key = next(iter(stored["repos"]))
        site = update.render_explorer({"categories": []}, [{"repo": key.upper()}], weeks=[])
        payload = json.loads(site.split('id="catalog">', 1)[1].split("</script>", 1)[0])
        self.assertEqual(payload["months"], stored["months"])
        self.assertEqual(payload["projects"][0]["monthly"], stored["repos"][key])

    def test_catalog_embeds_responsive_illustrations_brand_and_font(self):
        doc = json.loads(update.PROJECTS_FILE.read_text(encoding="utf-8"))
        site = update.render_explorer(doc, [], weeks=[])
        self.assertNotIn("asset:", site)
        self.assertNotIn("__CATALOG_", site)
        self.assertNotIn("__EXPLORER_MODULES__", site)
        self.assertIn("data:font/woff2;base64,", site)
        self.assertIn('media="(max-width: 700px)" srcset="data:image/webp;base64,', site)
        covers = ["covers/" + category["id"] for category in doc["categories"]]
        for name in ["plaza", "mobile", *covers]:
            image = update.ROOT / "assets/catalog" / (name + ".webp")
            data = image.read_bytes()
            self.assertEqual(data[8:12], b"WEBP")
            self.assertTrue(base64.b64encode(data).decode("ascii") in site, image.name)
        for name in ("wordmark", "compass"):
            logo = (update.ROOT / "assets/catalog" / (name + ".svg")).read_bytes()
            svg = ET.fromstring(logo)
            self.assertEqual(svg.find("{*}title").text, update.TITLE)
            self.assertIsNone(svg.find(".//{*}image"))
            self.assertTrue(base64.b64encode(logo).decode("ascii") in site, name)

    def test_activity_graph_counts_the_entire_index_and_matches_alt_text(self):
        rows = [{"status": status} for status in ("Active", "Active", "Archived", "Not fetched")]
        chart = ET.fromstring(update.render_activity(rows))
        labels = [node.text for node in chart.findall(".//{*}text")]
        self.assertIn("All 4 projects", labels)
        self.assertIn("50%", labels)
        self.assertEqual(labels.count("25%"), 2)
        self.assertIn("Not fetched", labels)
        self.assertEqual(sum(path.get("d").count("M") for path in chart.findall(".//{*}path")), len(rows))
        self.assertIn(update.activity_summary(update.activity_counts(rows)), chart.find("{*}title").text)
        self.assertNotIn("Not fetched", update.render_activity([]))

    def test_readme_uses_the_site_guide_and_illustrated_routes(self):
        doc = json.loads(update.PROJECTS_FILE.read_text(encoding="utf-8"))
        rows = update.build_rows(doc["projects"], {})
        readme = update.render_readme(doc, rows, [])
        for name in ("wordmark.svg", "wordmark-dark.svg"):
            self.assertIn(f"assets/catalog/{name}", readme)
            ET.parse(update.ROOT / "assets/catalog" / name)
        for route in ("projectMap", "insights", "commercial"):
            self.assertIn(f'href="{update.EXPLORER_URL}#{route}"', readme)
        for name in ["projectMap", "insights", "commercial", *(c["id"] for c in doc["categories"])]:
            path = f"assets/catalog/readme/{name}.webp"
            self.assertIn(f'src="{path}"', readme)
            self.assertEqual((update.ROOT / path).read_bytes()[8:12], b"WEBP")
        guide = update.parse_commercial((update.ROOT / "COMMERCIAL.md").read_text(encoding="utf-8"))
        self.assertIn(f"{len(guide['products'])} commercial tools", readme)

    def test_task_links_open_full_categories_and_counts_link_to_readme(self):
        projects = [{"repo": f"org/{name}", "name": name, "origin": "awesome-list",
                     "category": "terminal"} for name in ("A", "B", "C")]
        doc = {"projects": projects, "categories": [{"id": "terminal", "title": "Terminal & CLI"}]}
        cache = {"org/a": {"fetched_at": "2026-10-01T00:00:00Z", "last_commit_at": "2026-09-01T00:00:00Z"},
                 "org/b": {"archived": True}, "org/c": {"url": "https://github.com/new/C"}}
        readme = update.render_readme(doc, update.build_rows(projects, cache), {})
        guide = readme.split("## Choose a task\n", 1)[1].split("## Read the signals", 1)[0]
        self.assertIn(f"[{update.TASKS['terminal']}]({update.EXPLORER_URL}?category=terminal#directory)", guide)
        self.assertIn("[1/3](#terminal--cli)", guide)
        self.assertNotIn("compare=", guide)
        self.assertNotIn("github.com/", guide)
        self.assertIn("](assets/activity.svg)", readme)

    def test_weekly_counts_use_only_indexed_repositories(self):
        projects = [{"repo": f"Org/{name}"} for name in ("Moved", "Gone", "Retry", "Pending")]
        cache = {
            "org/moved": {"full_name": "New/Name", "archived": True},
            "org/gone": {"error": 404},
            "org/retry": {"full_name": "org/retry", "last_error": 502},
            "org/removed": {"archived": True},
        }
        summary = update.weekly_link_summary(projects, cache)
        for label in ("Moved", "Unavailable", "Archived", "Fetch failed with a previous snapshot",
                      "Awaiting a first fetch"):
            self.assertIn(f"{label}: 1", summary)

    def test_directory_keeps_all_projects_and_uses_the_current_url(self):
        projects = [{"repo": f"org/{name}", "name": name, "origin": "discovered", "category": "desktop"}
                    for name in ("Live", "Archived", "Gone")]
        doc = {"projects": projects, "categories": [{"id": "desktop", "title": "Desktop"}]}
        rows = update.build_rows(projects, {"org/live": {"url": "https://github.com/new/live"},
                                             "org/archived": {"archived": True}, "org/gone": {"error": 404}})
        readme = update.render_readme(doc, rows, {})
        directory = readme.split("## Desktop\n", 1)[1].split("</details>", 1)[0]
        self.assertIn("[Live](https://github.com/new/live)", directory)
        self.assertIn("[Archived](https://github.com/org/Archived)", directory)
        self.assertIn("[Gone](https://github.com/org/Gone)", directory)
