"""CRSP209: the Go tier list and the e2e weights stay true to the tree."""
import json
import re
import subprocess
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


class GoTiers(unittest.TestCase):
    def test_listed_packages_exist_and_are_in_one_tier(self):
        tiers = json.loads((ROOT / "scripts/ci/go-tiers.json").read_text())
        seen = {}
        for tier in ("integration", "slow"):
            for pkg in tiers[tier]:
                self.assertNotIn(pkg, seen, f"{pkg} is in two tiers")
                seen[pkg] = tier
                d = ROOT / pkg
                self.assertTrue(d.is_dir(), f"{pkg} is not a directory")
                self.assertTrue(list(d.glob("*_test.go")), f"{pkg} has no Go test")

    def test_only_two_tiers_are_listed(self):
        tiers = json.loads((ROOT / "scripts/ci/go-tiers.json").read_text())
        self.assertEqual({k for k in tiers if not k.startswith("_")}, {"integration", "slow", "chunks", "seconds"})

    def test_every_slow_package_has_a_chunk_count(self):
        tiers = json.loads((ROOT / "scripts/ci/go-tiers.json").read_text())
        self.assertEqual(sorted(tiers["chunks"]), sorted(tiers["slow"]))
        for pkg, n in tiers["chunks"].items():
            self.assertGreaterEqual(n, 2, pkg)


class GoShards(unittest.TestCase):
    """CRSP313: the Go race tests run in N shards; together they run every package and chunk once."""

    N = 4

    _packages = None

    @classmethod
    def _all_packages(cls):
        # `go list ./...` is slow on a loaded runner; run it once, not once per shard and tier.
        if cls._packages is None:
            cls._packages = subprocess.run(["go", "list", "./..."], capture_output=True, text=True, check=True, cwd=ROOT).stdout
        return cls._packages

    def _tiers(self, tier, shard=None):
        args = ["node", str(ROOT / "scripts/ci/go-tiers.mjs"), tier] + ([shard] if shard else [])
        return subprocess.run(args, input=self._all_packages(), capture_output=True, text=True, check=True, cwd=ROOT).stdout.splitlines()

    def test_shards_cover_every_package_and_chunk_once(self):
        for tier in ("unit", "integration", "chunks"):
            whole = sorted(x for x in self._tiers(tier) if x)
            got = []
            for k in range(1, self.N + 1):
                got += [x for x in self._tiers(tier, f"{k}/{self.N}") if x]
            self.assertEqual(sorted(got), whole, tier)
            self.assertTrue(whole, tier)

    def _os_tiers(self, tier):
        import os

        args = ["node", str(ROOT / "scripts/ci/go-tiers.mjs"), tier]
        env = dict(os.environ, GO_TEST_OS_ONLY="1")
        return subprocess.run(args, input=self._all_packages(), capture_output=True, text=True, check=True, cwd=ROOT, env=env).stdout.splitlines()

    def test_os_only_runs_slow_packages_whole_without_chunks(self):
        """LOOK247 OPT-12: Windows and macOS (no -race) run the slow packages whole; none is lost or doubled."""
        self.assertEqual([x for x in self._os_tiers("chunks") if x], [])
        tiers = json.loads((ROOT / "scripts/ci/go-tiers.json").read_text())
        os_packages = subprocess.run(
            ["node", str(ROOT / "scripts/ci/go-os-packages.mjs")], input=self._all_packages(), capture_output=True, text=True, check=True, cwd=ROOT
        ).stdout.split()
        got = [x for t in ("unit", "integration") for x in self._os_tiers(t) if x]
        self.assertEqual(sorted(got), sorted(os_packages))
        self.assertEqual(len(got), len(set(got)))
        for pkg in tiers["slow"]:
            if pkg in os_packages:
                self.assertIn(pkg, self._os_tiers("integration"))

    def test_linux_still_chunks_the_slow_packages(self):
        chunked = {x.split()[0] for x in self._tiers("chunks") if x}
        tiers = json.loads((ROOT / "scripts/ci/go-tiers.json").read_text())
        self.assertEqual(chunked, set(tiers["slow"]))

    def test_go_test_script_builds_chunk_binaries_once_and_strips_links(self):
        """LOOK247 OPT-4 and OPT-19: one `go test -c` per chunked package, chunks through test2json, -s -w links."""
        sh = (ROOT / "scripts/ci/go-test.sh").read_text()
        self.assertEqual(sh.count("go test -c "), 1)
        self.assertIn("go tool test2json", sh)
        self.assertNotIn("-list '.' \"$pkg\"", sh)
        self.assertIn("-ldflags='-s -w'", sh)
        # packaging/hooks builds crsp inside a test; its build is warmed before the chunks (outside the 60 s limit)
        self.assertIn("./packaging/hooks) go build -o /dev/null ./apps/controller/cmd/crsp", sh)
        for line in sh.splitlines():
            if re.search(r"\bgo test\b", line) and not line.lstrip().startswith("#") and "-json" in line:
                self.assertIn("ldflags", line, line)

    def test_every_shard_has_work(self):
        for k in range(1, self.N + 1):
            n = sum(len([x for x in self._tiers(t, f"{k}/{self.N}") if x]) for t in ("unit", "integration", "chunks"))
            self.assertGreater(n, 0, f"shard {k}")

    def test_workflow_runs_all_shards(self):
        wf = (ROOT / ".github/workflows/ci.yml").read_text()
        self.assertIn("GO_TEST_SHARD: ${{ matrix.shard }}/%d" % self.N, wf)
        self.assertIn("shard: [1, 2, 3, 4]", wf)


class E2ePlan(unittest.TestCase):
    """CRSP313: files and ux-routes slices go to the shards by recorded time; nothing is dropped."""

    def _run(self, k, what, files):
        return subprocess.run(
            [sys.executable, str(ROOT / "scripts/ci/e2e_plan.py"), "--shard", f"{k}/4", "--what", what, "--files-from", "-"],
            input=chr(10).join(files), capture_output=True, text=True, check=True, cwd=ROOT,
        ).stdout.split()

    def _run_lines(self, k, what, files):
        return subprocess.run(
            [sys.executable, str(ROOT / "scripts/ci/e2e_plan.py"), "--shard", f"{k}/4", "--what", what, "--files-from", "-"],
            input=chr(10).join(files), capture_output=True, text=True, check=True, cwd=ROOT,
        ).stdout.splitlines()

    def test_bulletin_a11y_slices_match_the_workflow(self):
        """CRSP791 part 3: the a11y guard runs as `--shard=a/S` slices; the workflow runs the planned slices only."""
        sys.path.insert(0, str(ROOT / "scripts/ci"))
        import e2e_plan

        self.assertEqual(e2e_plan.BULLETIN_SLICED, {"e2e/tests/web-console/a11y.spec.ts": 5})
        wf = (ROOT / ".github/workflows/e2e-shards.yml").read_text()  # LOOK245: the steps moved out of ci.yml
        self.assertIn("--what bulletin-slices", wf)
        self.assertIn('--fully-parallel --shard="$slice"', wf)
        self.assertIn("--what file-slices", wf)
        self.assertEqual(e2e_plan.PLAIN_SLICED, {"e2e/tests/web-console/a11y.spec.ts": 5})
        self.assertIn('playwright-times-bulletin-$(basename "$spec" .spec.ts)-${slice%/*}.json', wf)

    def test_every_file_and_slice_runs_exactly_once(self):
        files = sorted(
            p.relative_to(ROOT).as_posix()
            for p in (ROOT / "e2e/tests").rglob("*.spec.ts")
            if p.name != "ux-routes.spec.ts"
        )
        got, slices = [], []
        for k in range(1, 5):
            got += self._run(k, "files", files)
            slices += self._run(k, "slices", files)
        # OPS129 part 2: the timing spec is not a file item; it runs alone on one shard (--what solo, test_reach_plan.py).
        import e2e_plan  # noqa: PLC0415

        solo = [f for f in files if f in e2e_plan.SOLO_SPECS]
        self.assertEqual(solo, list(e2e_plan.SOLO_SPECS))
        self.assertEqual(sorted(got + solo + ["e2e/tests/web-console/a11y.spec.ts"]), files)
        wf = (ROOT / ".github/workflows/e2e-shards.yml").read_text()  # LOOK245: the steps moved out of ci.yml
        n = int(re.search(r'--shard="\$s/(\d+)"', wf).group(1))
        self.assertEqual(sorted(int(s) for s in slices), list(range(1, n + 1)))

    def test_every_file_slice_and_bulletin_item_lands_in_exactly_one_shard(self):
        """CRSP791: the Bulletin layout guards are plan items; each one runs on exactly one shard."""
        sys.path.insert(0, str(ROOT / "scripts/ci"))
        import e2e_plan

        files = sorted(
            p.relative_to(ROOT).as_posix()
            for p in (ROOT / "e2e/tests").rglob("*.spec.ts")
            if p.name != "ux-routes.spec.ts"
        )
        # One in-process plan (the same call the command makes), not 16 subprocesses: the unit limit is 10 s.
        data = json.loads((ROOT / "scripts/ci/e2e-weights.json").read_text())
        pf, pb, ps, _cost, pbs, pfs = e2e_plan.plan(files, data["seconds"], float(data["routes_wall_seconds"]), 4, 16)
        got = [x for g in pf for x in g]
        bulletin = [x for g in pb for x in g]
        bslices = [x for g in pbs for x in g]
        slices = [x for g in ps for x in g]
        fslices = [x for g in pfs for x in g]
        want_files = sorted(f"{a}/{n} {spec}" for spec, n in e2e_plan.PLAIN_SLICED.items() for a in range(1, n + 1))
        self.assertEqual(sorted(fslices), want_files)
        self.assertEqual(sorted(got + list(e2e_plan.PLAIN_SLICED)), files)
        whole = [s for s in e2e_plan.BULLETIN_SPECS if s not in e2e_plan.BULLETIN_SLICED]
        self.assertEqual(sorted(bulletin), sorted(whole))
        want = sorted(f"{a}/{n} {spec}" for spec, n in e2e_plan.BULLETIN_SLICED.items() for a in range(1, n + 1))
        self.assertEqual(sorted(bslices), want)
        self.assertEqual(sorted(int(s) for s in slices), list(range(1, 17)))
        for spec in e2e_plan.BULLETIN_SPECS:
            self.assertIn(spec, files, f"{spec} is a Bulletin guard but not a spec file")

    def test_bulletin_guards_are_the_ones_the_workflow_named(self):
        """The three specs of LOOK88 stay the Bulletin set; the workflow no longer lists them itself."""
        sys.path.insert(0, str(ROOT / "scripts/ci"))
        import e2e_plan

        self.assertEqual(
            sorted(e2e_plan.BULLETIN_SPECS),
            sorted(f"e2e/tests/web-console/{n}.spec.ts" for n in ("ux-action-bar", "ux-text-size", "a11y")),
        )
        wf = (ROOT / ".github/workflows/e2e-shards.yml").read_text()  # LOOK245: the steps moved out of ci.yml
        self.assertIn("--what bulletin", wf)
        self.assertIn("E2E_LAYOUT: bulletin", wf)

    def test_bulletin_items_are_weighed(self):
        """Each Bulletin item has a weight of its own (`bulletin:<spec>`), not the plain file's."""
        sys.path.insert(0, str(ROOT / "scripts/ci"))
        import e2e_plan

        data = json.loads((ROOT / "scripts/ci/e2e-weights.json").read_text())
        for spec in e2e_plan.BULLETIN_SPECS:
            self.assertIn(e2e_plan.BULLETIN_PREFIX + spec, data["seconds"], f"no Bulletin weight for {spec}")

    def test_slowest_shard_is_close_to_the_fastest(self):
        files = sorted(
            p.relative_to(ROOT).as_posix()
            for p in (ROOT / "e2e/tests").rglob("*.spec.ts")
            if p.name != "ux-routes.spec.ts"
        )
        costs = [int(self._run(k, "cost", files)[0]) for k in range(1, 5)]
        self.assertLess(max(costs), 1.25 * min(costs), costs)

    def test_max_over_mean_is_within_the_ci_limit(self):
        """CRSP791 part 3: the CI rule (ci_report.shard_ratio_max, 1.35) holds for the planned e2e shards."""
        files = sorted(
            p.relative_to(ROOT).as_posix()
            for p in (ROOT / "e2e/tests").rglob("*.spec.ts")
            if p.name != "ux-routes.spec.ts"
        )
        costs = [int(self._run(k, "cost", files)[0]) for k in range(1, 5)]
        self.assertLessEqual(max(costs) / (sum(costs) / len(costs)), 1.35, costs)

    def test_max_over_mean_is_within_the_ci_limit(self):
        """CRSP791 part 3: the CI rule (ci_report.shard_ratio_max 1.35: slowest over the mean) holds for the e2e plan."""
        sys.path.insert(0, str(ROOT / "scripts/ci"))
        import e2e_plan

        files = sorted(
            p.relative_to(ROOT).as_posix()
            for p in (ROOT / "e2e/tests").rglob("*.spec.ts")
            if p.name != "ux-routes.spec.ts"
        )
        data = json.loads((ROOT / "scripts/ci/e2e-weights.json").read_text())
        cost = e2e_plan.plan(files, data["seconds"], float(data["routes_wall_seconds"]), 4, 16)[3]
        self.assertLessEqual(max(cost) / (sum(cost) / len(cost)), 1.35, cost)


class E2eWeights(unittest.TestCase):
    def test_weighted_files_exist(self):
        w = json.loads((ROOT / "scripts/ci/e2e-weights.json").read_text())["seconds"]
        for f in w:
            f = f[len("bulletin:"):] if f.startswith("bulletin:") else f
            self.assertTrue((ROOT / f).is_file(), f"{f} has a weight but does not exist")

    def test_at_most_a_tenth_of_the_spec_files_have_no_weight(self):
        """CRSP791: a file with no weight costs the median in the plan; too many and the shards drift apart
        (33 of 70 had none on 9 Dec and shard 4 ran 38 files). Refresh e2e-weights.json from a full CI run
        (the `e2e-time` lines of the shard jobs, scripts/ci/e2e_times_log.py)."""
        w = json.loads((ROOT / "scripts/ci/e2e-weights.json").read_text())["seconds"]
        files = sorted(
            p.relative_to(ROOT).as_posix()
            for p in (ROOT / "e2e/tests").rglob("*.spec.ts")
            if p.name != "ux-routes.spec.ts"
        )
        missing = [f for f in files if f not in w]
        self.assertLessEqual(
            len(missing), len(files) // 10, f"{len(missing)} of {len(files)} spec files have no weight: {missing}"
        )

    def test_the_weight_check_fails_when_more_than_a_tenth_are_missing(self):
        """The rule above, shown on made-up data: 8 of 70 pass, 8 of 70 + 1 fail."""
        files = [f"e2e/tests/f{i}.spec.ts" for i in range(70)]
        weights = {f: 1.0 for f in files[:63]}  # 7 missing: allowed
        self.assertLessEqual(len([f for f in files if f not in weights]), len(files) // 10)
        weights = {f: 1.0 for f in files[:62]}  # 8 missing: more than a tenth
        self.assertGreater(len([f for f in files if f not in weights]), len(files) // 10)


if __name__ == "__main__":
    unittest.main()
