package fixes

import (
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/doctor"
)

// OPS147: a finding that asks for no button gets none, and keeps its own steps by hand; an engine finding
// without that flag still gets Start Docker.
func TestDecoratorLeavesAWSLSilentRowWithoutAButton(t *testing.T) {
	dec := Decorator(func(string) bool { return true })
	own := []doctor.ManualSteps{{OS: "windows", Steps: []string{"Open PowerShell as administrator."}}}
	hung := dec(doctor.Finding{Check: "machine.engine", Subject: doctor.Subject{Kind: "machine", ID: "m1"}, Severity: doctor.Warn, NoAction: true, Manual: own})
	if hung.Action != nil {
		t.Fatalf("button %+v on a WSL that does not answer", hung.Action)
	}
	if len(hung.Manual) != 1 || hung.Manual[0].Steps[0] != "Open PowerShell as administrator." {
		t.Fatalf("manual %+v", hung.Manual)
	}
	down := dec(doctor.Finding{Check: "machine.engine", Subject: doctor.Subject{Kind: "machine", ID: "m1"}, Severity: doctor.Warn})
	if down.Action == nil || down.Action.ID != StartEngine {
		t.Fatalf("a stopped engine lost Start Docker: %+v", down.Action)
	}
}
