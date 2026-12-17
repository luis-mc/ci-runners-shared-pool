#!/usr/bin/env python3
"""OPS129: rewrite scripts/ci/e2e-weights.json from the times one release run measured.

    e2e_weights_refresh.py (--dir DIR | --log FILE ...) [--weights FILE] [--out FILE] [--apply]

The planner (e2e_plan.py) weighs every spec file and Bulletin item with the seconds in e2e-weights.json. Those went
stale (ux-routes was planned at 232 s and took about 640 s), so the shards ended far apart. This script reads what
the shard jobs measured and writes the new weights:

    --dir   the artifact ci-e2e-timings (or any folder): every playwright-times-*.json under it
    --log   shard job logs holding the `e2e-time` and `e2e-run` lines that e2e_times_log.py prints

The report name tells where a number goes (the names e2e-shards.yml gives its reports):

    files, files-a11y-<n>     plain files; a spec cut into slices (a11y) is the sum of its slices
    bulletin, bulletin-a11y-<n>  `bulletin:<spec>` items, summed the same way
    routes-<n>                the 16 slices of ux-routes.spec.ts: routes_wall_seconds = (mean wall - 6 s) x slices
    quarantine                ignored

A spec the run did not measure keeps its old weight (it is listed). Nothing is written to the repository unless
--apply is given; the default is --out (or stdout). CI writes the result into the artifact ci-e2e-timings as
e2e-weights.next.json; apply it by hand: `python3 scripts/ci/e2e_weights_refresh.py --dir <artifact> --apply`.
Python 3.8+, standard library only.
"""
from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import e2e_times_log  # noqa: E402

OVERHEAD = 6.0  # e2e_plan.SLICE_OVERHEAD
ROUTES_SPEC = "e2e/tests/web-console/ux-routes.spec.ts"
SLICES = 16
LINE = re.compile(r"\be2e-(time|run) (\S+) ([0-9.]+) (\S+)")


def rows_from_logs(paths) -> list:
    out = []
    for p in paths:
        for line in Path(p).read_text(encoding="utf-8", errors="replace").splitlines():
            m = LINE.search(line)
            if m:
                out.append((m.group(1), m.group(2), float(m.group(3)), m.group(4)))
    return out


def rows_from_dir(folder) -> list:
    out = []
    for p in sorted(Path(folder).rglob("playwright-times-*.json")):
        for row in e2e_times_log.lines_for(p):
            m = LINE.search(row)
            if m:
                out.append((m.group(1), m.group(2), float(m.group(3)), m.group(4)))
    return out


def measure(rows, slices: int = SLICES):
    """Returns (seconds per key, routes_wall_seconds or None) from (kind, report, number, arg) rows."""
    seconds: dict = {}
    walls = []
    for kind, report, num, arg in rows:
        if report == "quarantine":
            continue
        if kind == "run":
            if report.startswith("routes-"):
                walls.append(num)
            continue
        if report.startswith("routes-") or arg == ROUTES_SPEC:
            continue
        key = ("bulletin:" if report.startswith("bulletin") else "") + arg
        seconds[key] = seconds.get(key, 0.0) + num
    routes = round((sum(walls) / len(walls) - OVERHEAD) * slices) if walls else None
    return {k: round(v, 1) for k, v in seconds.items()}, routes


def merge(old: dict, seconds: dict, routes, source: str):
    new = dict(old)
    new["seconds"] = dict(old.get("seconds", {}))
    kept = sorted(k for k in new["seconds"] if k not in seconds)
    new["seconds"].update(seconds)
    new["seconds"] = dict(sorted(new["seconds"].items()))
    if routes is not None:
        new["routes_wall_seconds"] = routes
    new["_note"] = (
        "Seconds per test file (sum of its test durations) and per Bulletin layout guard item (key bulletin:<spec>, the "
        "spec run with E2E_LAYOUT=bulletin), measured with four busy workers; a spec cut into slices is the sum of its "
        "slices. routes_wall_seconds: wall time of all of ux-routes.spec.ts at 4 workers = (mean wall of one of the 16 "
        "slice runs minus the 6 s run overhead) x 16, used by scripts/ci/e2e_plan.py to cut it into slices. Rewritten by "
        "scripts/ci/e2e_weights_refresh.py (OPS129) from %s; CI writes the next set as e2e-weights.next.json in the "
        "artifact ci-e2e-timings. A test fails when more than a tenth of the spec files have no weight." % source
    )
    return new, kept


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--dir")
    ap.add_argument("--log", nargs="*", default=[])
    ap.add_argument("--weights", default=str(HERE / "e2e-weights.json"))
    ap.add_argument("--out")
    ap.add_argument("--apply", action="store_true", help="rewrite --weights in place")
    ap.add_argument("--source", default="the latest release run")
    a = ap.parse_args(argv)
    rows = (rows_from_dir(a.dir) if a.dir else []) + rows_from_logs(a.log)
    if not rows:
        print("e2e_weights_refresh: no e2e-time lines found; nothing written", file=sys.stderr)
        return 0  # report only: the CI step must never fail the run
    old = json.loads(Path(a.weights).read_text(encoding="utf-8"))
    seconds, routes = measure(rows)
    new, kept = merge(old, seconds, routes, a.source)
    text = json.dumps(new, indent=2) + "\n"
    dest = Path(a.weights) if a.apply else (Path(a.out) if a.out else None)
    if dest:
        dest.write_text(text, encoding="utf-8")
    else:
        sys.stdout.write(text)
    print(
        f"e2e_weights_refresh: {len(seconds)} weights measured, routes_wall_seconds "
        f"{old.get('routes_wall_seconds')} -> {new['routes_wall_seconds']}; {len(kept)} kept from the old file",
        file=sys.stderr,
    )
    if dest:
        print(f"e2e_weights_refresh: wrote {dest}", file=sys.stderr)
    return 0


if __name__ == "__main__":
    sys.exit(main())
