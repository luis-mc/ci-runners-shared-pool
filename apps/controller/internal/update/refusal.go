package update

import (
	"errors"
)

// Reasons an update or restart is refused before anything is installed (CRSP421).
// A refusal is not a failed install: no rollback, no failure count.
const (
	RefusedBusy        = "busy"
	RefusedNoUpdate    = "no_update"
	RefusedLocked      = "locked"
	RefusedDrain       = "drain_refused"
	RefusedNoDrainSrvc = "no_drain"
)

// Refused says an update or restart did not start. Nothing was downloaded,
// installed or restarted, so the lifecycle records a refusal and no failure.
type Refused struct {
	Reason string
	Err    error
}

func (r *Refused) Error() string { return r.Err.Error() }
func (r *Refused) Unwrap() error { return r.Err }

// Refusal is the reason code; the lifecycle core reads it through this method.
func (r *Refused) Refusal() string { return r.Reason }

// AsRefusal wraps err in a Refused when it is one of the refusals before an
// install; it returns nil for any other error.
func AsRefusal(err error) *Refused {
	var r *Refused
	switch {
	case err == nil:
		return nil
	case errors.As(err, &r):
		return r
	case errors.Is(err, ErrBusy):
		return &Refused{RefusedBusy, err}
	case errors.Is(err, ErrNoUpdate):
		return &Refused{RefusedNoUpdate, err}
	case errors.Is(err, ErrInProgress):
		return &Refused{RefusedLocked, err}
	case errors.Is(err, ErrNoDrainer):
		return &Refused{RefusedNoDrainSrvc, err}
	}
	return nil
}
