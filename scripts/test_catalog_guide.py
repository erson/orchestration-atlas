"""Offline regression checks for the README guide and the weekly link summary."""

import unittest

from scripts import update


class CatalogGuideTests(unittest.TestCase):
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

    def test_closed_source_rows_do_not_need_metrics(self):
        closed = {"id": "example-pro", "name": "Example Pro", "category": "desktop", "origin": "manual",
                  "source_type": "closed", "url": "https://example.com/", "license": "Proprietary",
                  "description": "Commercial control plane.", "features": ["Desktop app"]}
        rows = update.build_rows([closed], {})
        self.assertEqual(len(rows), 1)
        row = rows[0]
        self.assertEqual(row["repo"], "")
        self.assertEqual(row["status"], "Closed source")
        self.assertEqual(row["license"], "Proprietary")
        self.assertEqual(row["features"], ["Desktop app"])
        self.assertEqual(update.tracked_projects([closed]), [])

    def test_closed_source_rows_strip_repository_metrics(self):
        closed = {"id": "example-pro", "name": "Example Pro", "category": "desktop", "origin": "manual",
                  "source_type": "closed", "url": "https://example.com/", "license": "Proprietary",
                  "description": "Commercial control plane.", "features": ["Desktop app"],
                  "stars": 999999, "commits_90d": 999, "top_author_share": 1.0}
        row = update.build_rows([closed], {})[0]
        for key in ("stars", "commits_90d", "top_author_share"):
            self.assertNotIn(key, row)

    def test_malformed_closed_source_repo_is_not_tracked(self):
        malformed = {"id": "bad", "repo": "org/not-a-fetch-target", "source_type": "closed"}
        self.assertEqual(update.tracked_projects([malformed]), [])

    def test_closed_source_url_validation_rejects_browser_breaking_urls(self):
        base = {"id": "example-pro", "name": "Example Pro", "category": "desktop", "origin": "manual",
                "source_type": "closed", "url": "https://example.com/", "license": "Proprietary",
                "description": "Commercial control plane.", "features": []}
        categories = [{"id": "desktop", "title": "Desktop"}]
        for url in ("https://example.com:nope/", "https://example.com/a path", "https://example.com/\n", "https://exa%mple.com/"):
            project = {**base, "url": url}
            problems = update.check_data({"categories": categories, "projects": [project]})
            self.assertTrue(any("url" in problem for problem in problems), (url, problems))

    def test_top_by_stars_uses_only_measured_rows(self):
        rows = [{"name": "Closed", "repo": "", "origin": "manual", "category": "desktop", "status": "Closed source"},
                {"name": "Measured", "repo": "org/measured", "origin": "manual", "category": "desktop", "status": "Active", "stars": 2}]
        self.assertIn("Measured", update.top_by_stars(rows))
        self.assertNotIn("Closed", update.top_by_stars(rows))

    def test_markdown_url_encodes_parentheses(self):
        self.assertEqual(update.markdown_url("https://example.com/a(1)|b"), "https://example.com/a%281%29%7Cb")

    def test_readme_marks_closed_source_entries(self):
        projects = [
            {"id": "example-pro", "name": "Example Pro", "category": "desktop", "origin": "manual",
             "source_type": "closed", "url": "https://example.com/", "license": "Proprietary",
             "description": "Commercial control plane.", "features": ["Desktop app"]},
            {"repo": "org/live", "name": "Live", "category": "desktop", "origin": "discovered",
             "description": "Repository-backed tool."},
        ]
        doc = {"projects": projects, "categories": [{"id": "desktop", "title": "Desktop"}]}
        rows = update.build_rows(projects, {"org/live": {"url": "https://github.com/org/live",
                                                         "last_commit_at": update.NOW.isoformat()}})
        readme = update.render_readme(doc, rows, {})
        self.assertIn("including 1 manually curated closed-source product", readme)
        self.assertIn("[Example Pro](https://example.com/) | 🔒 Closed source", readme)
        self.assertIn("🔒 Closed-source entries are manually curated", readme)
