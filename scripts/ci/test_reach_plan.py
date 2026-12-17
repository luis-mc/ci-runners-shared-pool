"""OPS129 part 2 (D262, D263): reach_plan.py, the solo timing spec, the branch lifecycle lane and the e2e evidence folders."""
import json
import pathlib
import re
import subprocess
import sys
import tempfile
import unittest

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(HERE))
sys.path.insert(0, str(ROOT / "scripts" / "delivery"))
import e2e_plan  # noqa: E402
import reach_plan as rp  # noqa: E402

CFG = json.loads((ROOT / "scripts" / "delivery" / "ci-scope.json").read_text(encoding="utf-8"))
CI = (ROOT / ".github" / "workflows" / "ci.yml").read_text(encoding="utf-8")
LIFECYCLE = (ROOT / ".github" / "workflows" / "lifecycle.yml").read_text(encoding="utf-8")
SHARDS = (ROOT / ".github" / "workflows" / "e2e-shards.yml").read_text(encoding="utf-8")
CONSOLE = "apps/controller-console/src/screens/"
MIGRATION = "apps/controller/internal/store/migrations/00099_drop.sql"


def job(text, name):
    m = re.search(r"^  %s:\n(.*?)(?=^  [a-z0-9-]+:\n|\Z)" % re.escape(name), text, re.S | re.M)
    assert m, name
    return m.group(1)


class Fixture(unittest.TestCase):
    """A small repository: two screens and their specs."""

    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.root = pathlib.Path(self.tmp.name)
        for rel, text in {
            "e2e/tests/web-console/settings-bar.spec.ts": "test('x')",
            "e2e/tests/web-console/flows.spec.ts": "await page.goto('/jobs/1');",
            "e2e/tests/web-console/machines-list.spec.ts": "await page.goto('/machines');",
            "e2e/tests/web-console/ux-routes.spec.ts": "",
            "e2e/tests/web-console/a11y.spec.ts": "",
            "e2e/tests/web-console/ux-text-size.spec.ts": "",
        }.items():
            f = self.root / rel
            f.parent.mkdir(parents=True, exist_ok=True)
            f.write_text(text, encoding="utf-8")
        self.cfg = {"reach": {
            "lifecycle": {"paths": ["store/migrations/**", "scripts/lifecycle/**"], "arches": ["x64"]},
            "e2e": {"spec_root": "e2e/tests", "console_root": "apps/console/", "screens_root": "apps/console/src/screens/",
                    "shared": ["apps/console/src/shell/**", "packages/ui/**"],
                    "always": ["e2e/tests/web-console/ux-routes.spec.ts", "e2e/tests/web-console/a11y.spec.ts",
                               "e2e/tests/web-console/ux-text-size.spec.ts"]}}}

    def tearDown(self):
        self.tmp.cleanup()

    def plan(self, *files, **kw):
        return rp.plan(list(files), self.cfg, self.root, **kw)


class Lifecycle(Fixture):
    def test_a_migration_reaches_the_x64_lane(self):
        r = self.plan("store/migrations/00005_x.sql")
        self.assertTrue(r["lifecycle"])
        self.assertEqual(r["lifecycle_arches"], ["x64"])

    def test_lifecycle_files_reach_it(self):
        self.assertTrue(self.plan("scripts/lifecycle/windows.ps1")["lifecycle"])

    def test_other_files_do_not(self):
        self.assertFalse(self.plan("apps/console/src/screens/jobs/a.tsx", "README.md")["lifecycle"])

    def test_no_diff_reaches_nothing_unless_all(self):
        self.assertFalse(self.plan()["lifecycle"])
        self.assertTrue(self.plan(force_all=True)["lifecycle"])

    def test_no_reach_block_reaches_nothing(self):
        r = rp.plan(["store/migrations/1.sql"], {}, self.root)
        self.assertEqual((r["lifecycle"], r["e2e"]), (False, "none"))


class E2e(Fixture):
    def test_a_screen_reaches_its_specs_and_the_always_set(self):
        r = self.plan("apps/console/src/screens/settings/Page.tsx")
        self.assertEqual(r["e2e"], "specs")
        self.assertIn("e2e/tests/web-console/settings-bar.spec.ts", r["e2e_specs"])
        for always in self.cfg["reach"]["e2e"]["always"]:
            self.assertIn(always, r["e2e_specs"])
        self.assertNotIn("e2e/tests/web-console/machines-list.spec.ts", r["e2e_specs"])

    def test_a_route_named_in_a_spec_reaches_it(self):
        r = self.plan("apps/console/src/screens/jobs/List.tsx")
        self.assertIn("e2e/tests/web-console/flows.spec.ts", r["e2e_specs"])

    def test_shared_and_non_screen_console_files_reach_every_spec(self):
        for f in ("apps/console/src/shell/Bar.tsx", "packages/ui/Button.tsx", "apps/console/src/api/client.ts"):
            self.assertEqual(self.plan(f)["e2e"], "all", f)

    def test_unit_tests_reach_no_spec(self):
        self.assertEqual(self.plan("apps/console/src/screens/jobs/List.test.tsx")["e2e"], "none")

    def test_a_changed_spec_runs_itself_and_a_deleted_one_does_not(self):
        r = self.plan("e2e/tests/web-console/flows.spec.ts", "e2e/tests/web-console/gone.spec.ts")
        self.assertEqual(r["e2e_specs"], ["e2e/tests/web-console/flows.spec.ts"])

    def test_command_line(self):
        self.assertEqual(rp.command({"e2e": "none", "e2e_specs": []}), "")
        self.assertEqual(rp.command({"e2e": "all", "e2e_specs": []}), "pnpm exec playwright test")
        self.assertEqual(rp.command({"e2e": "specs", "e2e_specs": ["a", "b"]}), "pnpm exec playwright test a b")


class RealConfig(unittest.TestCase):
    """The committed rules, against the real tree: the LC-11 and ux-routes breaks of OPS125 and LOOK401 are reached."""

    def run_plan(self, *files):
        return rp.plan(list(files), CFG, ROOT)

    def test_a_store_migration_runs_the_windows_lifecycle_lane(self):
        r = self.run_plan(MIGRATION)
        self.assertTrue(r["lifecycle"])
        self.assertIn("x64", r["lifecycle_arches"])

    def test_the_logs_database_migrations_do_too(self):
        self.assertTrue(self.run_plan("apps/controller/internal/store/logsdb/migrations/00002_x.sql")["lifecycle"])

    def test_a_settings_change_reaches_ux_routes_a11y_and_text_size(self):
        r = self.run_plan(CONSOLE + "settings/SettingsPage.tsx")
        for spec in ("ux-routes", "a11y", "ux-text-size"):
            self.assertIn("e2e/tests/web-console/%s.spec.ts" % spec, r["e2e_specs"])
        self.assertIn("e2e/tests/web-console/settings-save-bar.spec.ts", r["e2e_specs"])

    def test_every_reached_spec_exists(self):
        r = self.run_plan(CONSOLE + "settings/SettingsPage.tsx", CONSOLE + "jobs/JobsPage.tsx")
        for spec in r["e2e_specs"]:
            self.assertTrue((ROOT / spec).is_file(), spec)

    def test_cli_prints_outputs(self):
        out = subprocess.run([sys.executable, str(HERE / "reach_plan.py"), "--root", str(ROOT), MIGRATION],
                             capture_output=True, text=True, check=True, cwd=ROOT).stdout
        self.assertIn("lifecycle=true", out)
        self.assertIn('lifecycle_arches=["x64"]', out)


class SoloSpec(unittest.TestCase):
    FILES = ["e2e/tests/a.spec.ts", "e2e/tests/b.spec.ts", "e2e/tests/web-console/perf.spec.ts"]

    def test_the_timing_spec_is_not_a_file_item_and_runs_on_exactly_one_shard(self):
        weights = ROOT / "scripts" / "ci" / "e2e-weights.json"
        text = "\n".join(self.FILES)
        ran = []
        for k in range(1, 5):
            argv = lambda what: ["--shard", "%d/4" % k, "--what", what, "--files-from", "-", "--weights", str(weights)]
            for what, bucket in (("files", False), ("solo", True)):
                import io
                old = sys.stdin
                sys.stdin = io.StringIO(text)
                out = io.StringIO()
                real = sys.stdout
                sys.stdout = out
                try:
                    e2e_plan.main(argv(what))
                finally:
                    sys.stdin, sys.stdout = old, real
                got = out.getvalue().split()
                if bucket:
                    ran += got
                else:
                    self.assertNotIn("e2e/tests/web-console/perf.spec.ts", got)
        self.assertEqual(ran, ["e2e/tests/web-console/perf.spec.ts"])


class Workflows(unittest.TestCase):
    def test_the_branch_lifecycle_lane_runs_x64_when_reached_and_never_on_a_release_run(self):
        body = job(CI, "lifecycle-branch")
        self.assertIn("uses: ./.github/workflows/lifecycle.yml", body)
        self.assertIn("needs.decide.outputs.reach-lifecycle == 'true'", body)
        self.assertIn("needs.decide.outputs.release != 'true'", body)
        self.assertIn("arches: ${{ needs.decide.outputs.reach-arches }}", body)
        self.assertIn("release: false", body)

    def test_the_plan_step_skips_release_and_push_runs(self):
        step = CI[CI.index("- id: reach"):]
        step = step[:step.index("\n  # CRSP376")]
        self.assertIn('true:*|*:push)', step)
        self.assertIn("scripts/ci/reach_plan.py --github-output", step)
        self.assertIn("lifecycle=true", step)  # a failed plan runs the lane

    def test_the_release_lane_still_runs_both_arches(self):
        self.assertIn("arches: ${{ ", job(CI, "lifecycle-branch"))
        self.assertNotIn("arches", job(CI, "lifecycle"))
        self.assertIn("""default: '["x64","arm64"]'""", LIFECYCLE)
        self.assertIn("arch: ${{ fromJSON(inputs.arches", LIFECYCLE)
        # an `include:` entry whose arch is not in the list adds a lane of its own, so the runner is an expression
        self.assertNotIn("include:", LIFECYCLE)
        self.assertIn("runs-on: ${{ matrix.arch == 'arm64' && 'windows-11-arm' || 'windows-latest' }}", LIFECYCLE)

    def test_every_playwright_call_has_its_own_output_folder(self):
        calls = [l for l in SHARDS.splitlines() if "pnpm exec playwright test" in l and not l.lstrip().startswith("#")]
        self.assertGreaterEqual(len(calls), 7)
        folders = []
        for line in calls:
            m = re.search(r'--output="?(test-results/artifacts/[^ "]+)', line)
            self.assertIsNotNone(m, line)
            folders.append(m.group(1))
        self.assertEqual(len(folders), len(set(folders)), folders)

    def test_the_failed_run_uploads_the_folders(self):
        i = SHARDS.index("name: playwright-report-shard")
        self.assertIn("path: test-results/artifacts", SHARDS[i:i + 200])

    def test_the_timing_spec_runs_with_one_worker(self):
        self.assertRegex(SHARDS, r"playwright test --workers=1 --output=test-results/artifacts/solo \$solo")

    def test_playwright_keeps_trace_and_screenshot_of_failures_only(self):
        cfg = (ROOT / "playwright.config.ts").read_text(encoding="utf-8")
        self.assertIn("trace: 'retain-on-failure'", cfg)
        self.assertIn("screenshot: 'only-on-failure'", cfg)


class JoinReach(unittest.TestCase):
    def test_join_prints_what_the_joined_diff_reaches(self):
        import join
        with tempfile.TemporaryDirectory() as d:
            root = pathlib.Path(d)
            git = lambda *a: subprocess.run(["git", *a], cwd=d, check=True, capture_output=True,
                                            env={"GIT_AUTHOR_NAME": "t", "GIT_AUTHOR_EMAIL": "t@t", "GIT_COMMITTER_NAME": "t",
                                                 "GIT_COMMITTER_EMAIL": "t@t", "PATH": "/usr/bin:/bin:/usr/local/bin"})
            git("init", "-q", "-b", "main")
            (root / "scripts" / "ci").mkdir(parents=True)
            (root / "scripts" / "delivery").mkdir(parents=True)
            for f in ("reach_plan.py",):
                (root / "scripts" / "ci" / f).write_text((HERE / f).read_text(encoding="utf-8"), encoding="utf-8")
            (root / "scripts" / "delivery" / "area_select.py").write_text(
                (ROOT / "scripts" / "delivery" / "area_select.py").read_text(encoding="utf-8"), encoding="utf-8")
            for f in ("ci_output.py", "shard_balance.py"):
                (root / "scripts" / "delivery" / f).write_text(
                    (ROOT / "scripts" / "delivery" / f).read_text(encoding="utf-8"), encoding="utf-8")
            (root / "scripts" / "delivery" / "ci-scope.json").write_text(json.dumps(CFG), encoding="utf-8")
            git("add", "-A")
            git("commit", "-q", "-m", "base")
            git("update-ref", "refs/remotes/origin/main", "HEAD")
            mig = root / MIGRATION
            mig.parent.mkdir(parents=True)
            mig.write_text("drop table x;", encoding="utf-8")
            git("add", "-A")
            git("commit", "-q", "-m", "migration")
            lines = join.reach_lines(root, "main")
            self.assertEqual(len(lines), 1)
            self.assertIn("lifecycle lanes: x64", lines[0])
            self.assertEqual(join.reach_lines(root / "nowhere", "main"), [])


if __name__ == "__main__":
    unittest.main()
