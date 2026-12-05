package api

import (
	"context"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api/gen"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/needs"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/repos"
)

// toRepositoryNeeds is the wire form of a needs report (R5.118, R5.119).
func toRepositoryNeeds(rep repos.NeedsReport) gen.RepositoryNeeds {
	out := gen.RepositoryNeeds{RepositoryId: rep.Repository.ID, FullName: rep.Repository.FullName,
		Status: gen.RepositoryNeedsStatus(rep.Status), Error: optStr(rep.Error), Items: make([]gen.RepositoryNeed, 0, len(rep.Results)), ActionsUrl: optStr(rep.ActionsURL)}
	if !rep.ScannedAt.IsZero() {
		at := rep.ScannedAt
		out.ScannedAt = &at
	}
	for _, r := range rep.Results {
		out.Items = append(out.Items, toRepositoryNeed(r))
	}
	return out
}

func toRepositoryNeed(r needs.Result) gen.RepositoryNeed {
	n := gen.RepositoryNeed{Id: needs.ID(r.Key), Status: gen.RepositoryNeedStatus(r.Status),
		Action: gen.RepositoryNeedAction(r.Action), Container: r.Container, Hosted: r.Hosted,
		Labels: nonNil(r.Labels), ServedBy: nonNil(r.ServedBy), Problem: optStr(r.Problem),
		Variable: optStr(r.Variable), Unresolved: optStr(r.Unresolved), Jobs: make([]gen.RepositoryNeedJob, 0, len(r.Jobs))}
	if r.OS != "" {
		v := gen.RepositoryNeedOs(r.OS)
		n.Os = &v
	}
	if r.Arch != "" {
		v := gen.RepositoryNeedArch(r.Arch)
		n.Arch = &v
	}
	if r.Size != "" {
		v := gen.RepositoryNeedSize(r.Size)
		n.Size = &v
	}
	for _, j := range r.Jobs {
		n.Jobs = append(n.Jobs, gen.RepositoryNeedJob{Workflow: j.Workflow, Job: j.Job, Line: j.Line})
	}
	if a := r.AddRunner; a != nil {
		ar := gen.RepositoryNeedRunner{Os: gen.RepositoryNeedRunnerOs(a.OS), Count: a.Count, Labels: nonNil(a.Labels),
			MachineId: optStr(a.MachineID), MachineName: optStr(a.MachineName)}
		if a.Kind != "" {
			k := gen.RepositoryNeedRunnerKind(a.Kind)
			ar.Kind = &k
		}
		n.AddRunner = &ar
	}
	if f := r.Fix; f != nil {
		n.Fix = &gen.RepositoryNeedVariableFix{Variable: f.Variable, Value: f.Value, Runners: nonNil(f.Runners)}
	}
	if l := r.Layer; l != nil {
		n.Layer = toRepositoryNeedLayer(*l)
	}
	return n
}

// toRepositoryNeedLayer is the wire form of a layer need (CRSP522).
func toRepositoryNeedLayer(l needs.LayerNeed) *gen.RepositoryNeedLayer {
	out := &gen.RepositoryNeedLayer{Id: l.ID, Title: l.Title, Route: gen.RepositoryNeedLayerRoute(l.Route),
		State: gen.RepositoryNeedLayerState(l.State), DetectedBy: nonNil(l.DetectedBy), Reason: optStr(l.Reason),
		PlaywrightVersion: optStr(l.PlaywrightVersion)}
	if l.InstallsItself {
		yes := true
		out.InstallsItself = &yes
	}
	if l.RunnersTotal > 0 {
		done, total := l.RunnersRestarted, l.RunnersTotal
		out.RunnersRestarted, out.RunnersTotal = &done, &total
	}
	if b := l.Build; b != nil {
		out.Build = &gen.RepositoryNeedLayerBuild{Step: b.Step, StepsTotal: b.StepsTotal, StepName: optStr(b.StepName)}
		if b.TypicalSeconds > 0 {
			t := float32(b.TypicalSeconds)
			out.Build.TypicalSeconds = &t
		}
		if !b.StartedAt.IsZero() {
			at := b.StartedAt
			out.Build.StartedAt = &at
		}
	}
	return out
}

// GetRepositoryNeeds implements GET /api/v1/repositories/{repositoryId}/needs
// (github-integration R5.118, R5.119). It reads the stored scan; it never
// calls GitHub.
func (s *server) GetRepositoryNeeds(ctx context.Context, req gen.GetRepositoryNeedsRequestObject) (gen.GetRepositoryNeedsResponseObject, error) {
	fail := func(err error) (gen.GetRepositoryNeedsResponseObject, error) {
		code, body := failure(err)
		return gen.GetRepositoryNeedsdefaultJSONResponse{StatusCode: code, Body: body}, nil
	}
	a := s.ghArea()
	if _, err := a.Repos.Get(ctx, s.principal(ctx), req.RepositoryId); err != nil {
		return fail(err)
	}
	rep, err := a.Repos.NeedsAsOn(ctx, req.RepositoryId, req.Params.AsOn != nil && *req.Params.AsOn)
	if err != nil {
		return fail(err)
	}
	return gen.GetRepositoryNeeds200JSONResponse(toRepositoryNeeds(rep)), nil
}

// ScanRepositoryNeeds implements POST /api/v1/repositories/{repositoryId}/needs/scan
// (R5.118): read the workflow files again and answer the needs. A read error
// is part of the answer (error), not a failure of the call.
func (s *server) ScanRepositoryNeeds(ctx context.Context, req gen.ScanRepositoryNeedsRequestObject) (gen.ScanRepositoryNeedsResponseObject, error) {
	fail := func(err error) (gen.ScanRepositoryNeedsResponseObject, error) {
		code, body := failure(err)
		return gen.ScanRepositoryNeedsdefaultJSONResponse{StatusCode: code, Body: body}, nil
	}
	a := s.ghArea()
	if _, err := a.Repos.Get(ctx, s.principal(ctx), req.RepositoryId); err != nil {
		return fail(err)
	}
	_ = a.Repos.ScanNeeds(ctx, req.RepositoryId) // stored with the record as its error
	rep, err := a.Repos.NeedsAsOn(ctx, req.RepositoryId, req.Params.AsOn != nil && *req.Params.AsOn)
	if err != nil {
		return fail(err)
	}
	return gen.ScanRepositoryNeeds200JSONResponse(toRepositoryNeeds(rep)), nil
}

// FixRepositoryNeed implements POST /api/v1/repositories/{repositoryId}/needs/{needId}/fix
// (CRSP505): set a stale runs-on variable to the pool's labels. It starts no
// run. A missing permission is part of the answer, not a failure.
func (s *server) FixRepositoryNeed(ctx context.Context, req gen.FixRepositoryNeedRequestObject) (gen.FixRepositoryNeedResponseObject, error) {
	fail := func(err error) (gen.FixRepositoryNeedResponseObject, error) {
		code, body := failure(err)
		return gen.FixRepositoryNeeddefaultJSONResponse{StatusCode: code, Body: body}, nil
	}
	a := s.ghArea()
	p := s.principal(ctx)
	if _, err := a.Repos.Get(ctx, p, req.RepositoryId); err != nil {
		return fail(err)
	}
	out, err := a.Repos.FixNeed(ctx, p, req.RepositoryId, req.NeedId)
	if err != nil {
		return fail(err)
	}
	res := gen.RepositoryNeedFixResult{Outcome: gen.RepositoryNeedFixResultOutcome(out.Outcome), Variable: out.Variable,
		Value: out.Value, Needs: toRepositoryNeeds(out.Report)}
	if out.Permission != "" {
		perm := gen.RepositoryNeedFixResultPermission(out.Permission)
		res.Permission = &perm
	}
	return gen.FixRepositoryNeed200JSONResponse(res), nil
}

// ListStuckRuns implements GET /api/v1/repositories/{repositoryId}/stuck-runs
// (CRSP505): the runs of the repository that waited for labels no runner
// carries. It changes nothing.
func (s *server) ListStuckRuns(ctx context.Context, req gen.ListStuckRunsRequestObject) (gen.ListStuckRunsResponseObject, error) {
	fail := func(err error) (gen.ListStuckRunsResponseObject, error) {
		code, body := failure(err)
		return gen.ListStuckRunsdefaultJSONResponse{StatusCode: code, Body: body}, nil
	}
	a := s.ghArea()
	p := s.principal(ctx)
	r, err := a.Repos.Get(ctx, p, req.RepositoryId)
	if err != nil {
		return fail(err)
	}
	out, err := a.Repos.StuckRuns(ctx, p, req.RepositoryId)
	if err != nil {
		return fail(err)
	}
	res := gen.StuckRunList{Repository: r.FullName, Runs: []gen.StuckRun{}, LimitHours: int(out.Limit.Hours())}
	for _, run := range out.Runs {
		res.Runs = append(res.Runs, gen.StuckRun{RunId: run.ID, Workflow: run.Workflow, Branch: run.Branch,
			CreatedAt: run.CreatedAt, Url: run.URL, Waiting: run.Waiting})
	}
	return gen.ListStuckRuns200JSONResponse(res), nil
}

// RerunStuckRuns implements POST /api/v1/repositories/{repositoryId}/stuck-runs/rerun
// (CRSP505): run the named runs again, only those still offered.
func (s *server) RerunStuckRuns(ctx context.Context, req gen.RerunStuckRunsRequestObject) (gen.RerunStuckRunsResponseObject, error) {
	fail := func(err error) (gen.RerunStuckRunsResponseObject, error) {
		code, body := failure(err)
		return gen.RerunStuckRunsdefaultJSONResponse{StatusCode: code, Body: body}, nil
	}
	a := s.ghArea()
	p := s.principal(ctx)
	if _, err := a.Repos.Get(ctx, p, req.RepositoryId); err != nil {
		return fail(err)
	}
	out, err := a.Repos.RerunStuckRuns(ctx, p, req.RepositoryId, req.Body.RunIds)
	if err != nil {
		return fail(err)
	}
	res := gen.RerunStuckRunsResult{Runs: []gen.RerunStuckRunResult{}}
	for _, r := range out.Runs {
		res.Runs = append(res.Runs, gen.RerunStuckRunResult{RunId: r.RunID, Result: gen.RerunStuckRunResultResult(r.Result)})
	}
	if out.Permission != "" {
		perm := gen.RerunStuckRunsResultPermission(out.Permission)
		res.Permission = &perm
	}
	return gen.RerunStuckRuns200JSONResponse(res), nil
}

// AddRepositoryNeedLayer implements POST
// /api/v1/repositories/{repositoryId}/needs/{needId}/add-layer (CRSP522): add
// the pool layer an add_layer or rebuild_for_layer need asks for, and with
// always set Layers from job needs to automatic. A refused add is part of the
// answer; a need without a layer answers 409.
func (s *server) AddRepositoryNeedLayer(ctx context.Context, req gen.AddRepositoryNeedLayerRequestObject) (gen.AddRepositoryNeedLayerResponseObject, error) {
	fail := func(err error) (gen.AddRepositoryNeedLayerResponseObject, error) {
		code, body := failure(err)
		return gen.AddRepositoryNeedLayerdefaultJSONResponse{StatusCode: code, Body: body}, nil
	}
	a := s.ghArea()
	p := s.principal(ctx)
	if _, err := a.Repos.Get(ctx, p, req.RepositoryId); err != nil {
		return fail(err)
	}
	always := req.Body != nil && req.Body.Always != nil && *req.Body.Always
	out, err := a.Repos.AddNeedLayer(ctx, p, req.RepositoryId, req.NeedId, always)
	if err != nil {
		return fail(err)
	}
	return gen.AddRepositoryNeedLayer200JSONResponse(gen.RepositoryNeedLayerResult{Outcome: gen.RepositoryNeedLayerResultOutcome(out.Outcome),
		Reason: optStr(out.Reason), Mode: gen.LayerNeedsMode(out.Mode), Needs: toRepositoryNeeds(out.Report)}), nil
}
