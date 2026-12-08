"""CRSP750 (owner D389): Windows and macOS run only the Go packages with OS-specific code; Linux runs all with -race."""
import json
import re
import subprocess
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SCAN = ROOT / "scripts/ci/go-os-packages.mjs"
TIERS = ROOT / "scripts/ci/go-tiers.mjs"


def is_os_specific(root: Path, rel: str) -> bool:
    code = "import(process.argv[1]).then(m => console.log(JSON.stringify(m.isOsSpecific(process.argv[2], process.argv[3]))))"
    out = subprocess.run(
        ["node", "-e", code, SCAN.as_uri(), rel, str(root)], capture_output=True, text=True, check=True
    ).stdout
    return json.loads(out)


class Scan(unittest.TestCase):
    def package(self, files: dict) -> bool:
        with tempfile.TemporaryDirectory() as d:
            pkg = Path(d) / "apps" / "x"
            pkg.mkdir(parents=True)
            for name, body in files.items():
                (pkg / name).write_text(body, encoding="utf-8")
            return is_os_specific(Path(d), "./apps/x")

    def test_plain_package_is_not_os_specific(self):
        self.assertFalse(self.package({"a.go": "package x\n\nfunc A() int { return 1 }\n", "a_test.go": "package x\n"}))

    def test_os_file_suffix(self):
        for name in ["a_windows.go", "a_darwin_test.go", "a_unix.go", "a_other.go", "a_linux_arm64.go"]:
            with self.subTest(name=name):
                self.assertTrue(self.package({"a.go": "package x\n", name: "package x\n"}))

    def test_build_constraint(self):
        self.assertTrue(self.package({"a.go": "//go:build !windows\n\npackage x\n"}))

    def test_runtime_goos_and_os_calls(self):
        for body in [
            'if runtime.GOOS == "windows" {}',
            'import "syscall"',
            'import "golang.org/x/sys/windows"',
            "os.Chmod(p, 0o600)",
            "os.Symlink(a, b)",
            "filepath.VolumeName(p)",
            "info.Mode().Perm()",
            'exec.Command("git")',
        ]:
            with self.subTest(body=body):
                self.assertTrue(self.package({"a.go": "package x\n\n" + body + "\n"}))

    def test_installer_packaging_and_service_places(self):
        with tempfile.TemporaryDirectory() as d:
            for rel in ["./installer/agent", "./packaging/hooks", "./apps/c/internal/service", "./apps/c/internal/agentinstallers"]:
                (Path(d) / rel).mkdir(parents=True)
                (Path(d) / rel / "a.go").write_text("package a\n", encoding="utf-8")
                with self.subTest(rel=rel):
                    self.assertTrue(is_os_specific(Path(d), rel))


class Tree(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.packages = subprocess.run(["go", "list", "./..."], capture_output=True, text=True, check=True, cwd=ROOT).stdout

    def tiers(self, tier: str, os_only: bool) -> list:
        env = {**__import__("os").environ, "GO_TEST_OS_ONLY": "1" if os_only else ""}
        return subprocess.run(
            ["node", str(TIERS), tier], input=self.packages, capture_output=True, text=True, check=True, cwd=ROOT, env=env
        ).stdout.splitlines()

    def test_os_only_is_a_subset_and_keeps_the_os_packages(self):
        everything = set()
        subset = set()
        for tier in ["unit", "integration", "chunks"]:
            everything |= {line.split()[0] for line in self.tiers(tier, False)}
            subset |= {line.split()[0] for line in self.tiers(tier, True)}
        self.assertTrue(subset)
        self.assertLess(len(subset), len(everything))
        self.assertTrue(subset <= everything)
        for pkg in ["./apps/controller/internal/backend/windows", "./apps/controller/internal/tray", "./packaging/hooks"]:
            self.assertIn(pkg, subset)
        self.assertNotIn("./apps/controller/internal/addresses", subset)

    def test_every_package_with_an_os_file_is_kept(self):
        subset = set()
        for tier in ["unit", "integration", "chunks"]:
            subset |= {line.split()[0] for line in self.tiers(tier, True)}
        suffix = re.compile(r"_(windows|darwin|linux|unix)(_test)?\.go$")
        for go in ROOT.glob("apps/**/*.go"):
            if suffix.search(go.name) and "testdata" not in go.parts:
                rel = "./" + go.parent.relative_to(ROOT).as_posix()
                with self.subTest(file=str(go.relative_to(ROOT))):
                    self.assertIn(rel, subset)


class Workflow(unittest.TestCase):
    def test_only_windows_and_macos_narrow_the_packages(self):
        wf = (ROOT / ".github/workflows/ci.yml").read_text(encoding="utf-8")
        test_os = wf[wf.index("\n  test-os:") : wf.index("\n  lifecycle:")]
        self.assertIn("GO_TEST_OS_ONLY: '1'", test_os)
        go_race = wf[wf.index("\n  go-race:") : wf.index("\n  web-tests:")]
        self.assertNotIn("GO_TEST_OS_ONLY", go_race)
        self.assertIn("go-test.sh -race", go_race)


if __name__ == "__main__":
    unittest.main()
