// Port round 1 (LOOK146 plan), task P5: runs and jobs data, History search.
// P5 replaces this file.

package api

import (
	"context"
	"net/http"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api/gen"
)

// ListRunAnnotations is not built yet. P5 replaces this file.
func (s *server) ListRunAnnotations(_ context.Context, _ gen.ListRunAnnotationsRequestObject) (gen.ListRunAnnotationsResponseObject, error) {
	return gen.ListRunAnnotationsdefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
}

// ListRunArtifacts is not built yet. P5 replaces this file.
func (s *server) ListRunArtifacts(_ context.Context, _ gen.ListRunArtifactsRequestObject) (gen.ListRunArtifactsResponseObject, error) {
	return gen.ListRunArtifactsdefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
}

// DownloadRunArtifact is not built yet. P5 replaces this file.
func (s *server) DownloadRunArtifact(_ context.Context, _ gen.DownloadRunArtifactRequestObject) (gen.DownloadRunArtifactResponseObject, error) {
	return gen.DownloadRunArtifactdefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
}
