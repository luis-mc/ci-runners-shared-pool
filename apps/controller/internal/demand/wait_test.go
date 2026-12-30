package demand

import (
	"context"
	"errors"
	"strings"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend"
)

// CRSP854 and CRSP852: a start that has to wait for room keeps the job queued
// and counts no attempt, however often it waits; the same name is tried again.
func TestAStartThatWaitsForRoomIsNeverAnAttempt(t *testing.T) {
	l, fr, now := newLoop(2)
	ctx := context.Background()
	l.Observe(ctx, queued(9, linuxLabels...))
	for i := 0; i < MaxAttempts+2; i++ {
		fr.failNext = &backend.WaitError{Reason: "the CPU budget of this machine has no free CPUs for this container: 2 wanted, 0 free of 3"}
		l.Dispatch(ctx)
		*now = now.Add(time.Minute)
	}
	if l.Waiting() != 1 || len(l.Blocked()) != 0 || l.attemptsOf(9) != 0 {
		t.Fatalf("waiting %d, blocked %d, attempts %d", l.Waiting(), len(l.Blocked()), l.attemptsOf(9))
	}
	if !strings.Contains(l.Reason("m1"), "no free CPUs") {
		t.Errorf("reason %q", l.Reason("m1"))
	}
	// The wait text reaches the loop through the agent link as plain text.
	fr.failNext = errors.New("agent: " + (&backend.WaitError{Reason: "out of date"}).Error())
	l.Dispatch(ctx)
	if l.attemptsOf(9) != 0 {
		t.Fatal("a wait that came as text counted an attempt")
	}
	// Room again: the runner starts, with the first name.
	*now = now.Add(time.Minute)
	l.Dispatch(ctx)
	if len(fr.started) != 1 || fr.started[0].Name != "crsp-job-9-1" {
		t.Fatalf("started %+v", fr.started)
	}
}
