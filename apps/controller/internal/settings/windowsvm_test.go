package settings

import (
	"context"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/audit"
)

// CRSP894: Windows VM jobs are off for every repository until one is named.
func TestWindowsVMIsOffUntilARepositoryIsNamed(t *testing.T) {
	ctx := context.Background()
	s, l := setup(t)
	if s.WindowsVMEnabled(ctx, "luis-mc/app") {
		t.Fatal("on by default")
	}
	list, err := s.SetWindowsVM(ctx, owner, "Luis-MC/App", true)
	if err != nil || len(list) != 1 || list[0] != "luis-mc/app" {
		t.Fatalf("%v %v", list, err)
	}
	if !s.WindowsVMEnabled(ctx, "luis-mc/app") || s.WindowsVMEnabled(ctx, "luis-mc/other") {
		t.Fatal("only the named repository is on")
	}
	if p, _ := l.List(ctx, audit.Filter{}); len(p.Items) != 1 || p.Items[0].Action != ActionWindowsVMSet {
		t.Fatalf("audit %+v", p.Items)
	}
	if _, err := s.SetWindowsVM(ctx, owner, "luis-mc/app", false); err != nil || s.WindowsVMEnabled(ctx, "luis-mc/app") {
		t.Fatalf("off: %v", err)
	}
}

// There is no switch for every repository at once.
func TestWindowsVMRefusesAllRepositories(t *testing.T) {
	s, _ := setup(t)
	for _, bad := range []string{"", "*", "luis-mc", "luis-mc/*", "a/b/c", "owner/ name"} {
		if _, err := s.SetWindowsVM(context.Background(), owner, bad, true); err == nil {
			t.Fatalf("%q was accepted", bad)
		}
	}
}
