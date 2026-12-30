package backend

import "strings"

// WaitMarker starts the text of a WaitError. The agent link carries an error as
// plain text, so the controller finds the marker again with WaitReason.
const WaitMarker = "waiting: "

// WaitError is a start that cannot happen yet and is not a failure: the machine
// has no free CPUs for the container (CRSP854), or the pool container is out of
// date and a job still runs in it (CRSP852). The job stays queued, the runner
// record is not kept as failed and no attempt is counted.
type WaitError struct{ Reason string }

func (e *WaitError) Error() string { return WaitMarker + e.Reason }

// WaitReason reports whether an error text is a WaitError, and its reason.
func WaitReason(text string) (string, bool) {
	i := strings.Index(text, WaitMarker)
	if i < 0 {
		return "", false
	}
	reason, _, _ := strings.Cut(text[i+len(WaitMarker):], "\n")
	return strings.TrimSpace(reason), true
}

// IsWait is true when err is, or carries the text of, a WaitError.
func IsWait(err error) bool {
	if err == nil {
		return false
	}
	_, ok := WaitReason(err.Error())
	return ok
}
