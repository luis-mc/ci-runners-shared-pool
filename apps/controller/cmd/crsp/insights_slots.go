package main

import (
	"context"
	"strings"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/insights"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runners"
)

// runnerSlots tells how many runners of the pool can take a label set (OPS143 D9): a runner counts when it is
// not a hidden registration, not failed, and carries every label of the set. The demand route reads it.
type runnerSlots struct {
	load func(context.Context) ([]runners.Record, error)
}

// SlotsFor implements capacity.SlotSource.
func (r runnerSlots) SlotsFor(ctx context.Context, labels []string, _ insights.Window) (int, error) {
	recs, err := r.load(ctx)
	if err != nil {
		return 0, err
	}
	n := 0
	for _, rec := range recs {
		if rec.PoolRunnerID != "" || rec.State == runners.Failed || !carries(rec.Labels, labels) {
			continue
		}
		n++
	}
	return n, nil
}

func carries(have, want []string) bool {
	set := map[string]bool{}
	for _, h := range have {
		set[strings.ToLower(h)] = true
	}
	for _, w := range want {
		if !set[strings.ToLower(w)] {
			return false
		}
	}
	return true
}
