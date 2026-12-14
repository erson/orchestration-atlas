"""Offline regression checks for the README guide and the weekly link summary."""

import unittest
import xml.etree.ElementTree as ET

from scripts import update


class CatalogGuideTests(unittest.TestCase):
    def test_activity_graph_counts_the_entire_index_and_matches_alt_text(self):
        rows = [{"status": status} for status in ("Active", "Active", "Archived", "Not fetched")]
        chart = ET.fromstring(update.render_activity(rows))
        labels = [node.text for node in chart.findall(".//{*}text")]
        self.assertIn("All 4 projects", labels)
        self.assertIn("50%", labels)
        self.assertEqual(labels.count("25%"), 2)
        self.assertIn("Not fetched", labels)
        self.assertIn(update.activity_summary(update.activity_counts(rows)), chart.find("{*}title").text)
        self.assertNotIn("Not fetched", update.render_activity([]))

    def test_task_links_and_comparison_use_catalog_ids(self):
        projects = [{"repo": f"org/{name}", "name": name, "origin": "awesome-list",
                     "category": "terminal", "guide_task": "Try it."} for name in ("A", "B", "C")]
        doc = {"projects": projects, "categories": [{"id": "terminal", "title": "Terminal & CLI"}]}
        cache = {"org/a": {"fetched_at": "2026-10-01T00:00:00Z", "last_commit_at": "2026-09-01T00:00:00Z"},
                 "org/b": {"archived": True}, "org/c": {"url": "https://github.com/new/C"}}
        readme = update.render_readme(doc, update.build_rows(projects, cache), {})
        self.assertIn("?compare=org/A&compare=org/C#shortlist", readme)
        self.assertIn("?category=terminal#directory", readme)
        self.assertIn("](#terminal--cli) | **1**/3 |", readme)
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

    def test_guide_uses_the_current_url_and_omits_unavailable_tools(self):
        projects = [{"repo": f"org/{name}", "name": name, "origin": "discovered", "category": "desktop",
                     "guide_task": f"Example for {name}."} for name in ("Live", "Archived", "Gone")]
        doc = {"projects": projects, "categories": [{"id": "desktop", "title": "Desktop"}]}
        rows = update.build_rows(projects, {"org/live": {"url": "https://github.com/new/live"},
                                             "org/archived": {"archived": True}, "org/gone": {"error": 404}})
        readme = update.render_readme(doc, rows, {})
        guide = readme.split("## Choose a task\n", 1)[1].split("| I want to", 1)[0]
        self.assertIn("[Live](https://github.com/new/live)", guide)
        self.assertIn("Example for Live.", guide)
        self.assertNotIn("Example for Archived.", guide)
        self.assertNotIn("Example for Gone.", guide)
