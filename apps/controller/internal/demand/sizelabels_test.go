package demand

import (
	"context"
	"reflect"
	"strings"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runners"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/sizelabel"
)

// CRSP815: cpu=N and ram=N are accepted and become the asked size.
func TestMatchSizeAcceptsCPUAndRAMLabels(t *testing.T) {
	got, size, why := MatchSize([]string{"self-hosted", "linux", "CPU=4", "ram=8gb"}, "x64", "crsp-home", runners.TableSizes())
	if why != "" {
		t.Fatalf("refused: %q", why)
	}
	if size.CPUs != 4 || size.MemoryGiB != 8 {
		t.Fatalf("size %+v", size)
	}
	want := []string{"cpu=4", "linux", "ram=8gb", "self-hosted", "x64"}
	if !reflect.DeepEqual(got, want) {
		t.Fatalf("labels %v, want %v", got, want)
	}
	if _, why := Match([]string{"self-hosted", "linux", "cpu=2"}, "x64", "crsp-home"); why != "" {
		t.Fatalf("Match refused a size label: %q", why)
	}
}

// CRSP815: a class name asks for the CPUs and memory of the class; the runner
// carries them as labels, and an explicit cpu or ram wins for its part.
func TestMatchSizeAcceptsClassLabels(t *testing.T) {
	for class, want := range map[string][2]float64{"small": {2, 4}, "medium": {4, 8}, "large": {8, 16}, "XL": {16, 32}} {
		got, size, why := MatchSize([]string{"self-hosted", "linux", class}, "x64", "crsp-home", runners.TableSizes())
		if why != "" || size.CPUs != want[0] || size.MemoryGiB != want[1] {
			t.Fatalf("%s: %+v %q", class, size, why)
		}
		if lim := size.ContainerLimits(); lim.CPUs != want[0] || lim.MemoryMB != int(want[1])*1024 {
			t.Fatalf("%s: limits %+v", class, lim)
		}
		// The labels of the runner give the same size to the container backend.
		if back, err := sizelabel.Parse(got); err != nil || back != size {
			t.Fatalf("%s: runner labels %v read as %+v %v", class, got, back, err)
		}
	}
	_, size, why := MatchSize([]string{"self-hosted", "linux", "large", "cpu=2"}, "x64", "", runners.TableSizes())
	if why != "" || size.CPUs != 2 || size.MemoryGiB != 16 {
		t.Fatalf("explicit cpu wins: %+v %q", size, why)
	}
	// The owner's table is read, not the built-in one.
	compact, _ := runners.Preset(runners.PresetCompact)
	_, size, _ = MatchSize([]string{"self-hosted", "linux", "large"}, "x64", "", compact)
	if size.CPUs != 4 || size.MemoryGiB != 8 {
		t.Fatalf("compact large: %+v", size)
	}
	// The labels pass the runner label check.
	got, _, _ := MatchSize([]string{"self-hosted", "linux", "large"}, "x64", "", runners.TableSizes())
	if _, err := runners.ValidateLabels(got, "", map[string]bool{"docker": true}); err != nil {
		t.Fatalf("runner labels refused: %v", err)
	}
}

// CRSP815: a malformed size is refused with the label and the reason.
func TestMatchSizeRefusesMalformedSizes(t *testing.T) {
	for name, tc := range map[string]struct {
		labels []string
		want   string
	}{
		"cpu text":   {[]string{"cpu=lots"}, `size label "cpu=lots" refused`},
		"cpu zero":   {[]string{"cpu=0"}, "cpu must be a whole number from 1 to"},
		"cpu half":   {[]string{"cpu=1.5"}, "whole number"},
		"cpu huge":   {[]string{"cpu=9999"}, "from 1 to"},
		"ram empty":  {[]string{"ram="}, "ram needs gibibytes"},
		"ram low":    {[]string{"ram=0.1"}, "ram must be from"},
		"cpu twice":  {[]string{"cpu=2", "CPU=4"}, "given twice"},
		"two sizes":  {[]string{"small", "large"}, "two sizes"},
		"other key":  {[]string{"disk=10"}, "label disk=10 is not offered by a container runner"},
		"not a size": {[]string{"huge"}, "label huge is not offered by a container runner"},
	} {
		labels := append([]string{"self-hosted", "linux"}, tc.labels...)
		got, _, why := MatchSize(labels, "x64", "crsp-home", runners.TableSizes())
		if got != nil || !strings.Contains(why, tc.want) {
			t.Errorf("%s: labels %v reason %q, want %q", name, got, why, tc.want)
		}
	}
}

func sizedLoop(t *testing.T, host Host) (*Loop, *fakeRunners) {
	t.Helper()
	l, fr, _ := newLoop(2)
	l.Env.(*fakeEnv).hosts = []Host{host}
	return l, fr
}

// CRSP815: a job that asks for a size starts a container that carries the size
// labels, so the caps follow them.
func TestSizedJobStartsARunnerWithTheSizeLabels(t *testing.T) {
	l, fr := sizedLoop(t, Host{MachineID: "m1", Arch: "x64", Slots: 2, CPUs: 8, MemoryGiB: 16})
	ctx := context.Background()
	l.Observe(ctx, queued(1, "self-hosted", "linux", "cpu=4", "ram=8"))
	l.Observe(ctx, queued(2, "self-hosted", "linux", "medium"))
	l.Dispatch(ctx)
	if len(fr.started) != 2 {
		t.Fatalf("started %d runners, want 2", len(fr.started))
	}
	for _, s := range fr.started {
		size, err := sizelabel.Parse(s.Labels)
		if err != nil || size.CPUs != 4 || size.MemoryGiB != 8 {
			t.Fatalf("%s: labels %v size %+v %v", s.Name, s.Labels, size, err)
		}
		if _, err := runners.ValidateLabels(s.Labels, "", map[string]bool{"docker": true}); err != nil {
			t.Fatalf("%s: %v", s.Name, err)
		}
	}
}

// CRSP815: the caps of the container are the asked size, and never above the
// machine's own caps (scheduling R5.67a).
func TestAskedSizeSetsTheContainerCaps(t *testing.T) {
	got, size, _ := MatchSize([]string{"self-hosted", "linux", "cpu=4", "ram=8"}, "x64", "", runners.TableSizes())
	c := size.Clamp(sizelabel.Limits{MemoryMB: 16 * 1024, CPUs: 8})
	if c.CPUs != 4 || c.MemoryMB != 8*1024 {
		t.Fatalf("caps %+v from labels %v", c, got)
	}
	c = size.Clamp(sizelabel.Limits{MemoryMB: 4 * 1024, CPUs: 2})
	if c.CPUs != 2 || c.MemoryMB != 4*1024 {
		t.Fatalf("a size is never raised above the machine: %+v", c)
	}
}

// CRSP815: a size above the machine's room starts nothing; the job waits with
// the figures; a machine of unknown room is not checked; a later job that fits
// still goes.
func TestTooBigSizeWaitsWithAReason(t *testing.T) {
	l, fr := sizedLoop(t, Host{MachineID: "m1", Name: "build-box", Arch: "x64", Slots: 2, CPUs: 4, MemoryGiB: 8})
	ctx := context.Background()
	l.Observe(ctx, queued(1, "self-hosted", "linux", "cpu=16"))
	l.Observe(ctx, queued(2, "self-hosted", "linux", "ram=64"))
	l.Observe(ctx, queued(3, "self-hosted", "linux", "xl"))
	l.Observe(ctx, queued(4, "self-hosted", "linux", "cpu=2", "ram=4"))
	l.Dispatch(ctx)
	if len(fr.started) != 1 || fr.started[0].Name != "crsp-job-4-1" {
		t.Fatalf("started %+v", fr.started)
	}
	if l.Waiting() != 3 {
		t.Fatalf("waiting %d, want 3", l.Waiting())
	}
	for id, want := range map[int64]string{
		1: "machine build-box has 4 CPUs, the job asks for cpu=16",
		2: "machine build-box has 8 GiB memory, the job asks for ram=64",
		3: "machine build-box has 4 CPUs, the job asks for cpu=16",
	} {
		l.mu.Lock()
		got := l.pending[id].why
		l.mu.Unlock()
		if got != want {
			t.Errorf("job %d waits with %q, want %q", id, got, want)
		}
	}
	// A machine whose room is not known is not judged.
	l2, fr2 := sizedLoop(t, Host{MachineID: "m1", Arch: "x64", Slots: 2})
	l2.Observe(ctx, queued(1, "self-hosted", "linux", "cpu=16"))
	l2.Dispatch(ctx)
	if len(fr2.started) != 1 {
		t.Fatalf("unknown room: started %d", len(fr2.started))
	}
}

// CRSP815: a job with a malformed size label waits with the reason and starts nothing.
func TestMalformedSizeLabelStartsNothing(t *testing.T) {
	l, fr := sizedLoop(t, Host{MachineID: "m1", Arch: "x64", Slots: 2, CPUs: 8, MemoryGiB: 16})
	ctx := context.Background()
	l.Observe(ctx, queued(1, "self-hosted", "linux", "cpu=many"))
	l.Dispatch(ctx)
	l.mu.Lock()
	why := l.pending[1].why
	l.mu.Unlock()
	if len(fr.started) != 0 || !strings.Contains(why, `size label "cpu=many" refused`) {
		t.Fatalf("started %d, reason %q", len(fr.started), why)
	}
}
