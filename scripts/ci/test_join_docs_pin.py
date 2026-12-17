"""RELEASE-171 (G1): the join builds generated docs with the dev-standards checkout CI pins, and rebuilds them
before its light check."""
import os
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "delivery"))
import join  # noqa: E402

SCRIPT = "claude/plugins/docs/scripts/docs_index.py"


def git(cwd, *args):
    env = {k: v for k, v in os.environ.items() if not k.startswith("GIT_")}
    env.update(GIT_AUTHOR_NAME="t", GIT_AUTHOR_EMAIL="t@example.invalid",
               GIT_COMMITTER_NAME="t", GIT_COMMITTER_EMAIL="t@example.invalid")
    return subprocess.run(["git", *args], cwd=cwd, env=env, check=True, capture_output=True, text=True).stdout.strip()


def write(path: Path, text: str):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding="utf-8")


class PinnedDocsScript(unittest.TestCase):
    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, self.tmp, ignore_errors=True)
        self.root = self.tmp / "repo"
        self.home = self.tmp / "home"
        self.home.mkdir()
        write(self.root / "scripts/ci/prepush_docs_fresh.py", (HERE / "prepush_docs_fresh.py").read_text(encoding="utf-8"))
        tools = self.root / ".dev-standards-tools"
        tools.mkdir(parents=True)
        git(tools, "init", "-q")
        write(tools / SCRIPT, "# pinned\n")
        git(tools, "add", "-A")
        git(tools, "commit", "-q", "-m", "pin")
        self.sha = git(tools, "rev-parse", "HEAD")
        self.cache = self.home / ".claude/plugins/cache/m/luismc-docs/9.9.9/scripts/docs_index.py"
        write(self.cache, "# newer plugin cache\n")
        env = {k: v for k, v in os.environ.items() if k != "LUISMC_DOCS_WORK"}
        patcher = mock.patch.dict(os.environ, env, clear=True)
        patcher.start()
        self.addCleanup(patcher.stop)

    def pin(self, ref):
        write(self.root / ".github/workflows/dev-standards.yml",
              "jobs:\n  docs:\n    steps:\n      - uses: actions/checkout@x\n        with:\n"
              "          repository: luis-mc/dev-standards\n          ref: %s\n" % ref)

    def test_the_ci_pin_wins_over_a_newer_plugin_cache(self):
        self.pin(self.sha)
        got = join.find_docs_script("docs_index.py", home=str(self.home), root=self.root)
        self.assertEqual(got, self.root / ".dev-standards-tools" / SCRIPT)

    def test_without_a_pin_the_plugin_cache_is_used(self):
        got = join.find_docs_script("docs_index.py", home=str(self.home), root=self.root)
        self.assertEqual(got, self.cache)


class RebuildBeforeLightCheck(unittest.TestCase):
    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, self.tmp, ignore_errors=True)
        self.root = self.tmp / "repo"
        self.root.mkdir()
        git(self.root, "init", "-q")
        write(self.root / "docs/features/index.md", "stale\n")
        write(self.root / SCRIPT, "import pathlib, sys\n"
              "root = pathlib.Path(sys.argv[sys.argv.index('--root') + 1])\n"
              "(root / 'docs/features/index.md').write_text('fresh\\n')\n")
        git(self.root, "add", "-A")
        git(self.root, "commit", "-q", "-m", "start")

    def test_a_stale_generated_doc_is_rebuilt_and_committed(self):
        self.assertEqual(join.rebuild_generated_docs(self.root), "rebuilt")
        self.assertEqual((self.root / "docs/features/index.md").read_text(), "fresh\n")
        self.assertEqual(git(self.root, "log", "-1", "--format=%s"), "Rebuild generated docs")
        self.assertEqual(git(self.root, "status", "--porcelain"), "")
        self.assertEqual(join.rebuild_generated_docs(self.root), "fresh")


if __name__ == "__main__":
    unittest.main()
