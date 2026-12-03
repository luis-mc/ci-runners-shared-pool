package api

import (
	"context"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api/gen"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/needs"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/scheduler"
)

// Queued jobs that wait for a pool layer (CRSP522). A queued job whose
// repository's stored needs have a layer need that is not on, for that job
// (same workflow and job), waits with missing_layer: "Waits for: {layer}
// layer", and wait_layer names the layer and the Needs row whose button adds
// it. It reads the stored scan only: it never calls GitHub.

// layerWaits finds the layer each queued job waits for, by job id.
func (s *server) layerWaits(ctx context.Context, jobs []gen.Job) map[int64]gen.WaitLayer {
	a := s.ghArea()
	if a == nil || a.Repos == nil {
		return nil
	}
	byRepo := map[int64][]int{}
	for i, j := range jobs {
		if j.State != gen.JobStateQueued || j.RepositoryId == nil || (j.WaitReason != nil && *j.WaitReason == gen.WaitReasonReserved) {
			continue
		}
		byRepo[*j.RepositoryId] = append(byRepo[*j.RepositoryId], i)
	}
	out := map[int64]gen.WaitLayer{}
	for repoID, idx := range byRepo {
		ws, err := a.Repos.OpenLayerNeeds(ctx, repoID)
		if err != nil || len(ws) == 0 {
			continue
		}
		for _, i := range idx {
			j := jobs[i]
			wf := ""
			if j.Workflow != nil {
				wf = *j.Workflow
			}
			for _, w := range ws {
				if needs.JobNeedsLayer(w.Need, wf, j.JobName) {
					out[j.Id] = gen.WaitLayer{Layer: w.Layer, Title: w.Title, RepositoryId: repoID, NeedId: w.NeedID,
						Route: gen.WaitLayerRoute(w.Route), State: gen.WaitLayerState(w.State)}
					break
				}
			}
		}
	}
	return out
}

// markLayerWait puts missing_layer on one queued job.
func markLayerWait(j *gen.Job, w gen.WaitLayer) {
	r := gen.WaitReasonMissingLayer
	wl := w
	j.WaitReason, j.WaitText, j.WaitLayer = &r, ptr("Waits for: "+needs.LayerWord(w.Layer)+" layer"), &wl
}

// markMissingLayer marks the queued jobs of a list that wait for a layer and
// answers the waits by job id.
func (s *server) markMissingLayer(ctx context.Context, jobs []gen.Job) map[int64]gen.WaitLayer {
	waits := s.layerWaits(ctx, jobs)
	for i := range jobs {
		if w, ok := waits[jobs[i].Id]; ok {
			markLayerWait(&jobs[i], w)
		}
	}
	return waits
}

// markMissingLayerOverview marks the queue of the overview and its waiting list.
func (s *server) markMissingLayerOverview(ctx context.Context, o *gen.Overview) {
	if o.Queued == nil || len(*o.Queued) == 0 {
		return
	}
	waits := s.markMissingLayer(ctx, *o.Queued)
	if len(waits) == 0 || o.Waiting == nil {
		return
	}
	for i, w := range *o.Waiting {
		if l, ok := waits[w.JobId]; ok {
			(*o.Waiting)[i].Reason = gen.WaitReasonMissingLayer
			(*o.Waiting)[i].Words = scheduler.WaitWords(scheduler.WaitMissingLayer, needs.LayerWord(l.Layer))
		}
	}
}
