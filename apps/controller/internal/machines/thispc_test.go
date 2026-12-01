package machines_test

import (
	"context"
	"errors"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/agent"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/load"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/machines"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/machines/secretstest"
)

type memThisPC struct{ out bool }

func (m *memThisPC) OutOfPool() bool             { return m.out }
func (m *memThisPC) SetOutOfPool(out bool) error { m.out = out; return nil }

func joinLocal(t *testing.T, e *env) (machines.JoinResult, error) {
	t.Helper()
	ctx := context.Background()
	cred, err := e.Svc.LocalCredential(ctx)
	if err != nil {
		t.Fatal(err)
	}
	return e.Svc.Join(ctx, machines.JoinInput{Code: cred, Local: true, Facts: machines.Facts{OS: "windows", Arch: "x64", HostName: "GameRoomPC"}})
}

// CRSP496: removing the controller's own PC only takes it out of the pool. The question
// says what stays; the built-in agent cannot join again on its own; Add this PC lets it.
func TestRemoveThisPCKeepsTheControllerAndAddThisPCBringsItBack(t *testing.T) {
	e := newEnv(t)
	ctx := context.Background()
	store := &memThisPC{}
	e.Svc.SetThisPC(store, "GameRoomPC")
	res, err := joinLocal(t, e)
	if err != nil {
		t.Fatal(err)
	}
	if st, _ := e.Svc.ThisPC(ctx); !st.InPool || st.MachineID != res.MachineID || st.CanAdd {
		t.Fatalf("this PC = %+v", st)
	}

	_, err = e.Svc.Remove(ctx, "owner", res.MachineID, false)
	var nc *machines.NeedsConfirmationError
	if !errors.As(err, &nc) {
		t.Fatalf("err = %v, want needs confirmation", err)
	}
	all := strings.Join(nc.Names, "\n")
	for _, want := range []string{"controller keeps running", "database", "GitHub App", "not uninstalled", "no data folder is deleted"} {
		if !strings.Contains(all, want) {
			t.Errorf("the question lacks %q:\n%s", want, all)
		}
	}
	if !strings.Contains(nc.Message, "controller keeps running") {
		t.Errorf("message = %q", nc.Message)
	}

	if _, err := e.Svc.Remove(ctx, "owner", res.MachineID, true); err != nil {
		t.Fatal(err)
	}
	if !store.out {
		t.Fatal("this PC is not marked out of the pool")
	}
	// The built-in agent's own rejoin is refused while it is out.
	_, err = joinLocal(t, e)
	var je *machines.JoinError
	if !errors.As(err, &je) || !strings.Contains(je.Reason, machines.LocalOutOfPoolMarker) {
		t.Fatalf("local join while out: %v", err)
	}
	st, err := e.Svc.ThisPC(ctx)
	if err != nil || st.InPool || !st.CanAdd {
		t.Fatalf("this PC = %+v, %v", st, err)
	}

	st, err = e.Svc.AddThisPC(ctx, "owner")
	if err != nil || !st.Adding || store.out {
		t.Fatalf("add this PC = %+v, %v, out=%v", st, err, store.out)
	}
	res2, err := joinLocal(t, e)
	if err != nil {
		t.Fatalf("local join after Add this PC: %v", err)
	}
	if st, _ := e.Svc.ThisPC(ctx); !st.InPool || st.MachineID != res2.MachineID {
		t.Fatalf("this PC = %+v", st)
	}
	if _, err := e.Svc.AddThisPC(ctx, "owner"); !errors.Is(err, machines.ErrConflict) {
		t.Fatalf("add while in the pool: %v", err)
	}
}

// CRSP496: removing another machine never marks the controller's own PC out.
func TestRemoveOtherMachineLeavesThisPCAlone(t *testing.T) {
	e := newEnv(t)
	ctx := context.Background()
	store := &memThisPC{}
	e.Svc.SetThisPC(store, "GameRoomPC")
	r, _ := e.joined("box-1")
	_, err := e.Svc.Remove(ctx, "owner", r.GetMachineId(), false)
	var nc *machines.NeedsConfirmationError
	if !errors.As(err, &nc) || strings.Contains(strings.Join(nc.Names, "\n"), "controller keeps running") {
		t.Fatalf("question for another machine: %v", err)
	}
	if _, err := e.Svc.Remove(ctx, "owner", r.GetMachineId(), true); err != nil {
		t.Fatal(err)
	}
	if store.out {
		t.Fatal("removing another machine marked this PC out")
	}
}

// CRSP496: a separately installed agent on this PC means Add this PC is not offered.
func TestAddThisPCRefusedWhenASeparateAgentHasThisPC(t *testing.T) {
	e := newEnv(t)
	ctx := context.Background()
	e.Svc.SetThisPC(&memThisPC{out: true}, "box-1")
	_, _ = e.joined("box-1")
	st, err := e.Svc.ThisPC(ctx)
	if err != nil || st.CanAdd || !strings.Contains(st.Reason, "already in the pool") {
		t.Fatalf("this PC = %+v, %v", st, err)
	}
	if _, err := e.Svc.AddThisPC(ctx, "owner"); !errors.Is(err, machines.ErrConflict) {
		t.Fatalf("err = %v", err)
	}
}

// CRSP496: the real built-in agent, removed with its PC, waits instead of joining
// again or stopping; after Add this PC (and the fresh credential the controller
// writes) it joins on its next try.
func TestBuiltInAgentWaitsOutOfThePoolThenJoinsAfterAddThisPC(t *testing.T) {
	if runtime.GOOS != "linux" {
		t.Skip("this test measures the real machine; Linux only")
	}
	e := newEnv(t)
	ctx := context.Background()
	store := &memThisPC{}
	e.Svc.SetThisPC(store, "")
	dir := t.TempDir()
	credFile := filepath.Join(dir, "local-join")
	writeCred := func() {
		cred, err := e.Svc.LocalCredential(ctx)
		if err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(credFile, []byte(cred), 0o600); err != nil {
			t.Fatal(err)
		}
	}
	writeCred()
	var waits atomic.Int32
	sampler := load.NewSampler(load.OSProbe{})
	cfg := agent.Config{
		Controller: e.Addr, Pin: e.CA.Fingerprint(), LocalCredentialFile: credFile, Secrets: secretstest.New(), DataDir: dir,
		Version: "test", Sampler: sampler, Gate: agent.NewGate(sampler),
		HeartbeatEvery: 50 * time.Millisecond, LoadEvery: 50 * time.Millisecond, SampleEvery: 20 * time.Millisecond, DrainPollEvery: 20 * time.Millisecond,
		Sleep: func(ctx context.Context, _ time.Duration) error {
			waits.Add(1)
			select {
			case <-ctx.Done():
				return ctx.Err()
			case <-time.After(10 * time.Millisecond):
				return nil
			}
		},
	}
	runCtx, cancel := context.WithCancel(ctx)
	done := make(chan error, 1)
	go func() { done <- agent.Run(runCtx, cfg) }()
	t.Cleanup(func() {
		cancel()
		if err := <-done; err != nil {
			t.Log(err)
		}
	})
	inPool := func() bool { st, _ := e.Svc.ThisPC(ctx); return st.InPool }
	waitFor(t, "the built-in agent joined", inPool)
	st, _ := e.Svc.ThisPC(ctx)
	waitFor(t, "the built-in agent is online", func() bool { return e.Svc.Connected(st.MachineID) })

	ch, err := e.Svc.Remove(ctx, "owner", st.MachineID, true)
	if err != nil {
		t.Fatal(err)
	}
	waitFor(t, "the remove finished", func() bool { c, _ := e.Svc.GetChange(ctx, st.MachineID, ch.ID); return c.State == machines.ChangeDone })
	// It waits out of the pool: several refused tries, never a join, never a stop.
	before := waits.Load()
	waitFor(t, "the agent tries again and waits", func() bool { return waits.Load() >= before+3 })
	if inPool() {
		t.Fatal("the built-in agent joined again while out of the pool")
	}
	select {
	case err := <-done:
		t.Fatalf("the built-in agent stopped: %v", err)
	default:
	}

	if _, err := e.Svc.AddThisPC(ctx, "owner"); err != nil {
		t.Fatal(err)
	}
	writeCred() // the wiring's store renews the credential on Add this PC
	waitFor(t, "the built-in agent joined after Add this PC", inPool)
}
