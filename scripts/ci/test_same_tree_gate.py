import os
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import same_tree_gate as g  # noqa: E402

SHA = "a" * 40
HEAD = "b" * 40
ENV = {"GITHUB_SHA": SHA, "GITHUB_REPOSITORY": "o/r", "GITHUB_EVENT_NAME": "push"}


def run_(name, conclusion="success", status="completed", wf=1, created="2026-01-01T00:00:00Z", head=HEAD):
    return {"name": name, "workflow_id": wf, "status": status, "conclusion": conclusion,
            "created_at": created, "head_sha": head}


def api(pulls, runs):
    def get(path, **q):
        if path.endswith("/pulls"):
            if isinstance(pulls, Exception):
                raise pulls
            return pulls
        return {"total_count": len(runs), "workflow_runs": runs}
    return get


def trees(same=True):
    return lambda c: "t1" if (same or c == SHA) else "t2"


def go(pulls, runs, same=True, env=ENV):
    return g.decide(env, get=api(pulls, runs), tree=trees(same), fetch=lambda *a: None)


PR = [{"number": 7, "head": {"sha": HEAD}}]


class Decide(unittest.TestCase):
    def test_same_tree_all_green_skips(self):
        skip, why = go(PR, [run_("ci", wf=1), run_("pkg", wf=2)])
        self.assertTrue(skip)
        self.assertIn(f"same tree as PR #7 at {HEAD}; CI passed there", why)

    def test_tree_differs_runs(self):
        self.assertFalse(go(PR, [run_("ci")], same=False)[0])

    def test_red_run_runs(self):
        self.assertFalse(go(PR, [run_("ci"), run_("pkg", "failure", wf=2)])[0])

    def test_cancelled_or_pending_run_runs(self):
        self.assertFalse(go(PR, [run_("ci"), run_("pkg", "cancelled", wf=2)])[0])
        self.assertFalse(go(PR, [run_("ci"), run_("pkg", None, "in_progress", wf=2)])[0])

    def test_rerun_replaces_red_run(self):
        runs = [run_("ci", "failure", created="2026-01-01T00:00:00Z"), run_("ci", created="2026-01-02T00:00:00Z")]
        self.assertTrue(go(PR, runs)[0])

    def test_no_runs_or_only_skipped_runs(self):
        self.assertFalse(go(PR, [])[0])
        self.assertFalse(go(PR, [run_("ci", "skipped")])[0])

    def test_no_pr_runs(self):
        self.assertFalse(go([], [run_("ci")])[0])

    def test_api_error_raises_undecided(self):
        with self.assertRaises(g.Undecided):
            go(g.Undecided("boom"), [])

    def test_non_push_never_skips(self):
        self.assertFalse(go(PR, [run_("ci")], env={**ENV, "GITHUB_EVENT_NAME": "pull_request"})[0])

    def test_bad_env_raises(self):
        with self.assertRaises(g.Undecided):
            go(PR, [], env={"GITHUB_EVENT_NAME": "push"})

    def test_bad_head_sha_runs(self):
        self.assertFalse(go([{"number": 1, "head": {"sha": "x"}}], [run_("ci")])[0])


class Main(unittest.TestCase):
    def test_api_error_writes_skip_false_and_exits_zero(self):
        with tempfile.TemporaryDirectory() as d:
            out = os.path.join(d, "out")
            old = dict(os.environ)
            os.environ.update({**ENV, "GITHUB_OUTPUT": out})
            orig = g.gh_api
            g.gh_api = lambda *a, **k: (_ for _ in ()).throw(g.Undecided("api down"))
            try:
                self.assertEqual(g.main(), 0)
            finally:
                g.gh_api = orig
                os.environ.clear()
                os.environ.update(old)
            self.assertIn("skip=false", open(out).read())


if __name__ == "__main__":
    unittest.main()
