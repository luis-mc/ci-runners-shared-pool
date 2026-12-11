package update

import (
	"context"
	"testing"
	"time"
)

// CRSP598: the install time is recorded on the first start of a version, kept across restarts of
// the same version, and replaced only when the running version changes.
func TestInstalledAtRecordedOnlyOnVersionChange(t *testing.T) {
	t.Parallel()
	dir := t.TempDir()
	clock := time.Unix(1_800_000_000, 0)
	start := func(version string) *Service {
		return NewService(context.Background(), ServiceOptions{Current: version, Dir: dir,
			Now: func() time.Time { return clock }})
	}

	first := start("1.0.0")
	got := first.Status(context.Background()).InstalledAt
	if got == nil || !got.Equal(clock) {
		t.Fatalf("first start: installed_at = %v, want %v", got, clock)
	}

	clock = clock.Add(48 * time.Hour)
	again := start("1.0.0")
	if got := again.Status(context.Background()).InstalledAt; got == nil || !got.Equal(time.Unix(1_800_000_000, 0)) {
		t.Fatalf("restart on the same version moved installed_at to %v", got)
	}
	if got := start("v1.0.0").Status(context.Background()).InstalledAt; got == nil || !got.Equal(time.Unix(1_800_000_000, 0)) {
		t.Fatalf("a v prefix counted as a new version: %v", got)
	}

	next := start("1.1.0")
	if got := next.Status(context.Background()).InstalledAt; got == nil || !got.Equal(clock) {
		t.Fatalf("new version: installed_at = %v, want %v", got, clock)
	}
}

func TestInstalledAtNilWhenNothingRecorded(t *testing.T) {
	t.Parallel()
	s := NewService(context.Background(), ServiceOptions{Current: "1.0.0", Dir: t.TempDir()})
	s.o.Current = "2.0.0" // the record is for another version
	if got := s.installedAt(); got != nil {
		t.Fatalf("installed_at = %v, want nil", got)
	}
}
