package main

import (
	"context"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/analytics"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/history"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/machines"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/store"
)

// poolMachines lists the machines of the pool for the Analytics page.
type poolMachines struct{ svc *machines.Service }

func (p poolMachines) PoolMachines(ctx context.Context) ([]analytics.Machine, error) {
	vs, err := p.svc.List(ctx)
	if err != nil {
		return nil, err
	}
	out := make([]analytics.Machine, 0, len(vs))
	for _, v := range vs {
		if !v.Machine.RemovedAt.IsZero() {
			continue
		}
		out = append(out, analytics.Machine{ID: v.Machine.ID, Name: v.Machine.Name, OS: v.Machine.OS, Arch: v.Machine.Arch, Online: v.Machine.Online})
	}
	return out, nil
}

// newAnalyticsService is the Analytics service over the store: the findings, the job history, the machines and
// the savings rates (CRSP752).
func newAnalyticsService(db *store.Store, m *machines.Service, rates *history.Rates, now func() time.Time) *analytics.Service {
	return analytics.New(analytics.Options{
		Findings: db.InsightFindings(), State: db.AnalyticsState(), Jobs: db.InsightJobSource(), Machines: poolMachines{svc: m}, Now: now,
		PerMinute: func(ctx context.Context, os string) (float64, bool) {
			t, err := rates.Get(ctx)
			if err != nil {
				return 0, false
			}
			return t.PerMinute(os, "")
		},
	})
}
