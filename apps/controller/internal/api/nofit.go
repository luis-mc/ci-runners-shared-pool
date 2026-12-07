package api

import (
	"context"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api/gen"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/overview"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runners"
)

// Queued jobs no runner can take (CRSP391, scheduling R5.48). The rule lives in overview.MarkNoRunner, which the
// live stream snapshot uses too (CRSP704); this reads the runner list and applies it.

// markNoRunner puts no_runner_with_labels on every queued job that no runner can take. A runner list that cannot
// be read leaves the jobs as they are.
func (s *server) markNoRunner(ctx context.Context, o *gen.Overview) {
	if s.opts.Runners == nil || o.Queued == nil || len(*o.Queued) == 0 {
		return
	}
	views, err := s.opts.Runners.ListView(ctx, runners.Filter{})
	if err != nil {
		s.opts.Logger.Warn("queue: runner labels not read", "err", err)
		return
	}
	rs := make([]runners.Record, 0, len(views))
	for _, v := range views {
		rs = append(rs, v.Record)
	}
	overview.MarkNoRunner(o, rs)
}
