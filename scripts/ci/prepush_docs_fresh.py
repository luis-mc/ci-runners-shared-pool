#!/usr/bin/env python3
"""CRSP699: refuse a push whose generated docs are stale (dev-standards CI job G1).

Called by .githooks/pre-push once per pushed ref:
    prepush_docs_fresh.py --commit <sha> [--base <remote sha>]

When the pushed range changes a file under docs/, the script builds the docs index
in a temporary worktree of the pushed commit (never in the working tree), using the
dev-standards checkout pinned in .github/workflows/dev-standards.yml, and refuses
the push when a generated file changed. When git, the network or the checkout is
unavailable it prints a warning and lets the push through (fail open).
Exit codes: 0 pass or skip or fail open, 1 stale.
"""
import argparse
import os
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

WORKFLOW = ".github/workflows/dev-standards.yml"
TOOLS_DIR = ".dev-standards-tools"
INDEX_SCRIPT = "claude/plugins/docs/scripts/docs_index.py"
GENERATED = (
    "docs/index.html",
    "docs/llms.txt",
    "docs/features/index.md",
    "docs/architecture/decisions.md",
    "docs/docs-map.json",
    "docs/reference/",
)
ZERO = "0" * 40
MESSAGE = "generated docs are stale: run docs_index.py build and commit"
REPO_RE = re.compile(r"^\s*repository:\s*(\S+)\s*$")
REF_RE = re.compile(r"^\s*ref:\s*([0-9A-Za-z._/-]+)\s*(?:#.*)?$")


def read_pin(workflow_text):
    """Return (repository, ref) of the luis-mc/dev-standards checkout step, or None."""
    lines = workflow_text.splitlines()
    for i, line in enumerate(lines):
        m = REPO_RE.match(line)
        if not m or not m.group(1).endswith("/dev-standards"):
            continue
        for nxt in lines[i + 1 : i + 6]:
            r = REF_RE.match(nxt)
            if r:
                return m.group(1), r.group(1)
    return None


def git(*args, cwd=None, check=True):
    env = {k: v for k, v in os.environ.items() if not k.startswith("GIT_") or k == "GIT_SSH_COMMAND"}
    return subprocess.run(
        ["git", *args], cwd=cwd, env=env, check=check, capture_output=True, text=True
    )


def docs_changed(root, commit, base):
    """True when the pushed range changes a path under docs/."""
    if not base or base == ZERO or git("cat-file", "-e", base + "^{commit}", cwd=root, check=False).returncode:
        base = None
        for cand in ("origin/main", "main"):
            mb = git("merge-base", cand, commit, cwd=root, check=False)
            if mb.returncode == 0 and mb.stdout.strip():
                base = mb.stdout.strip()
                break
    spec = [commit] if base is None else [base, commit]
    out = git("diff", "--name-only", *spec, "--", "docs/", cwd=root).stdout
    return bool(out.strip())


def ensure_tools(root, repo, ref):
    """Return the cached checkout of the pinned dev-standards commit (fetch only on a pin change)."""
    tools = Path(root) / TOOLS_DIR
    if (tools / ".git").exists():
        head = git("rev-parse", "HEAD", cwd=tools, check=False).stdout.strip()
        if head == ref or head.startswith(ref):
            return tools
    else:
        tools.mkdir(parents=True, exist_ok=True)
        git("init", "-q", cwd=tools)
        git("remote", "add", "origin", "https://github.com/%s" % repo, cwd=tools)
    git("fetch", "-q", "--depth", "1", "origin", ref, cwd=tools)
    git("checkout", "-q", "--force", "FETCH_HEAD", cwd=tools)
    return tools


def stale_files(root, commit, tools):
    """Build the docs index in a throwaway worktree of commit; return the generated files that changed."""
    tmp = tempfile.mkdtemp(prefix="docs-fresh-")
    wt = os.path.join(tmp, "wt")
    git("worktree", "add", "-q", "--detach", wt, commit, cwd=root)
    try:
        run = subprocess.run(
            [sys.executable, str(Path(tools) / INDEX_SCRIPT), "build", "--root", wt],
            cwd=wt, capture_output=True, text=True,
        )
        if run.returncode != 0:
            raise RuntimeError("docs_index.py build failed: " + (run.stderr or run.stdout).strip()[-400:])
        st = git("status", "--porcelain", "--untracked-files=all", "--", *GENERATED, cwd=wt).stdout
        stale = []
        for ln in st.splitlines():
            if not ln.strip():
                continue
            path = ln[3:]
            # A tracked file that differs only by CR at end of line (Windows build writes CRLF,
            # blobs are LF) is fresh. Added, deleted and untracked files, and any other change, stay stale.
            if "M" in ln[:2]:
                same = git("diff", "--ignore-cr-at-eol", "--quiet", "HEAD", "--", path, cwd=wt, check=False)
                if same.returncode == 0:
                    continue
            stale.append(path)
        return stale
    finally:
        git("worktree", "remove", "--force", wt, cwd=root, check=False)
        shutil.rmtree(tmp, ignore_errors=True)


def run(root, commit, base):
    root = str(root)
    try:
        if not docs_changed(root, commit, base):
            return 0
        wf = Path(root, WORKFLOW)
        pin = read_pin(wf.read_text(encoding="utf-8")) if wf.is_file() else None
        if not pin:
            print("pre-push: WARNING no dev-standards pin in %s; generated-docs check skipped." % WORKFLOW, file=sys.stderr)
            return 0
        tools = ensure_tools(root, *pin)
        stale = stale_files(root, commit, tools)
    except (subprocess.CalledProcessError, OSError, RuntimeError) as exc:
        detail = getattr(exc, "stderr", None) or str(exc)
        print("pre-push: WARNING generated-docs check skipped (git or network unavailable): %s" % str(detail).strip()[-300:], file=sys.stderr)
        return 0
    if stale:
        print("pre-push: " + MESSAGE, file=sys.stderr)
        for path in stale:
            print("    " + path, file=sys.stderr)
        return 1
    return 0


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--commit", required=True)
    ap.add_argument("--base", default="")
    ap.add_argument("--root", default=None)
    a = ap.parse_args(argv)
    root = a.root or git("rev-parse", "--show-toplevel").stdout.strip()
    return run(root, a.commit, a.base)


if __name__ == "__main__":
    sys.exit(main())
