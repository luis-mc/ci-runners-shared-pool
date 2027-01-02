package agent_test

import (
	"slices"
	"strconv"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/agent"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/load"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/machines"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/power"
)

type memBox struct {
	*fakeSys
	now time.Time
	pct float64
}

func (m *memBox) Now() time.Time { return m.now }
func (m *memBox) WinMemory() (float64, int64, error) {
	return m.pct, 32 << 30, nil
}

func (m *memBox) ReadFile(path string) (string, error) {
	if path == "/proc/meminfo" {
		return "MemTotal: 1000 kB\nMemAvailable: " + strconv.Itoa(int(1000-10*m.pct)) + " kB\n", nil
	}
	return m.fakeSys.ReadFile(path)
}

// CRSP978, D331: at 90 % for a minute new jobs wait, whatever the budget says,
// until the memory is under 85 % for 2 minutes. The same on both systems.
func TestGateHoldsNewJobsWhileTheMemoryIsFull(t *testing.T) {
	for _, goos := range []string{"linux", "windows"} {
		t.Run(goos, func(t *testing.T) {
			box := linuxBox()
			box.goos = goos
			m := &memBox{fakeSys: &fakeSys{box}, now: time.Date(2027, 1, 2, 12, 0, 0, 0, time.UTC), pct: 92}
			sm := load.NewSampler(m)
			g := agent.NewGate(sm)
			g.SetPower(power.Static{})
			s := machines.DefaultSettings()
			s.JobSlots, s.BudgetMemoryPct = 2, 95
			g.SetSettings(s, machines.StateActive)
			run := func(d time.Duration) {
				for end := m.now.Add(d); m.now.Before(end); m.now = m.now.Add(5 * time.Second) {
					sm.Sample()
				}
			}
			run(30 * time.Second)
			if d := g.Start("spike", job, "persistent"); !d.Go {
				t.Fatalf("a short spike held the job: %v", d.Reasons)
			}
			run(time.Minute)
			if d := g.Start("full", job, "persistent"); d.Go || !slices.Contains(d.Reasons, machines.PauseReasonMemoryLow) {
				t.Fatalf("90 %% for a minute: %+v", d)
			}
			if a := g.Acceptance(); a.Accepting || a.Reason != machines.PauseReasonMemoryLow {
				t.Fatalf("acceptance: %+v", a)
			}
			if g.SlotsUsed() != 1 {
				t.Fatal("the running job must keep running")
			}
			m.pct = 60
			run(3 * time.Minute)
			if d := g.Start("after", job, "persistent"); !d.Go {
				t.Fatalf("under 85 %% for 2 minutes releases: %v", d.Reasons)
			}
		})
	}
}

func TestMemoryLowIsTheReasonTheControllerNames(t *testing.T) {
	now := time.Date(2027, 1, 2, 12, 0, 0, 0, time.UTC)
	a := machines.ComputeAvailability(true, machines.StateActive, machines.Settings{}, machines.Policy{ReportedAt: now, PauseReason: machines.PauseReasonMemoryLow}, now)
	if a.Taking || a.Reason != machines.NotTakingMemoryLow {
		t.Fatalf("%+v", a)
	}
}
