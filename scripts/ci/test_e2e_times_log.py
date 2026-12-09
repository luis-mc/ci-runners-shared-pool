"""CRSP791: e2e_times_log.py sums test durations per spec file from a Playwright JSON report."""
import json
import tempfile
import unittest
from pathlib import Path

import e2e_times_log as m


def report():
    def test(ms):
        return {"tests": [{"results": [{"duration": ms}]}]}

    return {
        "stats": {"duration": 9000},
        "suites": [
            {"file": "web-console/a11y.spec.ts", "specs": [], "suites": [
                {"specs": [dict(test(1500), file="web-console/a11y.spec.ts"), dict(test(500), file="web-console/a11y.spec.ts")]}]},
            {"file": "smoke.spec.ts", "specs": [dict(test(250), file="smoke.spec.ts")]},
        ],
    }


class TimesLog(unittest.TestCase):
    def test_sums_per_file(self):
        self.assertEqual(
            m.spec_seconds(report()), {"e2e/tests/web-console/a11y.spec.ts": 2.0, "e2e/tests/smoke.spec.ts": 0.25}
        )

    def test_lines(self):
        with tempfile.TemporaryDirectory() as d:
            p = Path(d) / "playwright-times-bulletin.json"
            p.write_text(json.dumps(report()), encoding="utf-8")
            rows = m.lines_for(p)
        self.assertIn("e2e-time bulletin 2.0 e2e/tests/web-console/a11y.spec.ts", rows)
        self.assertEqual(rows[-1], "e2e-run bulletin 9.0 3")


if __name__ == "__main__":
    unittest.main()
