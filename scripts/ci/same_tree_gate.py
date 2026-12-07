#!/usr/bin/env python3
"""Skip a workflow on a push to main when the same tree already passed (CRSP701).

CI runs on the release pull request (the ready PR from a `*-integration` branch).
After a green merge, a push to main whose tree equals the tree of the merged PR's
head, where every workflow run on that head concluded success, has nothing new to
prove. This script decides that and writes `skip=true|false` and `reason=...` to
$GITHUB_OUTPUT.

It fails closed: no PR, a different tree, a red, cancelled, pending or missing run, a
missing environment or any API or git error all give `skip=false` (run everything).
The script always exits 0; a skip needs a positive proof.

Reads GITHUB_SHA and GITHUB_REPOSITORY (and GITHUB_EVENT_NAME: any event other than
`push` never skips). Uses `gh api` and `git`. Python 3.11+, standard library only.
"""
from __future__ import annotations

import json
import os
import re
import shutil
import subprocess
import sys

SHA_RE = re.compile(r"[0-9a-f]{40}")
# A run that ended without a failure but also proved nothing.
NOT_PROOF = {"skipped", "neutral", "stale"}


class Undecided(Exception):
    """Something prevented a decision; everything runs."""


def run(cmd: list[str]) -> str:
    cmd = [shutil.which(cmd[0]) or cmd[0], *cmd[1:]]
    try:
        proc = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8",
                              errors="replace", timeout=120)
    except (OSError, subprocess.SubprocessError) as exc:
        raise Undecided(f"could not run {cmd[0]}: {exc}") from exc
    if proc.returncode != 0:
        raise Undecided(f"{' '.join(cmd[:3])} failed ({proc.returncode}): "
                        f"{(proc.stderr or proc.stdout).strip()[:300]}")
    return proc.stdout.strip()


def gh_api(path: str, **query: str) -> object:
    cmd = ["gh", "api", "--method", "GET", "-H", "Accept: application/vnd.github+json", path]
    for key, value in query.items():
        cmd += ["-f", f"{key}={value}"]
    try:
        return json.loads(run(cmd) or "null")
    except json.JSONDecodeError as exc:
        raise Undecided(f"gh api {path} returned invalid JSON: {exc}") from exc


def tree_of(commit: str) -> str:
    return run(["git", "rev-parse", f"{commit}^{{tree}}"])


def ensure_commit(sha: str, number: object) -> None:
    if subprocess.run(["git", "cat-file", "-e", f"{sha}^{{commit}}"], capture_output=True).returncode == 0:
        return
    try:
        run(["git", "fetch", "--no-tags", "origin", sha])
    except Undecided:
        if not number:
            raise
        run(["git", "fetch", "--no-tags", "origin", f"refs/pull/{number}/head"])


def head_runs(repo: str, head: str, get=gh_api) -> list[dict]:
    """Every workflow run on `head`, all pages (a partial list could hide a red run)."""
    runs: list[dict] = []
    for page in range(1, 11):
        data = get(f"repos/{repo}/actions/runs", head_sha=head, per_page="100", page=str(page))
        batch = data.get("workflow_runs") if isinstance(data, dict) else None
        if not isinstance(batch, list):
            raise Undecided("the run list has no workflow_runs")
        runs += [r for r in batch if isinstance(r, dict)]
        total = data.get("total_count")
        if len(batch) < 100 or (isinstance(total, int) and len(runs) >= total):
            return runs
    raise Undecided("more than 1000 runs on the head")


def judge_runs(runs: list[dict], head: str) -> str | None:
    """None when the runs prove the head green, else the reason they do not.

    Only the newest run of each workflow counts (a re-run replaces a red one). A run
    that is not completed, or ended in anything but success, is not proof. At least
    one run must exist and one must have succeeded."""
    latest: dict[object, dict] = {}
    for r in runs:
        if r.get("head_sha", head) != head:
            continue
        key = r.get("workflow_id") or r.get("path") or r.get("name")
        if key not in latest or (r.get("created_at") or "") >= (latest[key].get("created_at") or ""):
            latest[key] = r
    if not latest:
        return f"no workflow run on {head[:10]}"
    bad = [f"{r.get('name') or r.get('path') or key}: {r.get('status')}/{r.get('conclusion')}"
           for key, r in latest.items()
           if not (r.get("status") == "completed" and r.get("conclusion") in ("success", *NOT_PROOF))]
    if bad:
        return "not green on the head: " + ", ".join(bad[:4]) + (" ..." if len(bad) > 4 else "")
    if not any(r.get("conclusion") == "success" for r in latest.values()):
        return f"no run on {head[:10]} concluded success"
    return None


def decide(env: dict[str, str], get=gh_api, tree=tree_of, fetch=ensure_commit) -> tuple[bool, str]:
    if env.get("GITHUB_EVENT_NAME", "push") != "push":
        return False, f"event {env.get('GITHUB_EVENT_NAME')} never skips"
    sha, repo = env.get("GITHUB_SHA", ""), env.get("GITHUB_REPOSITORY", "")
    if not repo or not SHA_RE.fullmatch(sha):
        raise Undecided("GITHUB_SHA or GITHUB_REPOSITORY missing or malformed")
    pulls = get(f"repos/{repo}/commits/{sha}/pulls")
    if not isinstance(pulls, list) or not pulls:
        return False, f"no pull request is associated with {sha[:10]}"
    sha_tree = tree(sha)
    notes: list[str] = []
    for pr in pulls:
        number = pr.get("number") if isinstance(pr, dict) else None
        head = ((pr.get("head") or {}).get("sha", "")) if isinstance(pr, dict) else ""
        if not SHA_RE.fullmatch(head or ""):
            notes.append(f"#{number}: no head sha")
            continue
        fetch(head, number)
        if tree(head) != sha_tree:
            notes.append(f"#{number}: tree of {head[:10]} differs from {sha[:10]}")
            continue
        why = judge_runs(head_runs(repo, head, get), head)
        if why:
            notes.append(f"#{number}: {why}")
            continue
        return True, f"same tree as PR #{number} at {head}; CI passed there"
    return False, "; ".join(notes) or "no matching pull request"


def emit(skip: bool, reason: str) -> None:
    reason = " ".join(reason.split())
    value = "true" if skip else "false"
    print(f"same_tree_gate: skip={value} ({reason})")
    target = os.environ.get("GITHUB_OUTPUT")
    if target:
        try:
            with open(target, "a", encoding="utf-8") as fh:
                fh.write(f"skip={value}\nreason={reason}\n")
        except OSError as exc:
            print(f"same_tree_gate: could not write {target}: {exc}", file=sys.stderr)


def main() -> int:
    try:
        skip, reason = decide(dict(os.environ))
    except Undecided as exc:
        skip, reason = False, f"could not decide, running everything: {exc}"
    except Exception as exc:  # fail closed on anything unexpected
        skip, reason = False, f"unexpected {type(exc).__name__}, running everything: {exc}"
    emit(skip, reason)
    return 0


if __name__ == "__main__":
    sys.exit(main())
