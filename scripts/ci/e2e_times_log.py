#!/usr/bin/env python3
"""CRSP791: print how long each e2e spec file took, from the Playwright JSON reports of one shard job.

    e2e_times_log.py [--dir test-results] [--glob 'playwright-times-*.json']

One line per report and spec file, so a refresh of scripts/ci/e2e-weights.json can read them from the job
log (the artifact host is not reachable from agent sandboxes):

    e2e-time <report> <seconds> <spec path>      seconds = the sum of the file's test durations in that report
    e2e-run  <report> <wall seconds> <test count> wall = the report's own run time (Playwright stats.duration)

The report name is the file name without `playwright-times-` and `.json`: `files`, `routes-<slice>`,
`bulletin`, `bulletin-a11y-<slice>`, `quarantine`. Report only: it never fails the job. Python 3.8+, standard library only.
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path


def spec_seconds(report: dict, test_dir: str = "e2e/tests") -> dict:
    """{spec path: seconds} summed over every test result of the report."""
    out: dict = {}

    def walk(suite: dict, file: str) -> None:
        file = suite.get("file") or file
        for spec in suite.get("specs", []):
            f = spec.get("file") or file
            for t in spec.get("tests", []):
                ms = sum(r.get("duration", 0) for r in t.get("results", []))
                key = f"{test_dir}/{f}" if f and not f.startswith(test_dir) else f
                out[key] = out.get(key, 0.0) + ms / 1000.0
        for child in suite.get("suites", []):
            walk(child, file)

    for s in report.get("suites", []):
        walk(s, "")
    return out


def count_tests(report: dict) -> int:
    def n(suite: dict) -> int:
        return sum(len(s.get("tests", [])) for s in suite.get("specs", [])) + sum(n(c) for c in suite.get("suites", []))

    return sum(n(s) for s in report.get("suites", []))


def lines_for(path: Path) -> list:
    name = path.name
    if name.startswith("playwright-times-"):
        name = name[len("playwright-times-"):]
    name = name[:-5] if name.endswith(".json") else name
    report = json.loads(path.read_text(encoding="utf-8"))
    rows = [f"e2e-time {name} {sec:.1f} {spec}" for spec, sec in sorted(spec_seconds(report).items())]
    wall = (report.get("stats") or {}).get("duration", 0) / 1000.0
    rows.append(f"e2e-run {name} {wall:.1f} {count_tests(report)}")
    return rows


def main(argv=None) -> int:
    p = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    p.add_argument("--dir", default="test-results")
    p.add_argument("--glob", default="playwright-times-*.json")
    a = p.parse_args(argv)
    for path in sorted(Path(a.dir).glob(a.glob)):
        try:
            for row in lines_for(path):
                print(row)
        except (OSError, ValueError) as e:  # report only
            print(f"e2e-time-error {path.name} {e}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
