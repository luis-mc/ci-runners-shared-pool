package main

import (
	"context"
	"errors"
	"log/slog"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/auth"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/tray"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/trayserver"
)

// trayRoles reads who a tray's OS user is linked to and whether the console has an owner.
type trayRoles interface {
	RoleOfOSUser(ctx context.Context, machineID, osUserID string) (auth.User, error)
	State(ctx context.Context) (auth.SetupState, error)
}

// The console operation each tray call stands for (tray R5.9). The role comes
// from the same tables as the console's own check (api.MinimumRole).
const (
	opTrayInstall = "applyUpdate"
	opTrayCancel  = "cancelUpdate"
	opTrayMachine = "updateMachine" // mode, pause and resume
	opTrayCheck   = "checkForUpdate"
)

// Words the tray shows when a call is refused (design-system content, tray section).
const (
	trayNotAllowedAdmin = "Not allowed: link this tray to a console admin first."
	trayNotAllowedOwner = "Not allowed: link this tray to the console owner first."
	trayNotAllowedUser  = "Not allowed: link this tray to a console user first."
	trayNotAllowedSetup = "Not allowed: open the console from your own desktop session to set it up."
)

// guardedTray is the tray's backend behind the role check: a call that changes
// something runs only for a caller whose tray is linked to a console user with
// the role the console asks for. Status and Check stay open to every caller the
// channel admits (R5.9).
type guardedTray struct {
	Next   trayserver.Backend
	Roles  trayRoles
	Logger *slog.Logger
}

var _ trayserver.Backend = guardedTray{}

// allow checks the caller's role for a console operation and, when it passes, returns
// the caller with the console user filled in for the audit trail.
func (g guardedTray) allow(ctx context.Context, c trayserver.Caller, op string) (trayserver.Caller, error) {
	need, ok := api.MinimumRole(op)
	if !ok {
		return c, notAllowed(trayNotAllowedAdmin)
	}
	u, err := g.Roles.RoleOfOSUser(ctx, trayMachineID, c.OSUser)
	if err == nil && u.Role.AtLeast(need) {
		c.ConsoleUser = u.Login
		return c, nil
	}
	if err != nil && !errors.Is(err, auth.ErrNotFound) && g.Logger != nil {
		g.Logger.Warn("tray channel: the link of a caller could not be read", "err", err)
	}
	if g.Logger != nil {
		g.Logger.Info("tray channel: call refused, no console role", "op", op, "os_user", c.OSUser)
	}
	switch need {
	case auth.RoleOwner:
		return c, notAllowed(trayNotAllowedOwner)
	case auth.RoleViewer:
		return c, notAllowed(trayNotAllowedUser)
	}
	return c, notAllowed(trayNotAllowedAdmin)
}

func (g guardedTray) Status(ctx context.Context) (tray.Response, error) { return g.Next.Status(ctx) }
func (g guardedTray) Check(ctx context.Context, c trayserver.Caller) (tray.Response, error) {
	c, err := g.allow(ctx, c, opTrayCheck)
	if err != nil {
		return tray.Response{}, err
	}
	return g.Next.Check(ctx, c)
}

func (g guardedTray) Install(ctx context.Context, c trayserver.Caller) (tray.Response, error) {
	c, err := g.allow(ctx, c, opTrayInstall)
	if err != nil {
		return tray.Response{}, err
	}
	return g.Next.Install(ctx, c)
}

func (g guardedTray) Cancel(ctx context.Context, c trayserver.Caller) (tray.Response, error) {
	c, err := g.allow(ctx, c, opTrayCancel)
	if err != nil {
		return tray.Response{}, err
	}
	return g.Next.Cancel(ctx, c)
}

func (g guardedTray) SetMode(ctx context.Context, c trayserver.Caller, mode string) (tray.Response, error) {
	c, err := g.allow(ctx, c, opTrayMachine)
	if err != nil {
		return tray.Response{}, err
	}
	return g.Next.SetMode(ctx, c, mode)
}

func (g guardedTray) Pause(ctx context.Context, c trayserver.Caller, kind string) (tray.Response, error) {
	c, err := g.allow(ctx, c, opTrayMachine)
	if err != nil {
		return tray.Response{}, err
	}
	return g.Next.Pause(ctx, c, kind)
}

func (g guardedTray) Resume(ctx context.Context, c trayserver.Caller) (tray.Response, error) {
	c, err := g.allow(ctx, c, opTrayMachine)
	if err != nil {
		return tray.Response{}, err
	}
	return g.Next.Resume(ctx, c)
}

// Link makes the sign-in link. While the console has no owner the link carries
// the one-time setup code, so it goes only to a caller the OS vouches for as the
// person at this machine: an administrator or the interactive user.
func (g guardedTray) Link(ctx context.Context, c trayserver.Caller, target string) (string, error) {
	st, err := g.Roles.State(ctx)
	if err != nil {
		return "", errors.New("the console could not read its sign-in state")
	}
	if !st.HasOwner && !c.Local {
		if g.Logger != nil {
			g.Logger.Info("tray channel: setup link refused, caller is not local", "os_user", c.OSUser)
		}
		return "", notAllowed(trayNotAllowedSetup)
	}
	return g.Next.Link(ctx, c, target)
}

// notAllowed is a sentence for the person, shown by the tray as it is, so it ends
// with a full stop like the rest of the tray's words.
type notAllowed string

func (e notAllowed) Error() string { return string(e) }
