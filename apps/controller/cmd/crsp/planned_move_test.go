package main

import (
	"context"
	"log/slog"
	"strings"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/machines"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runners"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/scheduler"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/store"
)

// plannedMachines answers the machines API from fixed views.
type plannedMachines struct {
	api.MachinesService
	views []machines.View
}

func (f plannedMachines) List(context.Context) ([]machines.View, error) { return f.views, nil }

func plannedView(id string, joining bool) machines.View {
	m := machines.Machine{ID: id, Name: id, OS: "linux", Arch: "x64", State: "active", Online: true}
	m.Facts.Cores, m.Facts.MemoryBytes = 8, 32<<30
	v := machines.View{Machine: m, Settings: machines.DefaultSettings()}
	if joining {
		v.Join = machines.JoinStatus{State: machines.JoinJoining}
	}
	return v
}

// movedFixture is an engine over a real store with two linux machines, "interim" and "planned", whose join state the
// test flips through the machines API answer; the engine reads the same flag.
type movedFixture struct {
	eng     *scheduler.Engine
	state   *runners.TurnOnState
	joining bool
	views   func() []machines.View
}

func newMovedFixture(t *testing.T) (*movedFixture, api.Options) {
	t.Helper()
	ctx := context.Background()
	st, err := store.OpenForTests(ctx, t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = st.Close() })
	for _, m := range []string{"interim", "planned"} {
		if err := st.SeedMachine(ctx, m, "linux"); err != nil {
			t.Fatal(err)
		}
	}
	f := &movedFixture{state: &runners.TurnOnState{}, joining: true}
	f.eng = scheduler.NewEngine(st, scheduler.WithJoining(func(id string) bool { return id == "planned" && f.joining }))
	f.views = func() []machines.View {
		return []machines.View{plannedView("interim", false), plannedView("planned", f.joining)}
	}
	o := api.Options{TurnOn: f.state, Slots: f.eng, Logger: slog.New(slog.DiscardHandler)}
	o.Machines = plannedMachines{views: f.views()}
	return f, o
}

func jobOn(f *movedFixture, t *testing.T, machine, repo string, id int64) scheduler.JobRef {
	t.Helper()
	j := scheduler.JobRef{Repository: repo, RunID: id, RunAttempt: 1, Job: "build", RunnerName: "eph"}
	if _, err := f.eng.Place(context.Background(), machine, j); err != nil {
		t.Fatal(err)
	}
	return j
}

func slotCount(t *testing.T, f *movedFixture, machine string) int {
	t.Helper()
	st, err := f.eng.Status(context.Background(), machine)
	if err != nil {
		t.Fatal(err)
	}
	return len(st.Slots)
}

// LOOK442, D808: the Turn on loop moves the jobs of the applied repository from the interim machine to the planned one
// the pass after it is Ready, leaves other repositories' jobs, and forgets the interim machine afterwards.
func TestPlannedLoopMovesJobsWhenMachineIsReady(t *testing.T) {
	f, o := newMovedFixture(t)
	ctx := context.Background()
	if err := f.state.SetInterim(ctx, "planned", "interim", "alice/app", "owner"); err != nil {
		t.Fatal(err)
	}
	jobOn(f, t, "interim", "alice/app", 1)
	jobOn(f, t, "interim", "bob/other", 2)

	// While the planned machine joins a pass of the loop moves nothing.
	o.Machines = plannedMachines{views: f.views()}
	passCtx, pass := context.WithCancel(ctx)
	pass()
	api.RunPlannedRunners(passCtx, o)
	if slotCount(t, f, "interim") != 2 {
		t.Fatal("a job left the interim machine while the planned one joins")
	}

	// The machine becomes Ready; the real loop (RunPlannedRunners) does the move.
	f.joining = false
	o.Machines = plannedMachines{views: f.views()}
	loopCtx, stop := context.WithCancel(ctx)
	defer stop()
	moved := make(chan struct{}, 1)
	o.Logger = slog.New(&moveSignal{moved: moved, match: "jobs moved"})
	done := make(chan struct{})
	go func() { defer close(done); api.RunPlannedRunners(loopCtx, o) }()
	<-moved
	stop()
	<-done
	if slotCount(t, f, "planned") != 1 || slotCount(t, f, "interim") != 1 {
		t.Fatalf("slots: planned %d interim %d, want 1 and 1", slotCount(t, f, "planned"), slotCount(t, f, "interim"))
	}
	if in, _ := f.state.Interims(ctx); len(in) != 0 {
		t.Fatalf("interim kept after the move: %+v", in)
	}
}

// LOOK442, D808: a job the planned machine has no slot for goes back to the interim machine and the mapping is kept
// for the next pass.
func TestPlannedMoveKeepsJobWhenPlannedMachineIsFull(t *testing.T) {
	f, o := newMovedFixture(t)
	ctx := context.Background()
	f.joining = false
	o.Machines = plannedMachines{views: f.views()}
	if err := f.state.SetInterim(ctx, "planned", "interim", "alice/app", "owner"); err != nil {
		t.Fatal(err)
	}
	// Fill every job slot of the planned machine with other jobs.
	for i := int64(10); ; i++ {
		if _, err := f.eng.Place(ctx, "planned", scheduler.JobRef{Repository: "x/y", RunID: i, RunAttempt: 1, Job: "b", RunnerName: "e"}); err != nil {
			break
		}
	}
	full := slotCount(t, f, "planned")
	jobOn(f, t, "interim", "alice/app", 1)
	warned := make(chan struct{}, 1)
	o.Logger = slog.New(&moveSignal{moved: warned, match: "jobs to the planned machine"})
	loopCtx, stop := context.WithCancel(ctx)
	defer stop()
	done := make(chan struct{})
	go func() { defer close(done); api.RunPlannedRunners(loopCtx, o) }()
	<-warned
	stop()
	<-done
	if slotCount(t, f, "interim") != 1 || slotCount(t, f, "planned") != full {
		t.Fatalf("job not put back: interim %d planned %d", slotCount(t, f, "interim"), slotCount(t, f, "planned"))
	}
	if in, _ := f.state.Interims(ctx); in["planned"].Machine != "interim" {
		t.Fatalf("interim forgotten too early: %+v", in)
	}
}

// LOOK442: SetInterim keeps one interim machine per planned machine and each repository once.
func TestInterimsAreKeptOncePerRepository(t *testing.T) {
	s := &runners.TurnOnState{}
	ctx := context.Background()
	for _, r := range []string{"b/b", "a/a", "b/b"} {
		if err := s.SetInterim(ctx, "p", "i", r, "o"); err != nil {
			t.Fatal(err)
		}
	}
	in, _ := s.Interims(ctx)
	if got := in["p"]; got.Machine != "i" || len(got.Repositories) != 2 || got.Repositories[0] != "a/a" {
		t.Fatalf("%+v", got)
	}
	if err := s.ClearInterim(ctx, "p", "o"); err != nil {
		t.Fatal(err)
	}
	if in, _ := s.Interims(ctx); len(in) != 0 {
		t.Fatalf("%+v", in)
	}
}

// moveSignal is a log handler that signals when the loop says it moved jobs.
type moveSignal struct {
	moved chan struct{}
	match string
}

func (h *moveSignal) Enabled(context.Context, slog.Level) bool { return true }
func (h *moveSignal) Handle(_ context.Context, r slog.Record) error {
	if strings.Contains(r.Message, h.match) {
		select {
		case h.moved <- struct{}{}:
		default:
		}
	}
	return nil
}
func (h *moveSignal) WithAttrs([]slog.Attr) slog.Handler { return h }
func (h *moveSignal) WithGroup(string) slog.Handler      { return h }
