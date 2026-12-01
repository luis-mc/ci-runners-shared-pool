package machines

import (
	"context"
	"fmt"
	"strings"
	"sync"
)

// LocalOutOfPoolMarker is the join refusal the built-in agent of the controller's
// own PC gets while the owner has taken that PC out of the pool (CRSP496). The
// agent waits and tries again; Add this PC lets it join.
const LocalOutOfPoolMarker = "this PC was taken out of the pool; add it again in Setup > Machines"

// ThisPCStore keeps, across restarts, whether the owner took the controller's
// own PC out of the pool (CRSP496).
type ThisPCStore interface {
	OutOfPool() bool
	SetOutOfPool(out bool) error
}

// thisPCStays is what a remove of the controller's own PC never touches (CRSP496).
var thisPCStays = []string{
	"stays: the controller keeps running, with its database, its GitHub App and this console",
	"stays: crsp is not uninstalled and no data folder is deleted",
}

type thisPCBox struct {
	mu    sync.Mutex
	store ThisPCStore
	host  string
}

// SetThisPC wires the store of the controller's own PC and its host name, so a
// separately installed agent on the same PC is known (CRSP496).
func (s *Service) SetThisPC(store ThisPCStore, host string) {
	s.thisPC.mu.Lock()
	defer s.thisPC.mu.Unlock()
	s.thisPC.store, s.thisPC.host = store, strings.TrimSpace(host)
}

func (s *Service) thisPCOut() bool {
	s.thisPC.mu.Lock()
	defer s.thisPC.mu.Unlock()
	return s.thisPC.store != nil && s.thisPC.store.OutOfPool()
}

func (s *Service) markThisPCOut(ctx context.Context, actor string) {
	s.thisPC.mu.Lock()
	st := s.thisPC.store
	s.thisPC.mu.Unlock()
	if st == nil {
		return
	}
	if err := st.SetOutOfPool(true); err != nil {
		_ = s.o.Repo.Audit(ctx, actor, "machine.this_pc.out_failed", "", err.Error())
		return
	}
	_ = s.o.Repo.Audit(ctx, actor, "machine.this_pc.out", "", "")
}

// ThisPC is the state of the controller's own PC in the pool (CRSP496).
type ThisPC struct {
	// InPool is true while the controller's own PC is a machine of the pool.
	InPool bool
	// MachineID is its machine when InPool.
	MachineID string
	// CanAdd is true when Add this PC can put it in the pool.
	CanAdd bool
	// Adding is true after Add this PC, until the built-in agent has joined.
	Adding bool
	// Reason says why CanAdd is false.
	Reason string
}

// ThisPC answers whether the controller's own PC is in the pool and whether Add
// this PC can put it there (CRSP496).
func (s *Service) ThisPC(ctx context.Context) (ThisPC, error) {
	ms, err := s.o.Repo.ListMachines(ctx)
	if err != nil {
		return ThisPC{}, err
	}
	for _, m := range ms {
		if m.IsController && m.RemovedAt.IsZero() {
			return ThisPC{InPool: true, MachineID: m.ID}, nil
		}
	}
	s.thisPC.mu.Lock()
	st, host := s.thisPC.store, s.thisPC.host
	s.thisPC.mu.Unlock()
	if st == nil {
		return ThisPC{Reason: "adding this PC is not available on this controller"}, nil
	}
	if name, dup, err := s.separateAgentOnHost(ctx, host); err != nil {
		return ThisPC{}, err
	} else if dup {
		return ThisPC{Reason: "this PC is already in the pool as " + name}, nil
	}
	if !st.OutOfPool() {
		return ThisPC{Adding: true, Reason: "this PC is joining the pool"}, nil
	}
	return ThisPC{CanAdd: true}, nil
}

// AddThisPC puts the controller's own PC back in the pool: its built-in agent
// joins on its next try, within a minute, with no code and no installer (CRSP496).
func (s *Service) AddThisPC(ctx context.Context, actor string) (ThisPC, error) {
	st, err := s.ThisPC(ctx)
	if err != nil {
		return ThisPC{}, err
	}
	if !st.CanAdd {
		return st, fmt.Errorf("%w: %s", ErrConflict, st.Reason)
	}
	s.thisPC.mu.Lock()
	store := s.thisPC.store
	s.thisPC.mu.Unlock()
	if err := store.SetOutOfPool(false); err != nil {
		return ThisPC{}, err
	}
	_ = s.o.Repo.Audit(ctx, actor, "machine.this_pc.add", "", "")
	return ThisPC{Adding: true, Reason: "this PC is joining the pool"}, nil
}
