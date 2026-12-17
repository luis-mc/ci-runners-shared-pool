"""OPS129: the image lane key follows images/ and the files the image build reads, not apps/ or packages/."""
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts" / "delivery"))
import pass_records as P  # noqa: E402

ENV = {**os.environ, "GIT_AUTHOR_NAME": "t", "GIT_AUTHOR_EMAIL": "t@t", "GIT_COMMITTER_NAME": "t", "GIT_COMMITTER_EMAIL": "t@t"}
TABLE = json.loads((ROOT / "scripts" / "delivery" / "ci-shards.json").read_text(encoding="utf-8"))
SHARD = next(s for s in TABLE["shards"] if s["id"] == "image")
CI = (ROOT / ".github" / "workflows" / "ci.yml").read_text(encoding="utf-8")


def git(cwd, *args):
    r = subprocess.run(["git", *args], cwd=cwd, capture_output=True, text=True, env=ENV)
    assert r.returncode == 0, (args, r.stderr)


class ImageKey(unittest.TestCase):
    def setUp(self):
        self.work = Path(tempfile.mkdtemp(prefix="ops129-"))
        self.addCleanup(shutil.rmtree, self.work, True)
        git(self.work, "init", "-q")
        for path in SHARD["inputs"] + ["apps", "packages"] + TABLE["root_files"]:
            p = self.work / path
            if path.endswith((".yml", ".json", ".mod", ".sum", ".yaml")):
                p.parent.mkdir(parents=True, exist_ok=True)
                p.write_text("v1")
            else:
                p.mkdir(parents=True, exist_ok=True)
                (p / "f.txt").write_text("v1")
        (self.work / "scripts" / "delivery").mkdir(parents=True, exist_ok=True)
        (self.work / "scripts" / "delivery" / "ci-shards.json").write_text(json.dumps(TABLE))
        git(self.work, "add", "-A")
        git(self.work, "commit", "-q", "-m", "c1")

    def key(self):
        key, why = P.inputs_key(str(self.work), TABLE, "image")
        self.assertIsNotNone(key, why)
        return key

    def change(self, rel):
        (self.work / rel).write_text("v2")
        git(self.work, "commit", "-qam", "change " + rel)

    def test_the_app_and_the_packages_do_not_move_the_key(self):
        before = self.key()
        self.change("apps/f.txt")
        self.change("packages/f.txt")
        self.assertEqual(self.key(), before)

    def test_the_image_files_and_the_workflow_move_the_key(self):
        before = self.key()
        self.change("images/f.txt")
        after_images = self.key()
        self.assertNotEqual(after_images, before)
        self.change(".github/workflows/image-build.yml")
        self.assertNotEqual(self.key(), after_images)

    def test_the_inputs_name_no_app_path(self):
        for bad in ("apps", "packages", ".github/workflows/build.yml"):
            self.assertNotIn(bad, SHARD["inputs"])
        self.assertIn("images", SHARD["inputs"])


class RunSummary(unittest.TestCase):
    def test_a_carried_image_lane_shows_its_hash_in_the_summary(self):
        m = re.search(r"  lane-records:\n(.*?)(?=^  [a-z0-9-]+:\n)", CI, re.S | re.M)
        body = m.group(1)
        self.assertIn("GITHUB_STEP_SUMMARY", body)
        self.assertIn("inputs hash", body)

    def test_the_app_step_runs_exactly_when_the_lane_is_carried_and_fails_the_run_when_red(self):
        m = re.search(r"  image-app:\n(.*?)(?=^  [a-z0-9-]+:\n)", CI, re.S | re.M)
        body = m.group(1)
        self.assertIn("needs.lane-records.outputs.image == 'true'", body)
        self.assertIn("crsp-linux-amd64", body)
        m = re.search(r"  carry-ok:\n(.*?)(?=^  [a-z0-9-]+:\n)", CI, re.S | re.M)
        self.assertIn("image-app,", m.group(1))
        self.assertIn('ignore="$ignore,image-app"', m.group(1))


if __name__ == "__main__":
    unittest.main()
