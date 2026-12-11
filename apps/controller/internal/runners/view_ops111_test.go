package runners

import (
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/github"
)

// OPS111: the note of a listener the pool supervisor started again because it
// kept a CPU core busy with no job is the runner's reason on the Runners page.
func TestTruthShowsTheRestartNoteOnTheRunner(t *testing.T) {
	note := "its listener kept a CPU core busy for 5 minutes with no job, so crsp started it again at 21:58 UTC"
	svc := &backend.Found{Running: true, RestartNote: note}
	on := &github.Runner{Name: "a", Status: "online"}
	if got, why := Truth(Record{State: Idle}, Facts{GitHubKnown: true, GitHub: on, ServiceKnown: true, Service: svc}); got != Idle || why != note {
		t.Fatalf("idle: %s (%s)", got, why)
	}
	busy := &github.Runner{Name: "a", Status: "online", Busy: true}
	if got, why := Truth(Record{State: Idle}, Facts{GitHubKnown: true, GitHub: busy, ServiceKnown: true, Service: svc}); got != Busy || why != note {
		t.Fatalf("busy: %s (%s)", got, why)
	}
	off := &github.Runner{Name: "a", Status: "offline"}
	if got, why := Truth(Record{State: Idle}, Facts{GitHubKnown: true, GitHub: off, ServiceKnown: true, Service: svc}); got != Offline || why != "GitHub reports it offline; "+note {
		t.Fatalf("offline: %s (%s)", got, why)
	}
	if got, why := Truth(Record{State: Idle}, Facts{GitHubKnown: true, GitHub: on, ServiceKnown: true, Service: &backend.Found{Running: true}}); got != Idle || why != "" {
		t.Fatalf("no note, no reason: %s (%s)", got, why)
	}
}
