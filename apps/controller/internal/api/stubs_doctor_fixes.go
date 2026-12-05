package api

// Stubs of the Doctor fix engine routes (Part 4 port, CRSP602). Each answers 501 until its backend task lands.

import (
	"context"
	"net/http"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api/gen"
)

// StartDoctorFix is not built yet; the backend task replaces this stub and deletes it here.
func (s *server) StartDoctorFix(_ context.Context, _ gen.StartDoctorFixRequestObject) (gen.StartDoctorFixResponseObject, error) {
	return gen.StartDoctorFixdefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
}

// GetDoctorFix is not built yet; the backend task replaces this stub and deletes it here.
func (s *server) GetDoctorFix(_ context.Context, _ gen.GetDoctorFixRequestObject) (gen.GetDoctorFixResponseObject, error) {
	return gen.GetDoctorFixdefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
}

// RemoveDoctorLeftovers is not built yet; the backend task replaces this stub and deletes it here.
func (s *server) RemoveDoctorLeftovers(_ context.Context, _ gen.RemoveDoctorLeftoversRequestObject) (gen.RemoveDoctorLeftoversResponseObject, error) {
	return gen.RemoveDoctorLeftoversdefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
}
