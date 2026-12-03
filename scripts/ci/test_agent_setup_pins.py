"""OPS98: the tool pins in scripts/delivery/agent_setup.sh equal the pins CI runs."""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SETUP = (ROOT / "scripts/delivery/agent_setup.sh").read_text(encoding="utf-8")
CI = (ROOT / ".github/workflows/ci.yml").read_text(encoding="utf-8")


def _pin(name: str) -> str:
    m = re.search(r"^%s=(\S+)" % name, SETUP, re.M)
    assert m, "agent_setup.sh has no %s pin" % name
    return m.group(1)


def test_golangci_lint_pin_matches_ci():
    ci_versions = set(re.findall(r"golangci-lint[^\n]*@(v[\d.]+)", CI)) | set(
        re.findall(r"^\s*version:\s*(v2[\d.]+)", CI, re.M)
    )
    assert ci_versions == {_pin("GOLANGCI_LINT_VERSION")}


def test_node_major_pin_matches_ci_and_engines():
    majors = set(re.findall(r"node-version:\s*(\d+)\s*$", CI, re.M))
    assert majors == {_pin("CI_NODE_MAJOR")}
    engines = json.loads((ROOT / "package.json").read_text())["engines"]["node"]
    assert engines == ">=%s" % _pin("CI_NODE_MAJOR")


def test_gitleaks_pin_in_tools_json_matches_ci():
    pin = json.loads((ROOT / "scripts/delivery/tools.json").read_text())["gitleaks"]
    assert re.search(r"GITLEAKS_VERSION:\s*%s\b" % re.escape(pin["version"]), CI)
    assert re.search(r"GITLEAKS_SHA256:\s*%s\b" % pin["sha256"]["linux_x64"], CI)


def test_go_and_pnpm_are_read_not_pinned():
    # Read from go.mod and package.json at run time; a literal here would be a second pin.
    assert "go.mod" in SETUP and "packageManager" in SETUP
    assert not re.search(r"^(GO_TOOLCHAIN|PNPM_VERSION)=", SETUP, re.M)
    assert re.search(r"^toolchain go[\d.]+$", (ROOT / "go.mod").read_text(), re.M)
