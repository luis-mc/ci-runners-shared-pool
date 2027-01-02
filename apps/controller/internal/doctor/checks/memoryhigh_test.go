package checks

import (
	"strings"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/doctor"
)

func TestMachineMemoryHigh(t *testing.T) {
	for _, c := range []struct {
		name       string
		warn, hold bool
		severity   doctor.Severity
		title      string
	}{
		{"normal", false, false, doctor.OK, "is not full"},
		{"warn", true, false, doctor.Warn, "almost full"},
		{"hold", true, true, doctor.Warn, "takes no new jobs"},
	} {
		t.Run(c.name, func(t *testing.T) {
			m := healthyMachine()
			m.PoolMemory.TotalBytes = 32 << 30
			m.Load.MemoryKnown, m.Load.MemoryPct = true, 90
			m.Load.MemoryWarn, m.Load.MemoryHold = c.warn, c.hold
			m.Load.WSLVMBytes, m.Load.CrspBytes = 9<<30, 1<<30
			fs := run(t, doctor.Env{Fleet: &fleet{machines: []doctor.Machine{m}}}, "machine.memory.high")
			if len(fs) != 1 || fs[0].Severity != c.severity || !strings.Contains(fs[0].Title, c.title) {
				t.Fatalf("findings: %+v", fs)
			}
			if c.warn && fs[0].Saw != "Memory 90% used of 32.0 GB: WSL 9.0 GB, crsp 1.0 GB, everything else 18.8 GB." {
				t.Fatalf("saw: %q", fs[0].Saw)
			}
		})
	}
}
