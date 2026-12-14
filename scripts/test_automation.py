"""Network-free tests for automated updates and their failure paths."""
from contextlib import redirect_stdout
from datetime import date
from io import StringIO
import json
import os
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from scripts import commercial_watch as watch, monthly_commits, readme_editor as editor, update


class EditorTests(unittest.TestCase):
    items = [{"kind": "added", "repo": "org/new"},
             {"kind": "release", "repo": "org/new", "day": "2026-12-13"},
             {"kind": "pending", "repo": "org/pending"}]

    def test_accepts_wrapped_and_structured_answers(self):
        draft = {"layout": "bullets", "indices": [2, 0]}
        for value in (draft, json.dumps(draft), "```json\n" + json.dumps(draft) + "\n```",
                      [{"type": "text", "text": json.dumps(draft)}]):
            chosen = editor.parse_selection(value, self.items)
            self.assertEqual(chosen["items"], [self.items[2], self.items[0]])

    def test_refuses_fabricated_duplicate_or_invalid_indices(self):
        for indices in ([1, 1], [-1], [False], [3], [], ["example/project"]):
            with self.assertRaises(ValueError):
                editor.parse_selection({"layout": "table", "indices": indices}, self.items)

    def test_broken_response_still_publishes_verified_facts_once(self):
        with TemporaryDirectory() as folder, patch.dict(os.environ, {"ZENMUX_API_KEY": "test"}), \
                patch.object(editor, "STATE", Path(folder)/"brief.json"), \
                patch.object(editor, "git", return_value="f"*40), \
                patch.object(editor, "facts", return_value=self.items), \
                patch.object(editor, "choose", side_effect=json.JSONDecodeError("PRIVATE", "", 0)) as call:
            log = StringIO()
            with redirect_stdout(log):
                self.assertIn("local selection", editor.main())
                self.assertIn("already published", editor.main())
            self.assertEqual(call.call_count, 1)
            self.assertNotIn("PRIVATE", log.getvalue())
            self.assertIn("::warning::", log.getvalue())
            state = json.loads(editor.STATE.read_text())
            self.assertEqual(state["items"], [self.items[0], self.items[2]])
            self.assertIn("#changes", editor.render(state))

    def test_local_data_corruption_is_not_a_provider_fallback(self):
        with TemporaryDirectory() as folder:
            state = Path(folder) / "brief.json"
            state.write_text("{bad")
            with patch.object(editor, "STATE", state), self.assertRaises(json.JSONDecodeError):
                editor.main()
            self.assertEqual(state.read_text(), "{bad")


class CommercialTests(unittest.TestCase):
    def fingerprint(self, text):
        parser = watch.PriceText()
        parser.feed(text)
        return parser.fingerprint()

    def test_prices_change_but_tracking_script_does_not_affect_digest(self):
        first = self.fingerprint("<p>Pro $20/month</p><script>$100</script>")
        self.assertEqual(first, self.fingerprint("Pro $20/month"))
        self.assertNotEqual(first, self.fingerprint("Pro $21/month"))
        self.assertIsNone(self.fingerprint("<script>$30</script>Loading"))

    def test_failure_never_erases_confirmed_baseline_or_change(self):
        item = {"pricing": "https://example.com/pricing", "plan": "Pro"}
        old = watch.observation(item, {}, "v1", "2026-11-01")
        changed = watch.observation(item, old, "v2", "2026-11-08")
        failed = watch.observation(item, changed, None, "2026-11-15")
        self.assertTrue(failed["changed"])
        self.assertFalse(failed["readable"])
        self.assertEqual(failed["last_ok"], "2026-11-08")
        self.assertEqual(failed["baseline"], "v1")
        self.assertFalse(watch.observation(item, failed, "v1", "2026-11-22")["changed"])

    def test_leads_need_orchestration_and_vendor_billing_evidence(self):
        def match(text):
            return watch.candidate_evidence("org/tool", "example.org", text)
        self.assertTrue(match("Run multiple coding agents. https://example.org/pricing"))
        self.assertFalse(match("Run multiple coding agents. https://other.example/pricing"))
        self.assertFalse(match("Project management. https://example.org/pricing"))


class MonthlyTests(unittest.TestCase):
    def test_failed_rollover_preserves_the_complete_cache(self):
        with TemporaryDirectory() as folder:
            root = Path(folder)
            data = root / "data"
            data.mkdir()
            old = data / "monthly-commits.json"
            old.write_text('{"months":["old"],"repos":{}}')
            projects, metrics = data/"projects.json", data/"metrics.json"
            projects.write_text('{"projects":[{"repo":"org/tool"}]}')
            metrics.write_text('{"repos":{"org/tool":{}}}')
            with patch.multiple(update, ROOT=root, PROJECTS_FILE=projects, METRICS_FILE=metrics,
                                TODAY=date(2026, 12, 1), DEADLINE=None), \
                    patch.object(monthly_commits, "fetch", return_value={}), \
                    patch.dict(os.environ, {"GITHUB_STEP_SUMMARY": ""}), \
                    redirect_stdout(StringIO()), self.assertRaises(RuntimeError):
                monthly_commits.main()
            self.assertEqual(json.loads(old.read_text())["months"], ["old"])


if __name__ == "__main__":
    unittest.main()
