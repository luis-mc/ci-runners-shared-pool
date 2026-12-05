package api

import (
	"context"
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"
	"strconv"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api/gen"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/auth"
)

// Console session lifetime (D163, web-console R6.1, github-integration R5.13).

// writeSignedOut answers a request whose session ended by time: 401
// unauthenticated with one detail naming why, so the sign-in page can say it.
// It reports false for any other error.
func writeSignedOut(w http.ResponseWriter, err error) bool {
	e, ok := auth.SessionEnded(err)
	if !ok {
		return false
	}
	d := ErrorDetail{Kind: e.Reason, Text: "Your sign-in reached its maximum age."}
	if e.Reason == auth.EndedIdle {
		d.ID = strconv.Itoa(int(e.Idle / time.Minute))
		d.Text = "You were signed out after a time without use."
	}
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusUnauthorized)
	body := ErrorEnvelope{Error: ErrorBody{Code: CodeUnauthenticated, Message: "sign in again", Details: []ErrorDetail{d}}}
	if err := json.NewEncoder(w).Encode(body); err != nil {
		slog.Default().Warn("write error envelope", "err", err)
	}
	return true
}

// stayHours is the one choice in force (LOOK136, D200): the idle time and the maximum age are equal and one of the
// offered hours; nil when the two were set apart.
func stayHours(l auth.SessionLifetime) *int {
	if l.Idle != l.MaxAge {
		return nil
	}
	for _, h := range []int{4, 12, 24, 168} {
		if l.Idle == time.Duration(h)*time.Hour {
			return &h
		}
	}
	return nil
}

func signInSettings(l auth.SessionLifetime) gen.SignInSettings {
	m := func(d time.Duration) int { return int(d / time.Minute) }
	return gen.SignInSettings{
		StayHours:   stayHours(l),
		IdleMinutes: m(l.Idle), MaxAgeMinutes: m(l.MaxAge),
		IdleMinMinutes: m(auth.MinSessionIdle), IdleMaxMinutes: m(auth.MaxSessionIdle),
		MaxAgeMinMinutes: m(auth.MinSessionMaxAge), MaxAgeMaxMinutes: m(auth.MaxSessionMaxAge),
		DefaultIdleMinutes: m(auth.DefaultSessionIdle), DefaultMaxAgeMinutes: m(auth.DefaultSessionMaxAge),
	}
}

// GetSignInSettings implements GET /api/v1/settings/sign-in.
func (s *server) GetSignInSettings(ctx context.Context, _ gen.GetSignInSettingsRequestObject) (gen.GetSignInSettingsResponseObject, error) {
	return gen.GetSignInSettings200JSONResponse(signInSettings(s.ghArea().Auth.SessionLifetime(ctx))), nil
}

// PutSignInSettings implements PUT /api/v1/settings/sign-in.
func (s *server) PutSignInSettings(ctx context.Context, req gen.PutSignInSettingsRequestObject) (gen.PutSignInSettingsResponseObject, error) {
	fail := func(status int, body gen.ErrorEnvelope) (gen.PutSignInSettingsResponseObject, error) {
		return gen.PutSignInSettingsdefaultJSONResponse{StatusCode: status, Body: body}, nil
	}
	if req.Body == nil {
		return fail(http.StatusBadRequest, gen.ErrorEnvelope{Error: gen.ErrorBody{Code: CodeBadRequest, Message: "the request is not valid"}})
	}
	var l auth.SessionLifetime
	switch {
	case req.Body.StayHours != nil:
		if !req.Body.StayHours.Valid() {
			return fail(http.StatusBadRequest, gen.ErrorEnvelope{Error: gen.ErrorBody{Code: CodeBadRequest, Message: "choose 4, 12, 24 or 168 hours"}})
		}
		// The one choice: the idle time and the maximum age both become it.
		d := time.Duration(*req.Body.StayHours) * time.Hour
		l = auth.SessionLifetime{Idle: d, MaxAge: d}
	case req.Body.IdleMinutes != nil && req.Body.MaxAgeMinutes != nil:
		l = auth.SessionLifetime{Idle: time.Duration(*req.Body.IdleMinutes) * time.Minute, MaxAge: time.Duration(*req.Body.MaxAgeMinutes) * time.Minute}
	default:
		return fail(http.StatusBadRequest, gen.ErrorEnvelope{Error: gen.ErrorBody{Code: CodeBadRequest, Message: "choose how long to stay signed in"}})
	}
	if problems := l.Check(); len(problems) > 0 {
		details := make([]gen.ErrorDetail, 0, len(problems))
		for _, p := range problems {
			details = append(details, gen.ErrorDetail{Kind: "field", Text: p})
		}
		return fail(http.StatusBadRequest, gen.ErrorEnvelope{Error: gen.ErrorBody{Code: CodeBadRequest, Message: problems[0], Details: &details}})
	}
	a := s.ghArea().Auth
	if err := a.SetSessionLifetime(ctx, s.principal(ctx), l); err != nil {
		code, body := failure(err)
		return fail(code, body)
	}
	return gen.PutSignInSettings200JSONResponse(signInSettings(a.SessionLifetime(ctx))), nil
}

// SignOutOthers implements POST /api/v1/auth/sign-out-others.
func (s *server) SignOutOthers(ctx context.Context, _ gen.SignOutOthersRequestObject) (gen.SignOutOthersResponseObject, error) {
	n, err := s.ghArea().Auth.SignOutOthers(ctx, s.principal(ctx))
	if err != nil {
		var inv *auth.InvalidError
		if errors.As(err, &inv) {
			return gen.SignOutOthersdefaultJSONResponse{StatusCode: http.StatusBadRequest,
				Body: gen.ErrorEnvelope{Error: gen.ErrorBody{Code: CodeBadRequest, Message: inv.Msg}}}, nil
		}
		code, body := failure(err)
		return gen.SignOutOthersdefaultJSONResponse{StatusCode: code, Body: body}, nil
	}
	return gen.SignOutOthers200JSONResponse{Ended: n}, nil
}
