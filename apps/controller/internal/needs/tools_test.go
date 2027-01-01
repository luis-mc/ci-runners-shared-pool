package needs

import (
	"reflect"
	"strings"
	"testing"
)

const toolsWorkflow = `name: Linux package
on: push
jobs:
  linux-packages:
    runs-on: ${{ fromJSON(vars.CI_RUNS_ON) }}
    steps:
      - run: python3 scripts/ci/linux_pkg_ci.py
  win:
    runs-on: windows-latest
    steps:
      - run: shellcheck -V
`

func TestScriptPaths(t *testing.T) {
	got := scriptPaths("python3 ./scripts/ci/a.py && bash tools/b.sh; cat ../x.sh /abs/y.sh readme.md")
	want := []string{"scripts/ci/a.py", "tools/b.sh"}
	if !reflect.DeepEqual(got, want) {
		t.Fatalf("got %v want %v", got, want)
	}
}

func TestScriptPathsListsUnreadOnly(t *testing.T) {
	files := map[string][]byte{".github/workflows/p.yml": []byte(toolsWorkflow)}
	if got := ScriptPaths(files, nil, 10); !reflect.DeepEqual(got, []string{"scripts/ci/linux_pkg_ci.py"}) {
		t.Fatal(got)
	}
	have := map[string][]byte{"scripts/ci/linux_pkg_ci.py": []byte("subprocess.run(['bash', 'scripts/ci/inner.sh'])")}
	if got := ScriptPaths(files, have, 10); !reflect.DeepEqual(got, []string{"scripts/ci/inner.sh"}) {
		t.Fatal(got)
	}
	if got := ScriptPaths(files, have, 0); len(got) != 1 {
		t.Fatal(got)
	}
}

// TestScanFindsToolsInScripts: the tools of a script a Linux pool job calls
// become packages; a Windows-hosted job's tools do not.
func TestScanFindsToolsInScripts(t *testing.T) {
	files := map[string][]byte{".github/workflows/p.yml": []byte(toolsWorkflow)}
	scripts := map[string][]byte{
		"scripts/ci/linux_pkg_ci.py": []byte("need = ['rpmbuild', 'gpg', 'setfacl']\nrun('bash scripts/ci/inner.sh')"),
		"scripts/ci/inner.sh":        []byte("shellcheck -x a.sh\ncheckmodule -M -m x.te"),
	}
	rec := ScanWith(files, map[string]string{"CI_RUNS_ON": `["self-hosted","Linux","X64","crsp-home"]`}, ScanInput{Scripts: scripts})
	want := []string{"acl", "checkpolicy", "gnupg", "rpm", "shellcheck"}
	if !reflect.DeepEqual(rec.ToolPackages, want) {
		t.Fatalf("packages %v want %v; tools %+v", rec.ToolPackages, want, rec.Tools)
	}
	for _, h := range rec.Tools {
		if h.Tool == "shellcheck" && !reflect.DeepEqual(h.Sources, []string{"scripts/ci/inner.sh"}) {
			t.Errorf("shellcheck sources %v (the hosted Windows job must not count)", h.Sources)
		}
		if !strings.Contains(h.Why(), "package") {
			t.Errorf("no plain line: %q", h.Why())
		}
	}
}

func TestScanNoToolsNoPackages(t *testing.T) {
	files := map[string][]byte{".github/workflows/p.yml": []byte("on: push\njobs:\n  a:\n    runs-on: [self-hosted, Linux]\n    steps:\n      - run: make test\n")}
	rec := ScanWith(files, nil, ScanInput{})
	if len(rec.Tools) != 0 || len(rec.ToolPackages) != 0 {
		t.Fatalf("%+v", rec)
	}
}

func TestScanDepthLimit(t *testing.T) {
	files := map[string][]byte{".github/workflows/p.yml": []byte("on: push\njobs:\n  a:\n    runs-on: [self-hosted, Linux]\n    steps:\n      - run: bash a.sh\n")}
	scripts := map[string][]byte{"a.sh": []byte("bash b.sh"), "b.sh": []byte("bash c.sh"), "c.sh": []byte("bash d.sh"), "d.sh": []byte("gpg --help")}
	rec := ScanWith(files, nil, ScanInput{Scripts: scripts})
	if len(rec.ToolPackages) != 0 {
		t.Fatalf("a script three levels down is not read: %v", rec.ToolPackages)
	}
}
