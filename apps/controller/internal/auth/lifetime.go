package auth

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"time"
)

// Session lifetime (owner decision D163, which replaces D39): a console
// session ends after an idle time without use or after a maximum age from
// sign-in, whichever comes first. Both are owner settings within the ranges
// below; "never" is not offered.
const (
	// DefaultSessionIdle is the default idle time: 12 hours without use.
	DefaultSessionIdle = 12 * time.Hour
	// DefaultSessionMaxAge is the default maximum age: 7 days from sign-in.
	DefaultSessionMaxAge = 7 * 24 * time.Hour

	// MinSessionIdle and MaxSessionIdle bound the idle setting.
	MinSessionIdle = 15 * time.Minute
	MaxSessionIdle = 30 * 24 * time.Hour
	// MinSessionMaxAge and MaxSessionMaxAge bound the maximum-age setting.
	MinSessionMaxAge = time.Hour
	MaxSessionMaxAge = 90 * 24 * time.Hour
)

// ActivityHeader marks a console request the person caused (a click, a key,
// a page opened). The console sets it only after real input in the page, so
// background polling never carries it; a change (POST, PUT, PATCH, DELETE)
// is activity without it. The live-update stream never counts.
const ActivityHeader = "X-CRSP-Activity"

// IsActivity says whether a request moves the idle clock of its session.
func IsActivity(r *http.Request) bool {
	if r == nil {
		return false
	}
	switch r.Method {
	case http.MethodGet, http.MethodHead, http.MethodOptions:
		return r.Header.Get(ActivityHeader) == "1"
	}
	return true
}

// SessionLifetime is the idle time and maximum age of console sessions.
type SessionLifetime struct {
	Idle   time.Duration
	MaxAge time.Duration
}

// DefaultSessionLifetime is 12 hours idle, 7 days maximum.
func DefaultSessionLifetime() SessionLifetime {
	return SessionLifetime{Idle: DefaultSessionIdle, MaxAge: DefaultSessionMaxAge}
}

// Check returns the problems of a lifetime outside the allowed ranges, one per
// field; none means it may be saved.
func (l SessionLifetime) Check() []string {
	var out []string
	if l.Idle < MinSessionIdle || l.Idle > MaxSessionIdle {
		out = append(out, fmt.Sprintf("idle time must be between %d minutes and %d days",
			int(MinSessionIdle/time.Minute), int(MaxSessionIdle/(24*time.Hour))))
	}
	if l.MaxAge < MinSessionMaxAge || l.MaxAge > MaxSessionMaxAge {
		out = append(out, fmt.Sprintf("maximum age must be between %d hour and %d days",
			int(MinSessionMaxAge/time.Hour), int(MaxSessionMaxAge/(24*time.Hour))))
	}
	return out
}

// orDefault replaces an out-of-range value with its default, so a bad stored
// value never turns into "never".
func (l SessionLifetime) orDefault() SessionLifetime {
	d := DefaultSessionLifetime()
	if l.Idle < MinSessionIdle || l.Idle > MaxSessionIdle {
		l.Idle = d.Idle
	}
	if l.MaxAge < MinSessionMaxAge || l.MaxAge > MaxSessionMaxAge {
		l.MaxAge = d.MaxAge
	}
	return l
}

// Why a session ended by time.
const (
	EndedIdle   = "idle"
	EndedMaxAge = "max_age"
)

// SessionEndedError is a session that ended by time. It is ErrUnauthenticated
// for every caller that only asks "signed in or not"; the API names the reason
// so the sign-in page can say it in one sentence.
type SessionEndedError struct {
	Reason string        // EndedIdle or EndedMaxAge
	Idle   time.Duration // the idle setting in force, for the sentence
}

func (e *SessionEndedError) Error() string { return "the sign-in ended: " + e.Reason }

// Is makes errors.Is(err, ErrUnauthenticated) true.
func (e *SessionEndedError) Is(target error) bool { return target == ErrUnauthenticated }

// lifetimeEvery is how long the lifetime read from the settings is reused: every
// signed-in request needs it, and a read per request would be a query each time.
// A change made through SetSessionLifetime is in force at once.
const lifetimeEvery = 30 * time.Second

// SessionLifetime is the setting in force; no loader or a failed read is the
// default, and a value out of range is replaced by its default.
func (s *Service) SessionLifetime(ctx context.Context) SessionLifetime {
	if s.cfg.LoadSessionLifetime == nil {
		return DefaultSessionLifetime()
	}
	now := s.cfg.Now()
	s.mu.Lock()
	if !s.lifeAt.IsZero() && now.Sub(s.lifeAt) < lifetimeEvery && now.After(s.lifeAt.Add(-time.Second)) {
		l := s.life
		s.mu.Unlock()
		return l
	}
	s.mu.Unlock()
	l, err := s.cfg.LoadSessionLifetime(ctx)
	if err != nil {
		return DefaultSessionLifetime()
	}
	l = l.orDefault()
	s.mu.Lock()
	s.life, s.lifeAt = l, now
	s.mu.Unlock()
	return l
}

// SetSessionLifetime keeps a new lifetime (owner only); open sessions follow
// it from their next request.
func (s *Service) SetSessionLifetime(ctx context.Context, p Principal, l SessionLifetime) error {
	if p.Role != RoleOwner {
		return ErrForbidden
	}
	if problems := l.Check(); len(problems) > 0 {
		return &InvalidError{Msg: problems[0]}
	}
	if s.cfg.SaveSessionLifetime == nil {
		return Invalid("this controller cannot keep the sign-in setting")
	}
	if err := s.cfg.SaveSessionLifetime(ctx, p, l); err != nil {
		return err
	}
	s.mu.Lock()
	s.lifeAt = time.Time{}
	s.mu.Unlock()
	return nil
}

// ended says whether a session is over by time at now, and why.
func ended(sess Session, l SessionLifetime, now time.Time) error {
	if !sess.CreatedAt.IsZero() && !now.Before(sess.CreatedAt.Add(l.MaxAge)) {
		return &SessionEndedError{Reason: EndedMaxAge, Idle: l.Idle}
	}
	active := sess.ActiveAt
	if active.IsZero() {
		active = sess.CreatedAt
	}
	if !active.IsZero() && !now.Before(active.Add(l.Idle)) {
		return &SessionEndedError{Reason: EndedIdle, Idle: l.Idle}
	}
	return nil
}

// SignOutOthers ends every session of p's user except p's own, and returns how
// many ended (Settings, sign out everywhere).
func (s *Service) SignOutOthers(ctx context.Context, p Principal) (int, error) {
	if p.SessionHash == "" {
		return 0, Invalid("sign out everywhere needs a console session")
	}
	n, err := s.store.EndOtherUserSessions(ctx, p.UserID, p.SessionHash)
	if err != nil {
		return 0, err
	}
	s.auditUser(ctx, p, "auth.signout_others", "session", p.Login, fmt.Sprintf("%d ended", n))
	return n, nil
}

// SessionEnded returns why a session ended by time, if it did.
func SessionEnded(err error) (*SessionEndedError, bool) {
	var e *SessionEndedError
	ok := errors.As(err, &e)
	return e, ok
}
