package auth

import (
	"context"
	"encoding/base64"
	"errors"
	"strings"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/consolepath"
)

// TrayLinkPath is the console page that asks whether to link an OS account's tray
// to the signed-in console user (tray R5.9).
const TrayLinkPath = consolepath.TrayLink

// TrayBindPrompt is what the confirm page shows: the OS account that asked and
// the console user who would be linked to it.
type TrayBindPrompt struct {
	Account string
	Login   string
}

// TrayBindingView is one binding with the login of its console user.
type TrayBindingView struct {
	ID      string
	Account string
	Login   string
	UserID  int64
}

// ticketFor returns the data of a ticket that this session holds. Any other
// state of the ticket (unknown, old, never claimed, claimed by another session)
// answers ErrNotFound.
func (s *Service) ticketFor(p Principal, ticket string, use bool) (map[string]string, error) {
	if ticket == "" || p.SessionHash == "" {
		return nil, ErrNotFound
	}
	d, ok := s.states.peek("bind", ticket)
	if !ok || !equal(d["session"], p.SessionHash) {
		return nil, ErrNotFound
	}
	if use {
		if d, ok = s.states.take("bind", ticket); !ok {
			return nil, ErrNotFound
		}
	}
	return d, nil
}

// TrayBindPrompt reads what a ticket would link, for the signed-in person who holds it.
func (s *Service) TrayBindPrompt(_ context.Context, p Principal, ticket string) (TrayBindPrompt, error) {
	d, err := s.ticketFor(p, ticket, false)
	if err != nil {
		return TrayBindPrompt{}, err
	}
	acc := d["account"]
	if acc == "" {
		acc = d["os_user"]
	}
	return TrayBindPrompt{Account: acc, Login: p.Login}, nil
}

// ConfirmTrayBind writes the binding. It is the only place a ticket becomes a
// binding, and only the session that signed in with the ticket can do it. The
// ticket is used up.
func (s *Service) ConfirmTrayBind(ctx context.Context, p Principal, ticket string) error {
	d, err := s.ticketFor(p, ticket, true)
	if err != nil {
		return err
	}
	if err := s.store.UpsertTrayBinding(ctx, TrayBinding{MachineID: d["machine"], OSUserID: d["os_user"], UserID: p.UserID}); err != nil {
		return err
	}
	s.auditUser(ctx, p, "auth.tray_bound", "user", p.Login, "")
	return nil
}

// CancelTrayBind drops the ticket without a binding.
func (s *Service) CancelTrayBind(ctx context.Context, p Principal, ticket string) error {
	if _, err := s.ticketFor(p, ticket, true); err != nil {
		return err
	}
	s.auditUser(ctx, p, "auth.tray_bind_cancelled", "user", p.Login, "")
	return nil
}

func bindingID(machineID, osUserID string) string {
	return base64.RawURLEncoding.EncodeToString([]byte(machineID + "\x00" + osUserID))
}

func splitBindingID(id string) (machineID, osUserID string, ok bool) {
	b, err := base64.RawURLEncoding.DecodeString(id)
	if err != nil {
		return "", "", false
	}
	return strings.Cut(string(b), "\x00")
}

// ListTrayBindings are the caller's own tray links; an admin sees all of them.
func (s *Service) ListTrayBindings(ctx context.Context, p Principal) ([]TrayBindingView, error) {
	if !p.Role.Valid() {
		return nil, ErrForbidden
	}
	all, err := s.store.ListTrayBindings(ctx)
	if err != nil {
		return nil, err
	}
	out := []TrayBindingView{}
	for _, b := range all {
		if b.UserID != p.UserID && !p.Role.AtLeast(RoleAdmin) {
			continue
		}
		u, err := s.store.GetUser(ctx, b.UserID)
		if err != nil {
			continue
		}
		acc := ""
		if s.cfg.OSAccount != nil {
			acc = s.cfg.OSAccount(b.MachineID, b.OSUserID)
		}
		if acc == "" {
			acc = b.OSUserID
		}
		out = append(out, TrayBindingView{ID: bindingID(b.MachineID, b.OSUserID), Account: acc, Login: u.Login, UserID: b.UserID})
	}
	return out, nil
}

// RemoveTrayBinding unlinks a tray: the person it is linked to may, and an admin.
func (s *Service) RemoveTrayBinding(ctx context.Context, p Principal, id string) error {
	m, o, ok := splitBindingID(id)
	if !ok {
		return ErrNotFound
	}
	b, err := s.store.GetTrayBinding(ctx, m, o)
	if err != nil {
		return err
	}
	if b.UserID != p.UserID && !p.Role.AtLeast(RoleAdmin) {
		return ErrForbidden
	}
	if err := s.store.DeleteTrayBinding(ctx, m, o); err != nil && !errors.Is(err, ErrNotFound) {
		return err
	}
	s.auditUser(ctx, p, "auth.tray_unbound", "user", p.Login, "")
	return nil
}

// RoleOfOSUser is the console user and role a tray link gives an OS user, live
// from the store: a role change or a removed user counts at once (tray R5.9).
// ErrNotFound means the OS user is not linked.
func (s *Service) RoleOfOSUser(ctx context.Context, machineID, osUserID string) (User, error) {
	b, err := s.store.GetTrayBinding(ctx, machineID, osUserID)
	if err != nil {
		return User{}, err
	}
	return s.store.GetUser(ctx, b.UserID)
}
