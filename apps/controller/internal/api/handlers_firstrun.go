package api

import (
	"context"
	"errors"
	"net"
	"net/http"
	"strings"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api/gen"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/audit"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/auth"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backup"
)

// First-run recovery on the controller's own PC (CRSP496). While the
// controller has no GitHub App and no owner, a browser on this PC opens the
// first-run wizard without a setup link, and may restore a backup. Every
// other request still needs the one-time setup link; once an App or an owner
// exists none of this applies.

// needsSetupLink is the answer to a request that may not open first run here.
const needsSetupLink = "open the setup page through a setup link: choose Open in the tray menu of the controller's machine"

// forwardingHeaders mark a request that passed through a proxy. Such a
// request is never local, whatever its socket peer is.
var forwardingHeaders = []string{
	"Forwarded", "X-Forwarded-For", "X-Forwarded-Host", "X-Forwarded-Proto", "X-Forwarded-Port",
	"X-Forwarded-Server", "X-Real-Ip", "X-Client-Ip", "True-Client-Ip", "Cf-Connecting-Ip",
	"X-Original-Forwarded-For", "X-Cluster-Client-Ip", "Via",
}

// directLocal reports whether r came straight from this PC: the socket peer
// (r.RemoteAddr, never a header) is 127.0.0.1 or ::1, the address the browser
// used is a loopback one, and no forwarding header is there.
func directLocal(r *http.Request) bool {
	if r == nil {
		return false
	}
	host, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		return false
	}
	ip := net.ParseIP(host)
	if ip == nil || (!ip.Equal(net.IPv4(127, 0, 0, 1)) && !ip.Equal(net.IPv6loopback)) {
		return false
	}
	for _, h := range forwardingHeaders {
		if _, ok := r.Header[h]; ok {
			return false
		}
	}
	for k := range r.Header {
		if strings.HasPrefix(k, "X-Forwarded-") {
			return false
		}
	}
	h := r.Host
	if hh, _, err := net.SplitHostPort(h); err == nil {
		h = hh
	}
	return auth.IsLoopbackHost(r.Host) || strings.EqualFold(h, "localhost")
}

// localFirstRun reports whether r may use the first-run recovery path: no
// App, no owner, a direct request from this PC.
func localFirstRun(st auth.SetupState, r *http.Request) bool {
	return !st.HasApp && !st.HasOwner && directLocal(r)
}

func refusedLocal() (int, gen.ErrorEnvelope) {
	return http.StatusForbidden, gen.ErrorEnvelope{Error: gen.ErrorBody{Code: CodeForbidden, Message: needsSetupLink}}
}

// OpenLocalSetup implements POST /api/v1/setup/local (CRSP496).
func (s *server) OpenLocalSetup(ctx context.Context, _ gen.OpenLocalSetupRequestObject) (gen.OpenLocalSetupResponseObject, error) {
	a := s.ghArea()
	r := requestFrom(ctx)
	st, err := a.Auth.State(ctx)
	if err != nil {
		code, body := failure(err)
		return gen.OpenLocalSetupdefaultJSONResponse{StatusCode: code, Body: body}, nil
	}
	if !localFirstRun(st, r) || !originAllowed(r, true) {
		code, body := refusedLocal()
		return gen.OpenLocalSetupdefaultJSONResponse{StatusCode: code, Body: body}, nil
	}
	cookie, err := a.Auth.NewLocalSetupCookie(ctx)
	if err != nil {
		code, body := failure(err)
		return gen.OpenLocalSetupdefaultJSONResponse{StatusCode: code, Body: body}, nil
	}
	c := &http.Cookie{Name: auth.SetupCookieName, Value: cookie, Path: "/", HttpOnly: true, SameSite: http.SameSiteLaxMode,
		Secure: auth.CookieSecure(r), MaxAge: int(auth.SetupCookieTTL / time.Second)}
	state := a.setupState(ctx, r, st, s.machineJoined(ctx, a))
	state.SetupLinkRedeemed = true
	sc := c.String()
	return gen.OpenLocalSetup200JSONResponse{Body: state, Headers: gen.OpenLocalSetup200ResponseHeaders{SetCookie: &sc}}, nil
}

// localRestoreAllowed is the gate of the first-run backup operations: the
// local first-run conditions and a valid setup cookie.
func (s *server) localRestoreAllowed(ctx context.Context) (bool, error) {
	a := s.ghArea()
	r := requestFrom(ctx)
	st, err := a.Auth.State(ctx)
	if err != nil {
		return false, err
	}
	return localFirstRun(st, r) && a.Auth.CheckSetupCookie(ctx, cookieValue(r, auth.SetupCookieName)), nil
}

// ListLocalSetupBackups implements GET /api/v1/setup/local/backups (CRSP496).
func (s *server) ListLocalSetupBackups(ctx context.Context, _ gen.ListLocalSetupBackupsRequestObject) (gen.ListLocalSetupBackupsResponseObject, error) {
	ok, err := s.localRestoreAllowed(ctx)
	if err != nil {
		code, body := failure(err)
		return gen.ListLocalSetupBackupsdefaultJSONResponse{StatusCode: code, Body: body}, nil
	}
	if !ok {
		code, body := refusedLocal()
		return gen.ListLocalSetupBackupsdefaultJSONResponse{StatusCode: code, Body: body}, nil
	}
	if s.opts.Backup == nil {
		f := unavailable()
		return gen.ListLocalSetupBackupsdefaultJSONResponse{StatusCode: f.status, Body: f.body}, nil
	}
	list, _, err := s.opts.Backup.List(ctx)
	if err != nil {
		f := s.opsError(err)
		return gen.ListLocalSetupBackupsdefaultJSONResponse{StatusCode: f.status, Body: f.body}, nil
	}
	out := gen.BackupList{Items: []gen.Backup{}}
	for _, b := range list {
		if b.State == backup.StateGood {
			out.Items = append(out.Items, toGenBackup(b))
		}
	}
	return gen.ListLocalSetupBackups200JSONResponse(out), nil
}

// RestoreLocalSetupBackup implements POST
// /api/v1/setup/local/backups/{backupId}/restore (CRSP496): the same restore
// as RestoreBackup, for a controller in first run on its own PC.
func (s *server) RestoreLocalSetupBackup(ctx context.Context, req gen.RestoreLocalSetupBackupRequestObject) (gen.RestoreLocalSetupBackupResponseObject, error) {
	fail := func(f opsFailure) (gen.RestoreLocalSetupBackupResponseObject, error) {
		return gen.RestoreLocalSetupBackupdefaultJSONResponse{StatusCode: f.status, Body: f.body}, nil
	}
	ok, err := s.localRestoreAllowed(ctx)
	if err != nil {
		code, body := failure(err)
		return gen.RestoreLocalSetupBackupdefaultJSONResponse{StatusCode: code, Body: body}, nil
	}
	if !ok || !originAllowed(requestFrom(ctx), true) {
		code, body := refusedLocal()
		return gen.RestoreLocalSetupBackupdefaultJSONResponse{StatusCode: code, Body: body}, nil
	}
	if s.opts.Backup == nil {
		return fail(unavailable())
	}
	if req.BackupId == "" || strings.ContainsAny(req.BackupId, `/\`) || strings.Contains(req.BackupId, "..") {
		return fail(envelope(http.StatusNotFound, CodeNotFound, "no such backup"))
	}
	actor := audit.Actor{Login: "setup", Source: audit.SourceWeb}
	confirm := req.Params.Confirm != nil && *req.Params.Confirm
	plan, err := s.opts.Backup.Restore(ctx, actor, req.BackupId, confirm)
	if err != nil {
		return fail(s.opsError(err))
	}
	b, err := s.opts.Backup.Get(ctx, plan.BackupID)
	if errors.Is(err, backup.ErrNotFound) {
		b, err = backup.Backup{ID: plan.BackupID, File: plan.File, CreatedAt: plan.CreatedAt, State: backup.StateGood}, nil
	}
	if err != nil {
		return fail(s.opsError(err))
	}
	return gen.RestoreLocalSetupBackup202JSONResponse(toGenBackup(b)), nil
}
