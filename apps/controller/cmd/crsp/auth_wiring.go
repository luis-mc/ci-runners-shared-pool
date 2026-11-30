package main

import (
	"context"
	"errors"
	"net/url"
	"os/user"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/auth"
)

// trayMachineID names this machine in tray bindings. The local channel serves
// the controller's own machine only, so one constant is enough (tray R5.9).
const trayMachineID = "controller"

// authLinks makes the one-time sign-in link for the OS user the local channel
// proved (tray R5.6, R5.9). It implements LinkIssuer.
type authLinks struct {
	svc     *auth.Service
	console string
}

// LinkFor answers with the console address to open:
//   - an OS user bound to a console user gets a one-time link for that user;
//   - an unbound OS user gets the GitHub sign-in that binds on success;
//   - a console with no owner yet gets the plain address (the setup wizard).
//
// A person who is not a console user never gets a session: the bind sign-in
// ends at "no access" for a GitHub account the owner has not allowed.
func (l authLinks) LinkFor(ctx context.Context, osUser, target string) (string, error) {
	base, err := url.Parse(l.console)
	if err != nil {
		return "", errors.New("the console address is not valid")
	}
	st, err := l.svc.State(ctx)
	if err != nil {
		return "", errors.New("the console could not read its sign-in state")
	}
	if !st.HasOwner {
		return base.String(), nil
	}
	code, err := l.svc.IssueLinkForOSUser(ctx, trayMachineID, osUser, target)
	switch {
	case err == nil:
		base.Path, base.RawQuery = "/auth/link", url.Values{"code": {code}}.Encode()
		return base.String(), nil
	case errors.Is(err, auth.ErrNotFound):
		q := url.Values{"bind_tray": {l.svc.CreateBindTicketFor(trayMachineID, osUser, osAccountName(trayMachineID, osUser))}}
		if rt := auth.SafeReturnTo(target); rt != "/" {
			q.Set("return_to", rt)
		}
		base.Path, base.RawQuery = "/auth/github/login", q.Encode()
		return base.String(), nil
	default:
		return "", errors.New("could not make a sign-in link; sign in with GitHub in the console")
	}
}

// osAccountName is the account name of an OS user id of this machine (a Windows
// SID or a Unix uid), for the pages that ask to link a tray. It falls back to
// the id when the OS cannot name it.
func osAccountName(machineID, osUser string) string {
	if machineID != trayMachineID {
		return osUser
	}
	if u, err := user.LookupId(osUser); err == nil && u.Username != "" {
		return u.Username
	}
	return osUser
}
