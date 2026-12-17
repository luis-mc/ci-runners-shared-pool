"""CRSP375/CRSP376: ci.yml uses the shipped skip check and the lane pass records; the watcher config is set."""
import json
import pathlib
import re
import unittest

ROOT = pathlib.Path(__file__).resolve().parents[2]
CI = (ROOT / ".github" / "workflows" / "ci.yml").read_text(encoding="utf-8")


class SkipCheck(unittest.TestCase):
    def test_push_uses_the_shipped_skip_check(self):
        self.assertIn("python3 scripts/delivery/ci_skip_check.py", CI)
        self.assertNotIn("scripts/ci/ci_skip_check.py", CI)
        self.assertFalse((ROOT / "scripts" / "ci" / "ci_skip_check.py").exists())

    def test_a_manual_run_never_skips(self):
        self.assertRegex(CI, r'\*\) echo "skip=false" >> "\$GITHUB_OUTPUT"')

    def test_watcher_tests_what_will_merge_and_retries_infrastructure_once(self):
        w = json.loads((ROOT / ".delivery" / "config.json").read_text(encoding="utf-8"))["watcher"]
        self.assertEqual(w["merge_result"], "update")
        self.assertIs(w["infra_retry"], True)


LIFECYCLE = (ROOT / ".github" / "workflows" / "lifecycle.yml").read_text(encoding="utf-8")
TABLE = json.loads((ROOT / "scripts" / "delivery" / "ci-shards.json").read_text(encoding="utf-8"))


def job(text, name):
    """The text of one top-level job of a workflow."""
    m = re.search(r"^  %s:\n(.*?)(?=^  [a-z0-9-]+:\n|\Z)" % re.escape(name), text, re.S | re.M)
    assert m, name
    return m.group(1)


class PassRecords(unittest.TestCase):
    def test_every_costly_lane_lists_inputs(self):
        shards = {s["id"]: s for s in TABLE["shards"]}
        self.assertEqual(set(shards), {"image", "test-os", "msi"})
        for sid, s in shards.items():
            self.assertTrue(s.get("inputs"), sid)
            self.assertTrue(s.get("commands"), sid)

    def test_image_and_os_lanes_wait_for_the_record_check(self):
        for name in ("image", "test-os"):
            body = job(CI, name)
            self.assertIn("lane-records", body, name)
            self.assertRegex(body, r"needs\.lane-records\.outputs\.\w+ != 'true'", name)

    def test_msi_lanes_skip_on_a_record_and_the_release_check_still_runs(self):
        self.assertIn("use_records: true", job(CI, "lifecycle"))
        self.assertIn("needs.records.outputs.hit != 'true'", job(LIFECYCLE, "windows"))
        self.assertIn("needs: [records, windows]", job(LIFECYCLE, "release-check"))
        self.assertIn("if: ${{ always() }}", job(LIFECYCLE, "release-check"))

    def test_a_manual_run_never_reads_records(self):
        self.assertIn('"$EVENT" != "workflow_dispatch"', job(CI, "lane-records"))
        self.assertIn('[ "$USE_RECORDS" = "true" ]', job(LIFECYCLE, "records"))

    def test_only_the_records_job_may_write_contents(self):
        self.assertEqual(len(re.findall(r"^\s+contents: write$", CI, re.M)), 1)
        self.assertIn("contents: write", job(CI, "pass-records"))
        self.assertNotIn("contents: write", LIFECYCLE)

    def test_records_are_read_from_main_only(self):
        # to-result reads only the default branch (DL-118); nothing here passes --read-from
        self.assertNotIn("--read-from", CI + LIFECYCLE)


class ReleaseRunsDoNotWait(unittest.TestCase):
    """LOOK245 (OPT-1, D451): a release run starts the e2e shards and the image at once; other runs keep lint and types first."""

    PAIRS = (("e2e-shards", "e2e-shards-release", "e2e-shards.yml"), ("image", "image-release", "image-build.yml"))

    @staticmethod
    def needs(body):
        m = re.search(r"^    needs: \[(.*?)\]", body, re.M)
        assert m
        return [n.strip() for n in m.group(1).split(",")]

    def test_the_release_caller_never_names_lint_or_types(self):
        for normal, release, _ in self.PAIRS:
            self.assertNotIn("lint", self.needs(job(CI, release)), release)
            self.assertNotIn("types", self.needs(job(CI, release)), release)
            self.assertIn("build", self.needs(job(CI, release)), release)
            self.assertTrue({"lint", "types"} <= set(self.needs(job(CI, normal))), normal)

    def test_exactly_one_caller_runs_for_a_run(self):
        for normal, release, _ in self.PAIRS:
            self.assertIn("needs.decide.outputs.release != 'true'", job(CI, normal), normal)
            self.assertIn("needs.decide.outputs.release == 'true'", job(CI, release), release)
            self.assertNotIn("needs.decide.outputs.release == 'true' ||", job(CI, normal), normal)

    def test_both_callers_run_the_same_workflow_with_the_same_other_conditions(self):
        for normal, release, wf in self.PAIRS:
            for name in (normal, release):
                self.assertIn("uses: ./.github/workflows/" + wf, job(CI, name), name)
            def common(body):
                cond = re.search(r"^    if: \$\{\{ (.*) \}\}$", body, re.M).group(1)
                parts = [x.strip() for x in cond.split(" && ")]
                return [x for x in parts if "release" not in x and "lint" not in x and "types" not in x]
            self.assertEqual(common(job(CI, normal)), common(job(CI, release)), normal)

    def test_the_called_workflows_are_leaf_workflows_without_needs(self):
        for _, _, wf in self.PAIRS:
            text = (ROOT / ".github" / "workflows" / wf).read_text(encoding="utf-8")
            self.assertRegex(text, r"(?m)^on:\n  workflow_call:")
            self.assertNotIn("needs.", text, wf)
            self.assertNotIn("\n    needs:", text, wf)
            self.assertNotIn("uses: ./.github/workflows", text, wf)

    def test_every_consumer_reads_both_results(self):
        for name in ("e2e", "e2e-times", "carry-ok"):
            self.assertIn("e2e-shards-release", job(CI, name), name)
        for name in ("pass-records", "carry-ok"):
            self.assertIn("image-release", job(CI, name), name)
        self.assertIn("needs.e2e-shards-release.result", job(CI, "e2e"))
        self.assertIn("needs.image-release.result", job(CI, "pass-records"))

    def test_a_release_run_checks_the_release_twins_under_the_plans_names(self):
        body = job(CI, "carry-ok")
        self.assertIn('.image = ."image-release"', body)
        self.assertIn('."e2e-shards" = ."e2e-shards-release"', body)
        self.assertIn('del(."image-release", ."e2e-shards-release")', body)


IMAGE_BUILD = (ROOT / ".github" / "workflows" / "image-build.yml").read_text(encoding="utf-8")
BASE_IMAGE = (ROOT / ".github" / "workflows" / "base-image.yml").read_text(encoding="utf-8")


def step(text, name):
    """The text of one step, found by its `name:`."""
    m = re.search(r"^      - name: %s\n(.*?)(?=^      - |^      # |\Z)" % re.escape(name), text, re.S | re.M)
    assert m, name
    return m.group(1)


class StoredLlvmLayer(unittest.TestCase):
    """LOOK245 (OPT-2): the image job reuses the llvm layer stored by key and still checks it."""

    def test_a_hit_skips_the_build_and_a_miss_builds_as_before(self):
        build = step(IMAGE_BUILD, "docker build llvm layer (no push)")
        self.assertIn("steps.llvm-copy.outputs.reused != 'true'", build)
        self.assertIn("context: images/layers/llvm", build)
        self.assertIn("load: true", build)
        self.assertIn("tags: crsp-layer-llvm:ci", build)

    def test_the_lookup_uses_the_layer_key_and_the_layer_package(self):
        self.assertIn("image_key.py key", step(IMAGE_BUILD, "Key of the stored llvm layer"))
        self.assertIn("--layer llvm", step(IMAGE_BUILD, "Key of the stored llvm layer"))
        self.assertIn("base-${ARCH}-llvm", step(IMAGE_BUILD, "Look up the stored llvm layer"))
        copy = step(IMAGE_BUILD, "Reuse the stored llvm layer")
        self.assertIn("docker tag", copy)
        self.assertIn("crsp-layer-llvm:ci", copy)
        self.assertIn("reused=false", copy)  # a failed pull falls back to the build

    def test_the_job_user_check_runs_on_the_image_whether_built_or_pulled(self):
        check = step(IMAGE_BUILD, "llvm layer tools run as the job user")
        self.assertNotIn("if:", check)
        for cmd in ('test "$(id -u)" != 0', "clang-cl --version", "lld-link --version", "command -v llvm-lib"):
            self.assertIn(cmd, check)

    def test_main_publishes_the_layer_with_the_labels_the_reader_checks(self):
        push = step(BASE_IMAGE, "Build and push the llvm layer")
        self.assertIn("context: images/layers/llvm", push)
        self.assertIn("BASE_IMAGE=${{ steps.stored.outputs.repo }}:${{ steps.key.outputs.key }}", push)
        self.assertIn("org.crsp.inputs-hash=${{ steps.llvm-key.outputs.key }}", push)
        self.assertIn("org.crsp.built-by-ref=${{ github.ref }}", push)
        self.assertIn("if: ${{ github.ref == 'refs/heads/main' }}", BASE_IMAGE)
        self.assertIn("images/**", BASE_IMAGE)

    def test_the_image_lane_record_covers_the_new_workflow_file(self):
        shard = next(s for s in TABLE["shards"] if s["id"] == "image")
        for f in (".github/workflows/image-build.yml", ".github/workflows/base-image.yml", "scripts/ci"):
            self.assertIn(f, shard["inputs"])


GATE = json.loads((ROOT / "scripts" / "delivery" / "gate.json").read_text(encoding="utf-8"))
GO_TEST = (ROOT / "scripts" / "ci" / "go-test.sh").read_text(encoding="utf-8")


class Quarantine(unittest.TestCase):
    def test_the_blocking_run_skips_and_the_other_step_runs_only_the_listed_tests(self):
        self.assertIn('-skip "^($qnames)', GO_TEST)
        self.assertIn('-run "^($qnames)', GO_TEST)
        self.assertIn("GO_TEST_QUARANTINE", GO_TEST)

    def test_the_quarantine_step_never_blocks(self):
        body = job(CI, "go-race")
        m = re.search(r"- name: Go quarantined tests \(non-blocking\)\n(.*?)(?=\n      #|\n      - )", body, re.S)
        self.assertTrue(m)
        self.assertIn("continue-on-error: true", m.group(1))
        self.assertIn("GO_TEST_QUARANTINE: only", m.group(1))

    def test_an_invalid_entry_fails_lint_and_the_gate(self):
        self.assertIn("quarantine_check.py check", job(CI, "lint"))
        guards = {g["name"]: g for g in GATE["always_on_guards"]}
        self.assertEqual(guards["quarantine-valid"]["inputs"], [".delivery/quarantine.json"])

    def test_the_file_exists_and_is_valid(self):
        data = json.loads((ROOT / ".delivery" / "quarantine.json").read_text(encoding="utf-8"))
        self.assertIsInstance(data["tests"], list)


class GateSteps(unittest.TestCase):
    def test_windows_and_web_lint_steps_exist(self):
        steps = {s["name"]: s for s in GATE["steps"]}
        self.assertEqual(steps["lint-windows"]["env"], {"GOOS": "windows"})
        self.assertEqual(steps["lint-web"]["run"], "pnpm -r lint")
        self.assertEqual(GATE["local_gate"], "smoke")

    def test_the_pre_push_hook_lints_windows_and_web(self):
        hook = (ROOT / ".githooks" / "pre-push").read_text(encoding="utf-8")
        self.assertIn("GOOS=windows golangci-lint run ./...", hook)
        self.assertIn("pnpm -r lint", hook)
        self.assertIn("-short", hook)


if __name__ == "__main__":
    unittest.main()


BUILD_YML = (ROOT / ".github" / "workflows" / "build.yml").read_text(encoding="utf-8")


class ReleaseWaitsForLinuxBuildsOnly(unittest.TestCase):
    """OPS129: `build` is the web console and the Linux targets; the rest builds in `build-other`."""

    def test_build_is_linux_only_and_build_other_has_the_rest(self):
        self.assertIn("targets: linux", job(CI, "build"))
        other = job(CI, "build-other")
        self.assertIn("targets: other", other)
        self.assertIn("web-artifact: web-embed-other", other)

    def test_the_release_twins_do_not_name_build_other(self):
        for name in ("image-release", "e2e-shards-release"):
            self.assertNotIn("build-other", job(CI, name))

    def test_build_other_failure_fails_carry_ok(self):
        body = job(CI, "carry-ok")
        self.assertIn("build-other", body)
        self.assertIn('.build = ."build-other"', body)

    def test_the_matrix_rows_cover_all_six_targets_once(self):
        m = re.search(r"include: \$\{\{ fromJSON\((.*)\) \}\}", BUILD_YML)
        self.assertTrue(m)
        rows = re.findall(r"'(\[.*?\])'", m.group(1))
        self.assertEqual(len(rows), 3)
        import json
        linux, other, everything = (json.loads(r) for r in rows)
        key = lambda rs: sorted(f"{r['goos']}-{r['goarch']}" for r in rs)
        self.assertEqual(key(linux), ["linux-amd64", "linux-arm64"])
        self.assertEqual(sorted(key(linux) + key(other)), key(everything))
        self.assertEqual(len(everything), 6)
