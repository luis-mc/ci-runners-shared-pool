package checks

import (
	"strings"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/doctor"
)

// OPS147: a WSL that does not answer is one plain row with one plain fix, and no button.
func TestMachineEngineSaysWSLIsNotAnswering(t *testing.T) {
	fs := engineRun(t, engineFake{states: []doctor.EngineState{
		{Machine: named(win(), "hung"), Kind: "none", Reason: "WSL is not answering.", WSLSilent: true},
	}})
	if len(fs) != 1 {
		t.Fatalf("%d findings", len(fs))
	}
	f := fs[0]
	wantSaw(t, f)
	if f.Severity != doctor.Warn || f.Title != "WSL is not answering on hung" {
		t.Fatalf("severity %v title %q", f.Severity, f.Title)
	}
	if !strings.Contains(f.Fix.Text, "Restart the WSL service") || f.Fix.Command != "Restart-Service WSLService" || !f.Fix.Admin {
		t.Fatalf("fix %+v", f.Fix)
	}
	if !f.NoAction {
		t.Fatal("the row must offer no button: crsp never restarts the WSL service by itself")
	}
	if f.Fix.Link != "" {
		t.Fatalf("no wizard link while WSL is silent, got %q", f.Fix.Link)
	}
	if len(f.Manual) != 1 || f.Manual[0].OS != "windows" {
		t.Fatalf("manual %+v", f.Manual)
	}
	for _, s := range f.Manual[0].Steps {
		if strings.Contains(s, "run wsl --shutdown") || strings.Contains(s, "Run wsl --shutdown") {
			t.Fatalf("the steps must not tell the owner to run wsl --shutdown while WSL hangs: %q", s)
		}
	}
	for _, s := range []string{f.Title, f.Saw, f.Detail, f.Fix.Text} {
		if strings.Contains(s, "Windows Subsystem for Linux") {
			t.Fatalf("plain words say WSL: %q", s)
		}
	}
}
