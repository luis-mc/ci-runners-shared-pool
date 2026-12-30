package repos

import (
	"context"
	"reflect"
	"testing"
)

const toolsWF = `jobs:
  linux-packages:
    runs-on: [self-hosted, Linux, X64]
    steps: [{run: "python3 scripts/ci/linux_pkg_ci.py"}]
`

// CRSP860: the scan reads the scripts the steps call (two levels), finds the
// tools, and ToolPackages gives the package set from the stored scan.
func TestScanReadsScriptsAndStoresToolPackages(t *testing.T) {
	e := newEnv(t)
	e.world()
	ctx := context.Background()
	e.fake.SetWorkflow("alice/secret", ".github/workflows/pkg.yml", toolsWF)
	e.fake.SetWorkflow("alice/secret", "scripts/ci/linux_pkg_ci.py", "need = ['rpmbuild', 'gpg']\nrun('bash scripts/ci/inner.sh')")
	e.fake.SetWorkflow("alice/secret", "scripts/ci/inner.sh", "shellcheck a.sh; setfacl -m u:x:r f; checkmodule -M x; semodule_package -o a -m b")
	if got := e.svc.ToolPackages(ctx, 101); len(got) != 0 {
		t.Fatalf("before any scan: %v", got)
	}
	if err := e.svc.ScanNeeds(ctx, 101); err != nil {
		t.Fatal(err)
	}
	want := []string{"acl", "checkpolicy", "gnupg", "rpm", "semodule-utils", "shellcheck"}
	if got := e.svc.ToolPackages(ctx, 101); !reflect.DeepEqual(got, want) {
		t.Fatalf("packages %v want %v", got, want)
	}
	if f := e.svc.ToolFindings(ctx, 101); len(f) != 6 {
		t.Fatalf("findings %+v", f)
	}
}

// A repository whose jobs call no known tool adds nothing to the image.
func TestScanWithoutToolsHasNoPackages(t *testing.T) {
	e := newEnv(t)
	e.world()
	ctx := context.Background()
	e.fake.SetWorkflow("alice/secret", ".github/workflows/ci.yml", needsWF)
	if err := e.svc.ScanNeeds(ctx, 101); err != nil {
		t.Fatal(err)
	}
	if got := e.svc.ToolPackages(ctx, 101); len(got) != 0 {
		t.Fatalf("%v", got)
	}
}
