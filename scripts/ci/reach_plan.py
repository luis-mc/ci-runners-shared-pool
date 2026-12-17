#!/usr/bin/env python3
"""OPS129 part 2 (D262, D263): which release-only lanes and e2e specs can a change break?

    reach_plan.py [--config FILE] [--root DIR] [--base REF | --changed-file FILE|- | PATH...]
                  [--github-output] [--json] [--command]

A task branch (or the join) used to run only what the area plan reached, so a migration that dropped a table broke
the Windows upgrade check (LC-11) and a Settings page change broke ux-routes, and both were first seen in the release
run. The `reach` block of scripts/delivery/ci-scope.json says what a change reaches:

  lifecycle  a changed path under `reach.lifecycle.paths` (store migrations, the lifecycle scripts and test tool,
             packaging): the Windows lifecycle lanes in `reach.lifecycle.arches` (x64 at least) run on the branch.
  e2e        a changed path under `reach.e2e.screens_root/<screen>/...` reaches `reach.e2e.always` (ux-routes, a11y,
             text-size) and every spec under `reach.e2e.spec_root` that names the screen (file name or a route
             `/<screen>` in its text). A changed shared file (`shared`: shell, App, packages/ui, fixtures, playwright
             config) or a console file outside a screen reaches every spec (`all`). A changed spec runs itself.
             Unit tests of the console (*.test.ts, *.test.tsx) reach no e2e spec.

Outputs (key=value, JSON with --json, --github-output appends to $GITHUB_OUTPUT):
  lifecycle=true|false   lifecycle_arches=["x64"]   (a JSON list, ready for a workflow matrix)
  e2e=none|specs|all     e2e_specs=<space separated paths>   reasons=<one line>
`--command` prints the `pnpm exec playwright test ...` line for the e2e result (nothing for `none`).

No config or no `reach` block: nothing reached (a repository that has not opted in). No changed path (no diff): a
by-hand run on the default branch; lifecycle and e2e are `all`/`true` only when `--all` is given. Python 3.8+,
standard library only.
"""
from __future__ import annotations

import argparse
import json
import os
import re
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "delivery"))
from area_select import any_match  # noqa: E402

DEFAULT_CONFIG = "scripts/delivery/ci-scope.json"
UNIT_TEST = re.compile(r"\.test\.tsx?$")


def norm(path: str) -> str:
    return re.sub(r"^\./", "", path.strip().replace("\\", "/"))


def spec_files(root: Path, spec_root: str) -> list[str]:
    base = root / spec_root
    if not base.is_dir():
        return []
    return sorted(p.relative_to(root).as_posix() for p in base.rglob("*.spec.ts"))


def names_screen(root: Path, spec: str, screen: str) -> bool:
    """Does the spec name the screen: a word of its file name, or a route `/<screen>` in its text?"""
    stem = Path(spec).name[: -len(".spec.ts")]
    if screen in re.split(r"[^a-z0-9]+", stem.lower()):
        return True
    try:
        text = (root / spec).read_text(encoding="utf-8")
    except OSError:
        return False
    return re.search(r"""['"`]/%s(?:[/'"`?]|$)""" % re.escape(screen), text) is not None


def plan_e2e(files: list[str], rule: dict, root: Path) -> tuple[str, list[str], str]:
    """(mode, specs, why): mode is none, specs or all."""
    screens_root = rule.get("screens_root", "").rstrip("/") + "/"
    console = rule.get("console_root", "").rstrip("/") + "/" if rule.get("console_root") else screens_root
    shared = rule.get("shared") or []
    specs: set[str] = set()
    why: list[str] = []
    for f in files:
        if f.endswith(".spec.ts") and f.startswith(rule.get("spec_root", "e2e/tests") + "/"):
            if (root / f).is_file():
                specs.add(f)
            continue
        if any_match(f, shared):
            return "all", [], "%s is shared by every screen" % f
        if not f.startswith(console) or UNIT_TEST.search(f):
            continue
        if not f.startswith(screens_root) or "/" not in f[len(screens_root):]:
            return "all", [], "%s is console code outside one screen" % f
        screen = f[len(screens_root):].split("/", 1)[0]
        hits = {s for s in spec_files(root, rule.get("spec_root", "e2e/tests")) if names_screen(root, s, screen)}
        specs |= hits | set(rule.get("always") or [])
        why.append("%s reaches %d spec(s) and the always set" % (screen, len(hits)))
    if not specs:
        return "none", [], "no console screen or spec changed"
    return "specs", sorted(specs), "; ".join(why) or "changed spec files"


def plan(files: list[str], cfg: dict, root: Path, force_all: bool = False) -> dict:
    reach = cfg.get("reach") or {}
    files = [norm(f) for f in files if f.strip()]
    life = reach.get("lifecycle") or {}
    arches = list(life.get("arches") or ["x64"])
    out = {"lifecycle": False, "lifecycle_arches": arches, "e2e": "none", "e2e_specs": [], "reasons": []}
    if force_all or (not files and reach):
        out["lifecycle"] = bool(force_all and life)
        out["e2e"] = "all" if force_all and reach.get("e2e") else "none"
        out["reasons"].append("forced: run everything" if force_all else "no diff")
        return out
    hit = [f for f in files if any_match(f, life.get("paths") or [])]
    if hit:
        out["lifecycle"] = True
        out["reasons"].append("lifecycle: %s changed" % hit[0])
    if reach.get("e2e"):
        mode, specs, why = plan_e2e(files, reach["e2e"], root)
        out["e2e"], out["e2e_specs"] = mode, specs
        if mode != "none":
            out["reasons"].append("e2e: " + why)
    return out


def lines(res: dict) -> list[str]:
    return [
        "lifecycle=%s" % str(res["lifecycle"]).lower(),
        "lifecycle_arches=%s" % json.dumps(res["lifecycle_arches"], separators=(",", ":")),
        "e2e=%s" % res["e2e"],
        "e2e_specs=%s" % " ".join(res["e2e_specs"]),
        "reasons=%s" % ("; ".join(res["reasons"]) or "nothing reached"),
    ]


def command(res: dict) -> str:
    if res["e2e"] == "none":
        return ""
    return "pnpm exec playwright test" + ("" if res["e2e"] == "all" else " " + " ".join(res["e2e_specs"]))


def changed_from_git(base: str) -> list[str]:
    r = subprocess.run(["git", "diff", "--name-only", "--diff-filter=d", base + "...HEAD"],
                       capture_output=True, text=True, encoding="utf-8")
    if r.returncode != 0:
        raise ValueError("git diff failed: " + r.stderr.strip())
    return r.stdout.split()


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--config", default=DEFAULT_CONFIG)
    ap.add_argument("--root", default=".")
    ap.add_argument("--base")
    ap.add_argument("--changed-file")
    ap.add_argument("--all", action="store_true")
    ap.add_argument("--github-output", action="store_true")
    ap.add_argument("--json", action="store_true")
    ap.add_argument("--command", action="store_true")
    ap.add_argument("paths", nargs="*")
    a = ap.parse_args(argv)
    try:
        cfg = json.loads(Path(a.config).read_text(encoding="utf-8"))
        files = list(a.paths)
        if a.changed_file:
            text = sys.stdin.read() if a.changed_file == "-" else Path(a.changed_file).read_text(encoding="utf-8")
            files += text.split()
        if a.base:
            files += changed_from_git(a.base)
    except (OSError, ValueError) as e:
        print("reach_plan: %s" % e, file=sys.stderr)
        return 2
    res = plan(files, cfg, Path(a.root), a.all)
    if a.command:
        print(command(res))
    else:
        print(json.dumps(res, indent=1) if a.json else "\n".join(lines(res)))
    target = os.environ.get("GITHUB_OUTPUT")
    if a.github_output and target:
        with open(target, "a", encoding="utf-8") as fh:
            fh.write("\n".join(lines(res)) + "\n")
    return 0


if __name__ == "__main__":
    sys.exit(main())
