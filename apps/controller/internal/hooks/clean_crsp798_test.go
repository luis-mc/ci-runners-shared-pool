package hooks_test

import (
	"errors"
	"io/fs"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/hooks"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runnerprocs"
)

func lockedRemove(held *string, left *int) func(string) error {
	return func(p string) error {
		if filepath.Base(p) == "repo" && *left != 0 {
			*held = p
			if *left > 0 {
				*left--
			}
			return &fs.PathError{Op: "remove", Path: p, Err: errors.New("The process cannot access the file because it is being used by another process.")}
		}
		return os.RemoveAll(p)
	}
}

// CRSP798: a folder that stays held names the process the locker finds.
func TestCleanNamesTheProcessThatHoldsTheFolder(t *testing.T) {
	r := newRunner(t, true)
	c := r.cleaner(hooks.PhaseCompleted)
	var held string
	left := -1 // never lets go
	c.Remove = lockedRemove(&held, &left)
	var asked []string
	c.Locker = func(p string) []runnerprocs.Holder {
		asked = append(asked, p)
		return []runnerprocs.Holder{{PID: 26100, Name: "com.docker.backend"}}
	}
	why := c.Clean().Unclean()
	if !strings.Contains(why, "held by com.docker.backend (pid 26100)") {
		t.Errorf("reason = %q", why)
	}
	if len(asked) == 0 || asked[0] != held {
		t.Errorf("locker asked about %v, want %q", asked, held)
	}
}

// CRSP798: a locker that finds no name leaves the plain reason.
func TestCleanKeepsThePlainReasonWhenNoLockerNamesAProcess(t *testing.T) {
	r := newRunner(t, true)
	c := r.cleaner(hooks.PhaseCompleted)
	var held string
	left := -1
	c.Remove = lockedRemove(&held, &left)
	c.Locker = func(string) []runnerprocs.Holder { return nil }
	why := c.Clean().Unclean()
	if !strings.Contains(why, "being used by another process") || strings.Contains(why, "held by") {
		t.Errorf("reason = %q", why)
	}
}

// CRSP798: a locked folder is tried again with growing waits; a folder that
// lets go during the tries ends clean.
func TestCleanRetriesALockedFolderWithGrowingWaits(t *testing.T) {
	r := newRunner(t, true)
	c := r.cleaner(hooks.PhaseCompleted)
	var held string
	left := 4
	c.Remove = lockedRemove(&held, &left)
	var waits []time.Duration
	c.Sleep = func(d time.Duration) { waits = append(waits, d) }
	if why := c.Clean().Unclean(); why != "" {
		t.Fatalf("unclean: %s", why)
	}
	if len(waits) < 4 || waits[3] <= waits[0] {
		t.Errorf("waits = %v, want four growing waits", waits)
	}
}

// CRSP798: the time limit ends the tries: no wait runs past the deadline, and
// the reason says the tries ended there.
func TestCleanStopsRetryingAtTheDeadline(t *testing.T) {
	r := newRunner(t, true)
	c := r.cleaner(hooks.PhaseCompleted)
	var held string
	left := -1
	c.Remove = lockedRemove(&held, &left)
	now := time.Date(2026, 12, 10, 5, 36, 0, 0, time.UTC)
	c.Now = func() time.Time { return now }
	c.Attempts = 20
	c.Deadline = now.Add(5 * time.Second)
	var waits time.Duration
	c.Sleep = func(d time.Duration) { waits += d; now = now.Add(d) }
	why := c.Clean().Unclean()
	if waits > 5*time.Second {
		t.Errorf("waited %s, more than the time limit", waits)
	}
	if !strings.Contains(why, "the time limit ended the tries") {
		t.Errorf("reason = %q", why)
	}
}
