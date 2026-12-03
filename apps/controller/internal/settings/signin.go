package settings

import (
	"context"
	"strconv"
	"strings"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/audit"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/auth"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/store"
)

// The console sign-in lifetime (D163): the idle time and the maximum age of a
// session, in minutes. The defaults and ranges are auth's named constants.
const (
	keySignInIdle   = "signin_idle_minutes"
	keySignInMaxAge = "signin_max_age_minutes"
)

func (s *Service) minutes(ctx context.Context, key string, def time.Duration) (time.Duration, error) {
	raw, ok, err := s.raw(ctx, key)
	if err != nil || !ok {
		return def, err
	}
	n, perr := strconv.Atoi(strings.TrimSpace(raw))
	if perr != nil {
		return def, nil
	}
	return time.Duration(n) * time.Minute, nil
}

// GetSignInLifetime returns the stored lifetime; a missing or out-of-range
// value gives its default, never "no limit".
func (s *Service) GetSignInLifetime(ctx context.Context) (auth.SessionLifetime, error) {
	d := auth.DefaultSessionLifetime()
	idle, err := s.minutes(ctx, keySignInIdle, d.Idle)
	if err != nil {
		return d, err
	}
	maxAge, err := s.minutes(ctx, keySignInMaxAge, d.MaxAge)
	if err != nil {
		return d, err
	}
	l := auth.SessionLifetime{Idle: idle, MaxAge: maxAge}
	if l.Idle < auth.MinSessionIdle || l.Idle > auth.MaxSessionIdle {
		l.Idle = d.Idle
	}
	if l.MaxAge < auth.MinSessionMaxAge || l.MaxAge > auth.MaxSessionMaxAge {
		l.MaxAge = d.MaxAge
	}
	return l, nil
}

// SetSignInLifetime stores the lifetime and writes one audit row; a value out
// of range is refused with a RangeError and an audit row of the refusal.
func (s *Service) SetSignInLifetime(ctx context.Context, actor audit.Actor, l auth.SessionLifetime) error {
	target := audit.Target{Type: "settings", ID: "sign_in"}
	if problems := l.Check(); len(problems) > 0 {
		_ = audit.New(s.db).RecordRefused(ctx, actor, "settings.sign_in.update", target, map[string]any{"summary": strings.Join(problems, "; ")})
		return &RangeError{Problems: problems}
	}
	before, err := s.GetSignInLifetime(ctx)
	if err != nil {
		return err
	}
	if before == l {
		return nil
	}
	mins := func(d time.Duration) string { return strconv.Itoa(int(d / time.Minute)) }
	return s.db.WithTx(ctx, func(tx *store.Tx) error {
		if err := tx.SetSetting(keySignInIdle, mins(l.Idle), actor.Login); err != nil {
			return err
		}
		if err := tx.SetSetting(keySignInMaxAge, mins(l.MaxAge), actor.Login); err != nil {
			return err
		}
		return audit.RecordTx(tx, actor, "settings.sign_in.update", target, map[string]any{
			"idle_minutes":    mins(before.Idle) + " -> " + mins(l.Idle),
			"max_age_minutes": mins(before.MaxAge) + " -> " + mins(l.MaxAge),
		})
	})
}
