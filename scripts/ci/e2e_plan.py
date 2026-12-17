#!/usr/bin/env python3
"""CRSP313: split the e2e suite over the shards by recorded time.

    e2e_plan.py --shard K/N --what files|file-slices|bulletin|bulletin-slices|slices|cost [--files-from FILE|-] [--weights FILE] [--slices S]

A shard runs its spec files in one Playwright run (4 workers) and its slices of
ux-routes.spec.ts (`--shard=a/S`, one run per slice). The old split gave every shard a
quarter of the routes spec and balanced the files by their serial seconds, so the shard that got
the 223 s a11y file ran 13 min and another 6. Here the cost of a shard is what it really takes:

    files wall = max(longest file, sum of file seconds / workers)     (workers run files side by side)
    slices     = slices * (routes_wall_seconds / S + SLICE_OVERHEAD)

Files go longest first to the shard whose cost grows least (ties: lower shard), so a shard that
is held up by one long file takes the short ones for free. Then the S slices go one by one to the
cheapest shard. Every file and every slice 1..S is given to exactly one shard: nothing is
dropped. Deterministic: the same input always gives the same plan. A file with no recorded time
weighs the median of the recorded ones. Python 3.8+, standard library only.

CRSP791 (LOOK88): Bulletin is the default layout of a new browser, so three guard specs (BULLETIN_SPECS) run a second
time with the pages starting on Bulletin (E2E_LAYOUT=bulletin). They used to be one fixed CI step on shard 1 that the
plan did not know (5 min on top of the shard). Now each of them is a plan item of its own, weighed under the key
`bulletin:<spec path>` in e2e-weights.json, and goes to whichever shard it fits. A shard runs the Bulletin items it got in
one more Playwright run after its files (`--what bulletin`); that run costs its own wall time plus SLICE_OVERHEAD.
Every Bulletin item belongs to exactly one shard, like every file and slice.

CRSP791 part 3: the Bulletin a11y guard (254.8 s of test time, the biggest item) is cut into BULLETIN_SLICED[spec] slices
run as Playwright `--shard=a/S` slices of the same spec file (`--what bulletin-slices` prints `a/S <spec>`), the way
ux-routes.spec.ts is sliced. Playwright only splits a file whose tests may run in parallel, so those runs pass
`--fully-parallel` (a CLI flag; the spec and its tests stay as they are). One slice is planned like one routes slice: its
test seconds over WORKERS plus SLICE_OVERHEAD, and the slices go to the shards like the other items. ux-action-bar and
ux-text-size stay whole Bulletin items. Every slice 1..S of the spec belongs to exactly one shard.

Part 3, measured in CI run 48369203245: with four workers busy the plain a11y.spec.ts ran 472 s on one worker (and the
Bulletin copy 642 s of test time), so the same spec in the default layout is cut the same way (PLAIN_SLICED,
`--what file-slices`); the other plain files stay whole. The weights are the seconds of that run, taken with four busy workers.
"""
from __future__ import annotations

import argparse
import json
import statistics
import sys
from pathlib import Path

WORKERS = 4
SLICES = 16
SLICE_OVERHEAD = 6.0  # seconds: server start and Playwright start of one more run
BULLETIN_PREFIX = "bulletin:"
BULLETIN_SPECS = (
    "e2e/tests/web-console/ux-action-bar.spec.ts",
    "e2e/tests/web-console/ux-text-size.spec.ts",
    "e2e/tests/web-console/a11y.spec.ts",
)
# Bulletin specs run as Playwright slices: spec -> number of slices (254.8 s / 5 = 51 s of test time per slice, about
# a routes slice: 201 s wall x 4 workers / 16 = 50 s). The slice items are keyed `bulletin:<spec>#a/S` in the plan.
BULLETIN_SLICED = {"e2e/tests/web-console/a11y.spec.ts": 5}
# The same spec in the default layout (a plain file item) is cut the same way, spec -> slices: measured in CI it ran 472 s of
# test time on one worker, which no shard plan can balance. Plain slice items are keyed `slice:<spec>#a/S`.
SLICE_PREFIX = "slice:"
PLAIN_SLICED = {"e2e/tests/web-console/a11y.spec.ts": 5}
# OPS129 part 2: a spec that measures time (the first screen, a live event on screen) runs alone with one worker, not beside
# three busy workers: its budget is unchanged, but a busy neighbour no longer decides whether it passes. It is not a plan
# item of `files`; `--what solo` names it on one shard, the one with the least planned cost (ties: lower shard).
SOLO_SPECS = ("e2e/tests/web-console/perf.spec.ts",)


def files_wall(seconds: list[float]) -> float:
    return max(max(seconds), sum(seconds) / WORKERS) if seconds else 0.0


def is_bulletin_slice(key: str) -> bool:
    return key.startswith(BULLETIN_PREFIX) and "#" in key


def is_plain_slice(key: str) -> bool:
    return key.startswith(SLICE_PREFIX)


def group_wall(keys, w) -> float:
    """Wall time of what one shard runs besides routes slices: its files, then its whole Bulletin items in one run
    (own server start), then one run per Bulletin slice (own server start, its seconds over the workers)."""
    plain = [w[k] for k in keys if not k.startswith(BULLETIN_PREFIX) and not is_plain_slice(k)]
    bulletin = [w[k] for k in keys if k.startswith(BULLETIN_PREFIX) and not is_bulletin_slice(k)]
    pieces = [w[k] / WORKERS + SLICE_OVERHEAD for k in keys if is_bulletin_slice(k) or is_plain_slice(k)]
    return files_wall(plain) + (files_wall(bulletin) + SLICE_OVERHEAD if bulletin else 0.0) + sum(pieces)


def place_slices(base, slices, slice_cost):
    cost = list(base)
    mine = [[] for _ in base]
    for s in range(1, slices + 1):
        k = min(range(len(base)), key=lambda i: (cost[i], i))
        mine[k].append(s)
        cost[k] += slice_cost
    return mine, cost


def plan(files, timings, routes_wall, shards, slices, bulletin=BULLETIN_SPECS):
    """Returns (files per shard, whole Bulletin specs per shard, routes slices per shard, cost per shard,
    Bulletin slices per shard as `a/S <spec>`, slices of plain files per shard as `a/S <spec>`)."""
    known = [timings[f] for f in files if f in timings]
    fill = statistics.median(known) if known else 1.0
    w = {}
    for f in sorted(set(files)):
        parts = PLAIN_SLICED.get(f, 1)
        if parts == 1:
            w[f] = timings.get(f, fill)
        else:
            for a in range(1, parts + 1):
                w[f"{SLICE_PREFIX}{f}#{a}/{parts}"] = timings.get(f, fill) / parts
    for b in bulletin:
        total = timings.get(BULLETIN_PREFIX + b, timings.get(b, fill))
        parts = BULLETIN_SLICED.get(b, 1)
        if parts == 1:
            w[BULLETIN_PREFIX + b] = total
        else:
            for a in range(1, parts + 1):
                w[f"{BULLETIN_PREFIX}{b}#{a}/{parts}"] = total / parts
    slice_cost = routes_wall / slices + SLICE_OVERHEAD
    # Start: longest first onto the shard with the fewest file seconds.
    got = [[] for _ in range(shards)]
    tot = [0.0] * shards
    for f in sorted(w, key=lambda f: (-w[f], f)):
        k = min(range(shards), key=lambda i: (tot[i], i))
        got[k].append(f)
        tot[k] += w[f]

    seen = {}
    walls = {}

    def wall(grp):
        k = frozenset(grp)
        if k not in walls:
            walls[k] = group_wall(grp, w)
        return walls[k]

    def score(g):
        # Memoised (the search revisits the same shard contents many times; the unit limit of the plan tests is 10 s).
        key = tuple(tuple(sorted(grp)) for grp in g)
        if key not in seen:
            base = [wall(grp) for grp in g]
            _, cost = place_slices(base, slices, slice_cost)
            seen[key] = (max(cost), sum(c * c for c in cost))
        return seen[key]

    # Then move or swap files while the slowest shard gets faster (deterministic order).
    best = score(got)
    improved = True
    while improved:
        improved = False
        for f in sorted(w):
            src = next(i for i in range(shards) if f in got[i])
            for dst in range(shards):
                if dst == src:
                    continue
                for g in [x for x in got[dst]] + [None]:
                    trial = [list(x) for x in got]
                    trial[src].remove(f)
                    trial[dst].append(f)
                    if g is not None:
                        trial[dst].remove(g)
                        trial[src].append(g)
                    sc = score(trial)
                    if sc < best:
                        best, got, improved = sc, trial, True
                        break
                if improved:
                    break
            if improved:
                break
    base = [group_wall(grp, w) for grp in got]
    mine, cost = place_slices(base, slices, slice_cost)
    plain = [sorted(x for x in g if not x.startswith(BULLETIN_PREFIX) and not is_plain_slice(x)) for g in got]
    bul = [sorted(x[len(BULLETIN_PREFIX):] for x in g if x.startswith(BULLETIN_PREFIX) and not is_bulletin_slice(x)) for g in got]
    bsl = [
        sorted(
            (f"{x[len(BULLETIN_PREFIX):].split('#')[1]} {x[len(BULLETIN_PREFIX):].split('#')[0]}" for x in g if is_bulletin_slice(x)),
            key=lambda t: (t.split(" ", 1)[1], int(t.split("/")[0])),
        )
        for g in got
    ]
    fsl = [
        sorted(
            (f"{x[len(SLICE_PREFIX):].split('#')[1]} {x[len(SLICE_PREFIX):].split('#')[0]}" for x in g if is_plain_slice(x)),
            key=lambda t: (t.split(" ", 1)[1], int(t.split("/")[0])),
        )
        for g in got
    ]
    return plain, bul, mine, cost, bsl, fsl


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--shard", required=True, help="K/N, K from 1")
    ap.add_argument("--what", choices=["files", "bulletin", "bulletin-slices", "file-slices", "slices", "cost", "solo"], required=True)
    ap.add_argument("--files-from", default="-")
    ap.add_argument("--weights", default="scripts/ci/e2e-weights.json")
    ap.add_argument("--slices", type=int, default=SLICES)
    a = ap.parse_args(argv)
    k, n = (int(x) for x in a.shard.split("/"))
    if not 1 <= k <= n:
        print(f"bad shard {a.shard}", file=sys.stderr)
        return 2
    data = json.loads(Path(a.weights).read_text(encoding="utf-8"))
    text = sys.stdin.read() if a.files_from == "-" else Path(a.files_from).read_text(encoding="utf-8")
    files = [x.strip().replace("\\", "/") for x in text.splitlines() if x.strip()]
    solo = [f for f in files if f in SOLO_SPECS]
    files = [f for f in files if f not in SOLO_SPECS]
    got, bul, mine, cost, bsl, fsl = plan(files, data["seconds"], float(data["routes_wall_seconds"]), n, a.slices)
    if a.what == "solo":
        # The cheapest shard runs them (the plan is the same on every shard, so the pick is too).
        if solo and k - 1 == min(range(n), key=lambda i: (cost[i], i)):
            print("\n".join(solo))
    elif a.what == "files":
        print("\n".join(got[k - 1]))
    elif a.what == "bulletin":
        print("\n".join(bul[k - 1]))
    elif a.what == "file-slices":
        print("\n".join(fsl[k - 1]))
    elif a.what == "bulletin-slices":
        print("\n".join(bsl[k - 1]))
    elif a.what == "slices":
        print("\n".join(str(s) for s in mine[k - 1]))
    else:
        print(round(cost[k - 1]))
    return 0


if __name__ == "__main__":
    sys.exit(main())
