package demand

import (
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/cachetrust"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/github"
)

// CRSP970 (D326): own branches and own pull requests write the cache, forks
// never; a known fork job of the repository makes every runner of it untrusted,
// because GitHub picks the job a runner takes.
func TestLaneTrust(t *testing.T) {
	own := github.Job{ID: 1, Repository: "o/r", Event: "pull_request", Status: "queued"}
	fork := github.Job{ID: 2, Repository: "o/r", Event: "pull_request", FromFork: true, Status: "queued"}
	l := &Loop{seen: map[int64]github.Job{1: own}}
	if got := l.laneTrust(own); got != cachetrust.Trusted {
		t.Fatalf("own pull request: %q", got)
	}
	if got := l.laneTrust(fork); got != cachetrust.Untrusted {
		t.Fatalf("fork: %q", got)
	}
	l.seen[2] = fork
	if got := l.laneTrust(own); got != cachetrust.Untrusted {
		t.Fatalf("own beside a fork job: %q", got)
	}
	if got := l.laneTrust(github.Job{Partial: true, Event: "push"}); got != cachetrust.Unknown {
		t.Fatalf("partial: %q", got)
	}
}
