package scheduler

import (
	"context"
	"errors"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/scheduler/slots"
)

// Move is a job that ran on the interim machine and is placed on its planned machine (LOOK442, D808).
type Move struct {
	Job JobRef
	// To is the placement on the planned machine.
	To Placement
}

// MoveToPlanned moves the given jobs from the interim machine to the planned one, as the Turn on plan says once the
// planned machine is Ready: each job's slot on from is freed and the job is placed on to (a new slot and a
// start-runner work row). A job with no slot on from is left alone (it has ended or never ran there). It does
// nothing while to is still joining (ErrMachineJoining) and stops at the first job to has no free slot for
// (ErrNoFreeSlot): the jobs moved so far stay moved and the rest stay on from, where the caller offers them again.
func (e *Engine) MoveToPlanned(ctx context.Context, from, to string, jobs []JobRef) ([]Move, error) {
	if from == "" || to == "" {
		return nil, errNoMachine
	}
	if from == to {
		return nil, nil
	}
	if e.isJoining(to) {
		return nil, ErrMachineJoining
	}
	var moved []Move
	for _, j := range jobs {
		if err := ctx.Err(); err != nil {
			return moved, err
		}
		held, err := e.freeJobSlots(ctx, from, j)
		if err != nil {
			return moved, err
		}
		if !held {
			continue
		}
		p, err := e.Place(ctx, to, j)
		if err != nil {
			if errors.Is(err, ErrNoFreeSlot) || errors.Is(err, ErrMachineJoining) {
				// Put the job back on from so it is not lost between machines.
				if _, back := e.Place(ctx, from, j); back != nil {
					e.log.Warn("move: job not put back", "machine", from, "err", back)
				}
			}
			return moved, err
		}
		moved = append(moved, Move{Job: j, To: p})
	}
	return moved, nil
}

// freeJobSlots frees the slots the job holds on the machine and reports whether it held one.
func (e *Engine) freeJobSlots(ctx context.Context, machineID string, j JobRef) (bool, error) {
	var freed []Freed
	err := e.store.Atomically(ctx, func(tx slots.Tx) error {
		now := e.now()
		all, err := tx.Slots(machineID)
		if err != nil {
			return err
		}
		for _, s := range jobSlots(all, toJob(j)) {
			ok, err := tx.FreeSlot(s.MachineID, s.Kind, s.Number, s.Claim)
			if err != nil {
				return err
			}
			if ok {
				freed = append(freed, e.freedRow(tx, s, slots.EventFreed, "moved", now))
			}
		}
		return nil
	})
	e.notifyFreed(freed)
	return len(freed) > 0, err
}

func (e *Engine) isJoining(machineID string) bool { return e.joining != nil && e.joining(machineID) }
