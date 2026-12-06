package api

// The annotations and artifacts of a run (port P5, Q-R2): read-only routes. A missing optional permission is not an
// error for the lists (available false and the permission named); the download answers 409 needs_permission with the
// grant steps.

import (
	"context"
	"errors"
	"net/http"
	"strconv"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api/gen"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/auth"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runfiles"
)

// RunFilesService is what the three routes need: *runfiles.Service.
type RunFilesService interface {
	Annotations(ctx context.Context, runID int64) (runfiles.Annotations, error)
	Artifacts(ctx context.Context, runID int64) (runfiles.Artifacts, error)
	DownloadURL(ctx context.Context, p auth.Principal, runID, artifactID int64) (string, error)
}

func (s *server) runFilesFailure(err error, what string) (int, gen.ErrorEnvelope) {
	switch {
	case errors.Is(err, runfiles.ErrNotFound):
		return http.StatusNotFound, errBody(CodeNotFound, "no such "+what)
	case errors.Is(err, runfiles.ErrNotServed):
		return http.StatusConflict, errBody("not_served", "crsp has no GitHub installation for this repository")
	}
	if st, _, _ := errorFor(err); st != http.StatusInternalServerError {
		return failure(err)
	}
	s.opts.Logger.Error("run files", "what", what, "err", err)
	return http.StatusBadGateway, errBody("github_refused", "GitHub did not answer")
}

func parseID(v string) (int64, bool) {
	n, err := strconv.ParseInt(v, 10, 64)
	return n, err == nil && n >= 1
}

// ListRunAnnotations implements GET /api/v1/runs/{runId}/annotations.
func (s *server) ListRunAnnotations(ctx context.Context, req gen.ListRunAnnotationsRequestObject) (gen.ListRunAnnotationsResponseObject, error) {
	if s.opts.RunFiles == nil {
		return gen.ListRunAnnotationsdefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
	}
	runID, ok := parseID(req.RunId)
	if !ok {
		return gen.ListRunAnnotationsdefaultJSONResponse{StatusCode: http.StatusBadRequest, Body: errBody(CodeBadRequest, "the run id is not a number")}, nil
	}
	a, err := s.opts.RunFiles.Annotations(ctx, runID)
	if err != nil {
		code, body := s.runFilesFailure(err, "run")
		return gen.ListRunAnnotationsdefaultJSONResponse{StatusCode: code, Body: body}, nil
	}
	out := gen.RunAnnotationList{Items: make([]gen.RunAnnotation, 0, len(a.Items)), Available: a.Available, MissingPermission: ptr(a.MissingPermission)}
	for _, x := range a.Items {
		out.Items = append(out.Items, gen.RunAnnotation{Level: gen.RunAnnotationLevel(x.Level), Message: x.Message, Title: ptr(x.Title),
			Path: ptr(x.Path), StartLine: ptr(x.StartLine), JobId: ptr(x.JobID), JobName: ptr(x.JobName)})
	}
	return gen.ListRunAnnotations200JSONResponse(out), nil
}

// ListRunArtifacts implements GET /api/v1/runs/{runId}/artifacts.
func (s *server) ListRunArtifacts(ctx context.Context, req gen.ListRunArtifactsRequestObject) (gen.ListRunArtifactsResponseObject, error) {
	if s.opts.RunFiles == nil {
		return gen.ListRunArtifactsdefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
	}
	runID, ok := parseID(req.RunId)
	if !ok {
		return gen.ListRunArtifactsdefaultJSONResponse{StatusCode: http.StatusBadRequest, Body: errBody(CodeBadRequest, "the run id is not a number")}, nil
	}
	a, err := s.opts.RunFiles.Artifacts(ctx, runID)
	if err != nil {
		code, body := s.runFilesFailure(err, "run")
		return gen.ListRunArtifactsdefaultJSONResponse{StatusCode: code, Body: body}, nil
	}
	out := gen.RunArtifactList{Items: make([]gen.RunArtifact, 0, len(a.Items)), Available: a.Available, MissingPermission: ptr(a.MissingPermission)}
	for _, x := range a.Items {
		it := gen.RunArtifact{Id: strconv.FormatInt(x.ID, 10), Name: x.Name, SizeBytes: x.SizeBytes, Expired: x.Expired, ExpiresAt: tptr(x.ExpiresAt)}
		if !x.Expired {
			it.DownloadUrl = ptr("/api/v1/runs/" + strconv.FormatInt(runID, 10) + "/artifacts/" + it.Id + "/download")
		}
		out.Items = append(out.Items, it)
	}
	return gen.ListRunArtifacts200JSONResponse(out), nil
}

// DownloadRunArtifact implements GET /api/v1/runs/{runId}/artifacts/{artifactId}/download: 302 to GitHub's address.
func (s *server) DownloadRunArtifact(ctx context.Context, req gen.DownloadRunArtifactRequestObject) (gen.DownloadRunArtifactResponseObject, error) {
	if s.opts.RunFiles == nil {
		return gen.DownloadRunArtifactdefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
	}
	runID, ok := parseID(req.RunId)
	artifactID, ok2 := parseID(req.ArtifactId)
	if !ok || !ok2 {
		return gen.DownloadRunArtifactdefaultJSONResponse{StatusCode: http.StatusBadRequest, Body: errBody(CodeBadRequest, "the run id and the artifact id are numbers")}, nil
	}
	u, err := s.opts.RunFiles.DownloadURL(ctx, s.principal(ctx), runID, artifactID)
	var need *runfiles.NeedsPermissionError
	switch {
	case errors.As(err, &need):
		return gen.DownloadRunArtifact409JSONResponse(gen.OptionalPermissionGrantError{
			Error: gen.ErrorBody{Code: needsPermissionCode, Message: "Allow crsp to read the files of runs: the GitHub App needs the Actions permission."},
			Grant: gen.OptionalPermissionGrant{Permission: gen.OptionalPermissionGrantPermission(need.Permission), Grant: grantBody(need.Grant)},
		}), nil
	case err != nil:
		code, body := s.runFilesFailure(err, "artifact")
		return gen.DownloadRunArtifactdefaultJSONResponse{StatusCode: code, Body: body}, nil
	}
	return gen.DownloadRunArtifact302Response{Headers: gen.DownloadRunArtifact302ResponseHeaders{Location: &u}}, nil
}
