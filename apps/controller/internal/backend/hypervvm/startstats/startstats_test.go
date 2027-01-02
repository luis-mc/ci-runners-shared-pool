package startstats

import (
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend/hypervvm"
)

func st(disk, create, fence, boot, guest time.Duration) []hypervvm.Stage {
	return []hypervvm.Stage{{Name: "disk", Took: disk}, {Name: "create", Took: create}, {Name: "fence", Took: fence}, {Name: "boot", Took: boot}, {Name: "guest", Took: guest}}
}

// CRSP901: the median of the totals and of each stage, with the slowest named.
func TestSummaryMedians(t *testing.T) {
	var r Recorder
	if s := r.Summary(); s.Count != 0 || s.OverTarget || s.Last != nil {
		t.Fatalf("empty %+v", s)
	}
	sec := time.Second
	r.Record("a", "", st(2*sec, 3*sec, 1*sec, 40*sec, 20*sec))  // 66
	r.Record("b", "", st(2*sec, 3*sec, 1*sec, 60*sec, 30*sec))  // 96
	r.Record("c", "", st(4*sec, 5*sec, 1*sec, 100*sec, 50*sec)) // 160
	s := r.Summary()
	if s.Count != 3 || s.Median != 96*sec || !s.OverTarget || s.Slowest != "boot" {
		t.Fatalf("summary %+v", s)
	}
	if len(s.Stages) != 5 || s.Stages[3].Name != "boot" || s.Stages[3].Median != 60*sec {
		t.Fatalf("stages %+v", s.Stages)
	}
	if s.Last == nil || s.Last.Job != "c" {
		t.Fatalf("last %+v", s.Last)
	}
	// An even count takes the middle pair.
	r.Record("d", "", st(2*sec, 3*sec, 1*sec, 20*sec, 10*sec)) // 36
	if s := r.Summary(); s.Median != (66*sec+96*sec)/2 {
		t.Fatalf("even median %v", s.Median)
	}
}

// CRSP901: under the target is not flagged; only the latest window is read.
func TestWindowAndTarget(t *testing.T) {
	var r Recorder
	for i := 0; i < Window+10; i++ {
		r.Record("j", "", st(time.Second, time.Second, time.Second, 30*time.Second, 10*time.Second))
	}
	s := r.Summary()
	if s.Count != Window || s.OverTarget || s.Median != 43*time.Second {
		t.Fatalf("summary %+v", s)
	}
	r.Record("", "", nil) // no stages, nothing kept
	if r.Summary().Count != Window {
		t.Fatal("empty start was kept")
	}
	if got, ok := r.Of("j"); !ok || got.Total() != 43*time.Second {
		t.Fatalf("of %+v %v", got, ok)
	}
	if _, ok := r.Of("nope"); ok {
		t.Fatal("found a job that never started")
	}
}
