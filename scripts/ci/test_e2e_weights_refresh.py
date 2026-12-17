"""OPS129: e2e_weights_refresh.py rewrites the shard weights from one run's measured times."""
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import e2e_weights_refresh as r  # noqa: E402

A11Y = "e2e/tests/web-console/a11y.spec.ts"
LOG = """2026-12-16T15:00:00.1Z e2e-time files 10.04 e2e/tests/a.spec.ts
2026-12-16T15:00:00.2Z e2e-run files 30.0 4
e2e-time files-a11y-1 100.0 %(a)s
e2e-time files-a11y-2 50.5 %(a)s
e2e-time bulletin-a11y-1 20.0 %(a)s
e2e-time bulletin-a11y-2 22.0 %(a)s
e2e-time bulletin 5.0 e2e/tests/b.spec.ts
e2e-time routes-1 150.0 e2e/tests/web-console/ux-routes.spec.ts
e2e-run routes-1 46.0 20
e2e-run routes-2 36.0 20
e2e-time quarantine 99.0 e2e/tests/q.spec.ts
unrelated line e2e-time-error x y
""" % {"a": A11Y}


class Measure(unittest.TestCase):
    def rows(self):
        with tempfile.TemporaryDirectory() as d:
            p = Path(d) / "shard.log"
            p.write_text(LOG, encoding="utf-8")
            return r.rows_from_logs([p])

    def test_slices_are_summed_and_bulletin_items_are_keyed(self):
        seconds, _ = r.measure(self.rows())
        self.assertEqual(seconds[A11Y], 150.5)
        self.assertEqual(seconds["bulletin:" + A11Y], 42.0)
        self.assertEqual(seconds["bulletin:e2e/tests/b.spec.ts"], 5.0)
        self.assertEqual(seconds["e2e/tests/a.spec.ts"], 10.0)

    def test_routes_and_quarantine_are_not_file_weights(self):
        seconds, routes = r.measure(self.rows())
        self.assertNotIn("e2e/tests/web-console/ux-routes.spec.ts", seconds)
        self.assertNotIn("e2e/tests/q.spec.ts", seconds)
        self.assertEqual(routes, round((41.0 - 6.0) * 16))

    def test_no_routes_report_leaves_routes_unset(self):
        _, routes = r.measure([("time", "files", 1.0, "e2e/tests/a.spec.ts")])
        self.assertIsNone(routes)


class Merge(unittest.TestCase):
    OLD = {"_note": "old", "routes_wall_seconds": 232, "seconds": {"z": 1.0, "a": 2.0}}

    def test_unmeasured_specs_keep_their_weight_and_are_listed(self):
        new, kept = r.merge(self.OLD, {"a": 9.0, "m": 3.0}, 500, "run X")
        self.assertEqual(new["seconds"], {"a": 9.0, "m": 3.0, "z": 1.0})
        self.assertEqual(kept, ["z"])
        self.assertEqual(new["routes_wall_seconds"], 500)
        self.assertIn("run X", new["_note"])

    def test_routes_stay_when_not_measured(self):
        new, _ = r.merge(self.OLD, {"a": 1.0}, None, "run X")
        self.assertEqual(new["routes_wall_seconds"], 232)


class Cli(unittest.TestCase):
    def run_cli(self, *args):
        return subprocess.run([sys.executable, str(HERE / "e2e_weights_refresh.py"), *args], capture_output=True, text=True)

    def test_apply_rewrites_the_weights_file_and_out_leaves_it_alone(self):
        with tempfile.TemporaryDirectory() as d:
            d = Path(d)
            (d / "w.json").write_text(json.dumps(Merge.OLD), encoding="utf-8")
            (d / "s.log").write_text(LOG, encoding="utf-8")
            out = self.run_cli("--log", str(d / "s.log"), "--weights", str(d / "w.json"), "--out", str(d / "n.json"))
            self.assertEqual(out.returncode, 0, out.stderr)
            self.assertEqual(json.loads((d / "w.json").read_text())["routes_wall_seconds"], 232)
            self.assertEqual(json.loads((d / "n.json").read_text())["routes_wall_seconds"], 560)
            self.run_cli("--log", str(d / "s.log"), "--weights", str(d / "w.json"), "--apply")
            self.assertEqual(json.loads((d / "w.json").read_text())["routes_wall_seconds"], 560)

    def test_no_times_is_not_an_error_and_writes_nothing(self):
        with tempfile.TemporaryDirectory() as d:
            d = Path(d)
            (d / "w.json").write_text(json.dumps(Merge.OLD), encoding="utf-8")
            (d / "s.log").write_text("nothing here\n", encoding="utf-8")
            out = self.run_cli("--log", str(d / "s.log"), "--weights", str(d / "w.json"), "--apply")
            self.assertEqual(out.returncode, 0)
            self.assertEqual(json.loads((d / "w.json").read_text()), Merge.OLD)

    def test_reads_playwright_json_reports(self):
        with tempfile.TemporaryDirectory() as d:
            d = Path(d)
            (d / "w.json").write_text(json.dumps(Merge.OLD), encoding="utf-8")
            sub = d / "ci-e2e-times-1"
            sub.mkdir()
            report = {"stats": {"duration": 12000}, "suites": [{"file": "web-console/x.spec.ts", "specs": [
                {"tests": [{"results": [{"duration": 2500}, {"duration": 500}]}]}]}]}
            (sub / "playwright-times-files.json").write_text(json.dumps(report), encoding="utf-8")
            out = self.run_cli("--dir", str(d), "--weights", str(d / "w.json"), "--out", str(d / "n.json"))
            self.assertEqual(out.returncode, 0, out.stderr)
            self.assertEqual(json.loads((d / "n.json").read_text())["seconds"]["e2e/tests/web-console/x.spec.ts"], 3.0)


if __name__ == "__main__":
    unittest.main()
