package api

import (
	"context"
	"crypto/sha256"
	"encoding/hex"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api/gen"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/needs"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/repos"
)

// toRepositoryNeeds is the wire form of a needs report (R5.118, R5.119).
func toRepositoryNeeds(rep repos.NeedsReport) gen.RepositoryNeeds {
	out := gen.RepositoryNeeds{RepositoryId: rep.Repository.ID, FullName: rep.Repository.FullName,
		Status: gen.RepositoryNeedsStatus(rep.Status), Error: optStr(rep.Error), Items: make([]gen.RepositoryNeed, 0, len(rep.Results))}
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
	sum := sha256.Sum256([]byte(r.Key))
	n := gen.RepositoryNeed{Id: hex.EncodeToString(sum[:6]), Status: gen.RepositoryNeedStatus(r.Status),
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
	return n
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
	rep, err := a.Repos.Needs(ctx, req.RepositoryId)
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
	rep, err := a.Repos.Needs(ctx, req.RepositoryId)
	if err != nil {
		return fail(err)
	}
	return gen.ScanRepositoryNeeds200JSONResponse(toRepositoryNeeds(rep)), nil
}
