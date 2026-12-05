package fixes

import (
	"context"
	"fmt"
	"sort"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/audit"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/leftovers"
)

// LeftoverItem names one leftover of one machine.
type LeftoverItem struct {
	MachineID string
	Kind      string
	Name      string
}

// RemoveLeftovers is the pool-wide removal (POST /doctor/leftovers/remove): the
// items of any machine, each removed through its agent under the rules of the
// per-machine removal (only items of the latest scan that no runner owns, which
// the backend checks again), one audit row for the whole call, and a fix whose
// progress counts done and total items. It needs confirm: it removes files.
func (e *Engine) RemoveLeftovers(ctx context.Context, actor audit.Actor, items []LeftoverItem, confirm bool) (Fix, error) {
	if len(items) == 0 {
		return Fix{}, fmt.Errorf("%w: no items", ErrInvalid)
	}
	for _, it := range items {
		if it.MachineID == "" || it.Name == "" {
			return Fix{}, fmt.Errorf("%w: an item needs a machine and a name", ErrInvalid)
		}
		switch leftovers.Kind(it.Kind) {
		case leftovers.KindService, leftovers.KindFolder, leftovers.KindAccount, leftovers.KindDownload:
		default:
			return Fix{}, fmt.Errorf("%w: unknown kind", ErrInvalid)
		}
	}
	if !confirm {
		names := map[string]bool{}
		for _, it := range items {
			names[it.MachineID] = true
		}
		return Fix{}, &NeedsConfirmationError{
			Message: fmt.Sprintf("This removes %d leftovers on %d machines.", len(items), len(names)),
			Names:   sortedKeys(names),
		}
	}
	perActor, _ := e.limits()
	if e.limited("pool-leftovers:"+actor.Login, perActor/3+1) {
		return Fix{}, ErrRateLimited
	}
	fx := &Fix{ID: newID(), State: Queued, Total: len(items), Message: "Removing leftovers", Started: e.now()}
	e.mu.Lock()
	if e.fixes == nil {
		e.fixes = map[string]*Fix{}
	}
	e.prune()
	e.fixes[fx.ID] = fx
	snap := *fx
	e.mu.Unlock()

	e.wg.Add(1)
	go func() {
		defer e.wg.Done()
		e.runLeftovers(context.WithoutCancel(ctx), actor, fx, items)
	}()
	return snap, nil
}

func (e *Engine) runLeftovers(ctx context.Context, actor audit.Actor, fx *Fix, items []LeftoverItem) {
	to := e.Timeout
	if to <= 0 {
		to = 3 * time.Minute
	}
	ctx, cancel := context.WithTimeout(ctx, to)
	defer cancel()
	e.update(fx, func(x *Fix) { x.State = Running })

	byMachine := map[string][]leftovers.Ref{}
	var order []string
	for _, it := range items {
		if _, ok := byMachine[it.MachineID]; !ok {
			order = append(order, it.MachineID)
		}
		byMachine[it.MachineID] = append(byMachine[it.MachineID], leftovers.Ref{Kind: leftovers.Kind(it.Kind), Name: it.Name})
	}
	sort.Strings(order)
	var removed, refused int
	var firstWhy string
	for _, id := range order {
		refs := byMachine[id]
		e.update(fx, func(x *Fix) { x.Message = fmt.Sprintf("Removing leftovers on %s", id) })
		res, err := e.Backend.RemoveLeftovers(ctx, actor.Login, id, refs)
		if err != nil {
			refused += len(refs)
			if firstWhy == "" {
				firstWhy = id + ": " + err.Error()
			}
		}
		for _, r := range res {
			switch r.Outcome {
			case leftovers.Removed, leftovers.AlreadyGone:
				removed++
			default:
				refused++
				if firstWhy == "" {
					firstWhy = r.Name + ": " + r.Error
				}
			}
		}
		e.update(fx, func(x *Fix) { x.Done += len(refs) })
	}
	state, msg := Done, fmt.Sprintf("Removed %d of %d leftovers.", removed, len(items))
	result := audit.ResultDone
	if refused > 0 {
		state, result = Failed, audit.ResultRefused
		msg = fmt.Sprintf("Removed %d of %d leftovers. %d were not removed (%s).", removed, len(items), refused, firstWhy)
	}
	if e.Audit != nil {
		details := map[string]any{"note": msg, "items": len(items), "removed": removed, "machines": len(order)}
		target := audit.Target{Type: "pool", ID: "leftovers"}
		if result == audit.ResultRefused {
			_ = e.Audit.RecordRefused(ctx, actor, ActionAuditPool, target, details)
		} else {
			_ = e.Audit.Record(ctx, actor, ActionAuditPool, target, details)
		}
	}
	e.update(fx, func(x *Fix) {
		x.State, x.Message, x.Finished = state, msg, e.now()
		if state == Done {
			x.Done = x.Total
		}
	})
}

func sortedKeys(m map[string]bool) []string {
	out := make([]string, 0, len(m))
	for k := range m {
		out = append(out, k)
	}
	sort.Strings(out)
	return out
}
