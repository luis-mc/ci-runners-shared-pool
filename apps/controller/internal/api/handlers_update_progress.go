package api

import (
	"context"
	"errors"
	"net/http"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api/gen"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/audit"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/update"
)

// updateCanceller is the cancel of the update engine; *update.Manager has it.
type updateCanceller interface {
	Cancel(ctx context.Context, actor string) (update.Status, error)
}

// lifecycleAborter puts the lifecycle back to review after a cancel; *update.Service has it.
type lifecycleAborter interface {
	Abort(ctx context.Context) update.LifecycleStatus
}

// progressOf is the update that runs now, as the engine sees it (CRSP409), or nil when none runs.
func progressOf(st update.Status) *gen.UpdateProgress {
	var stage gen.UpdateProgressStage
	switch st.State {
	case update.StateWaitingForJobs:
		stage = gen.UpdateProgressStageWaitingForJobs
	case update.StateDownloading:
		stage = gen.UpdateProgressStageDownloading
	case update.StateInstalling:
		stage = gen.UpdateProgressStageInstalling
	case update.StateRestarting:
		stage = gen.UpdateProgressStageRestarting
	default:
		return nil
	}
	p := &gen.UpdateProgress{Stage: stage, From: st.Current, To: st.Latest, Since: st.ServerTime}
	if a := st.Attempt; a != nil {
		p.Since = a.StartedAt
	}
	if sg := st.Stage; sg != nil {
		if sg.Version != "" {
			p.To = sg.Version
		}
		if !sg.At.IsZero() && sg.Name == string(stage) {
			p.Since = sg.At
		}
		if stage == gen.UpdateProgressStageDownloading && sg.Name == update.StageDownloading && sg.Percent >= 0 {
			pc := sg.Percent
			p.Percent = &pc
		}
	}
	if stage == gen.UpdateProgressStageWaitingForJobs {
		p.Jobs = len(st.RunningJobs)
		if !st.NoAnswerSince.IsZero() {
			t := st.NoAnswerSince
			p.NoAnswerSince = &t
		}
	}
	// The engine cancels while it waits or downloads (D15); a restart has no download.
	p.Cancellable = stage == gen.UpdateProgressStageWaitingForJobs || stage == gen.UpdateProgressStageDownloading
	return p
}

// withProgress adds the engine's progress to a lifecycle answer. While an update runs, the state is the
// engine's: the lifecycle core says installing as soon as it hands the install over, but the engine drains
// first (CRSP409).
func (s *server) withProgress(ctx context.Context, out *gen.LifecycleStatus) {
	if s.opts.Update == nil {
		return
	}
	st := s.opts.Update.Status(ctx)
	if st.Attempt != nil && st.Attempt.Kind != update.KindUpdate {
		return // a restart of the service is not an update
	}
	p := progressOf(st)
	if p == nil {
		return
	}
	out.Progress = p
	switch p.Stage {
	case gen.UpdateProgressStageWaitingForJobs:
		out.State, out.WaitingForJobs = gen.LifecycleStatusStateWaiting, true
	case gen.UpdateProgressStageDownloading:
		out.State = gen.LifecycleStatusStateDownloading
	case gen.UpdateProgressStageInstalling, gen.UpdateProgressStageRestarting:
		out.State = gen.LifecycleStatusStateInstalling
	}
}

// CancelUpdate implements POST /api/v1/update/cancel (CRSP409).
func (s *server) CancelUpdate(ctx context.Context, _ gen.CancelUpdateRequestObject) (gen.CancelUpdateResponseObject, error) {
	c, ok := s.opts.Update.(updateCanceller)
	if s.opts.Update == nil || !ok {
		f := unavailable()
		return gen.CancelUpdatedefaultJSONResponse{StatusCode: f.status, Body: f.body}, nil
	}
	st, err := c.Cancel(ctx, audit.ActorFrom(ctx).Login)
	if errors.Is(err, update.ErrNotCancellable) {
		f := envelope(http.StatusConflict, CodeConflict, "The update is installing now and cannot be cancelled. It finishes by itself.")
		return gen.CancelUpdatedefaultJSONResponse{StatusCode: f.status, Body: f.body}, nil
	}
	if err != nil {
		f := envelope(http.StatusConflict, CodeConflict, err.Error())
		return gen.CancelUpdatedefaultJSONResponse{StatusCode: f.status, Body: f.body}, nil
	}
	if a, ok := s.opts.Lifecycle.(lifecycleAborter); ok && s.opts.Lifecycle != nil {
		a.Abort(ctx)
	}
	return gen.CancelUpdate200JSONResponse(toGenUpdate(st)), nil
}
