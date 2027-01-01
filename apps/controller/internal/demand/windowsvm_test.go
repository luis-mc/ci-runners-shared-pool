package demand

import (
	"context"
	"errors"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/github"
)

type fakeRoute struct {
	on   map[string]bool
	host WindowsHost
	why  string
	def  string
}

func (f *fakeRoute) Enabled(_ context.Context, r string) bool { return f.on[r] }
func (f *fakeRoute) Host(context.Context) (WindowsHost, string) {
	return f.host, f.why
}
func (f *fakeRoute) DefaultBranch(context.Context, string) string { return f.def }

func vmLoop(on bool) (*Loop, *fakeRunners, *fakeRoute) {
	l, fr, _ := newLoop(2)
	rt := &fakeRoute{on: map[string]bool{"alice/demo": on}, def: "main",
		host: WindowsHost{MachineID: "w1", Arch: "x64", CPUs: 16, MemoryGiB: 64, MaxVMs: 2}}
	l.WindowsVM = rt
	return l, fr, rt
}

func winJob(id int64, labels ...string) github.Job {
	j := queued(id, labels...)
	j.Event, j.HeadBranch = "push", "main"
	return j
}

// CRSP894: a Windows job of a repository that turned the feature on gets one VM
// runner with the size of the job and the trust of its event.
func TestWindowsJobGetsOneVMRunner(t *testing.T) {
	l, fr, _ := vmLoop(true)
	ctx := context.Background()
	j := winJob(5, "self-hosted", "windows", "cpu=4", "ram=8GB")
	l.Observe(ctx, j)
	l.Dispatch(ctx)
	l.Dispatch(ctx)
	if len(fr.started) != 1 {
		t.Fatalf("started %d, want 1", len(fr.started))
	}
	s := fr.started[0]
	if !s.WindowsVM || s.Backend != "hyperv" || s.OS != "windows" || s.MachineID != "w1" ||
		s.JobCPUs != 4 || s.JobMemoryMB != 8192 || s.CacheTrust != "trusted" {
		t.Fatalf("request %+v", s)
	}
}

// CRSP894: a job with no size label gets the default size, never the machine's.
func TestWindowsJobDefaultSize(t *testing.T) {
	l, fr, _ := vmLoop(true)
	ctx := context.Background()
	l.Observe(ctx, winJob(6, "self-hosted", "windows"))
	l.Dispatch(ctx)
	if len(fr.started) != 1 || fr.started[0].JobCPUs != DefaultVMCPUs || fr.started[0].JobMemoryMB != DefaultVMMemoryGiB*1024 {
		t.Fatalf("started %+v", fr.started)
	}
}

// CRSP897: a pull request and a job with missing facts get no write.
func TestWindowsJobTrust(t *testing.T) {
	l, fr, rt := vmLoop(true)
	ctx := context.Background()
	pr := winJob(7, "windows")
	pr.Event = "pull_request"
	l.Observe(ctx, pr)
	l.Dispatch(ctx)
	rt.def = ""
	l.Observe(ctx, winJob(8, "windows"))
	l.Dispatch(ctx)
	if len(fr.started) != 2 || fr.started[0].CacheTrust != "untrusted" || fr.started[1].CacheTrust != "" {
		t.Fatalf("started %+v", fr.started)
	}
}

// CRSP894: the feature is off for a repository that did not turn it on; no VM
// request is made and nothing else changes.
func TestWindowsJobOffStartsNoVM(t *testing.T) {
	l, fr, _ := vmLoop(false)
	ctx := context.Background()
	l.Observe(ctx, winJob(9, "self-hosted", "windows"))
	l.Dispatch(ctx)
	if len(fr.started) != 0 {
		t.Fatalf("started %+v", fr.started)
	}
}

// CRSP894: with no route set at all the loop is as it was.
func TestWindowsJobNoRoute(t *testing.T) {
	l, fr, _ := newLoop(2)
	ctx := context.Background()
	l.Observe(ctx, winJob(10, "self-hosted", "windows"))
	l.Dispatch(ctx)
	if len(fr.started) != 0 {
		t.Fatalf("started %+v", fr.started)
	}
}

// CRSP894: a size above the machine, no machine and a full machine each keep
// the job queued with a reason; a wait from the backend is no failed try.
func TestWindowsJobWaits(t *testing.T) {
	l, fr, rt := vmLoop(true)
	ctx := context.Background()
	l.Observe(ctx, winJob(11, "windows", "cpu=64"))
	l.Dispatch(ctx)
	rt.host, rt.why = WindowsHost{}, "the Windows machine is off"
	l.Observe(ctx, winJob(12, "windows"))
	l.Dispatch(ctx)
	if len(fr.started) != 0 {
		t.Fatalf("started %+v", fr.started)
	}
	rt.host, rt.why = WindowsHost{MachineID: "w1", CPUs: 16, MemoryGiB: 64, MaxVMs: 1}, ""
	fr.failNext = errors.New("waiting: disk_low: 3 GiB free")
	l.Dispatch(ctx)
	if len(fr.started) != 0 || l.isBlocked(12) {
		t.Fatalf("a wait counted as failed: %+v", fr.started)
	}
	l.mu.Lock()
	l.pending[12].nextTry = time.Time{}
	l.mu.Unlock()
	l.Dispatch(ctx)
	if len(fr.started) != 1 {
		t.Fatalf("job did not start after the wait: %+v", fr.started)
	}
	// MaxVMs 1 now full for the other queued job.
	l.Dispatch(ctx)
	if len(fr.started) != 1 {
		t.Fatalf("second VM started beyond MaxVMs: %d", len(fr.started))
	}
}

func TestIsWindowsJob(t *testing.T) {
	if !IsWindowsJob([]string{"self-hosted", "Windows"}) || !IsWindowsJob([]string{"windows-latest"}) || IsWindowsJob([]string{"linux"}) {
		t.Fatal("wrong")
	}
	_ = github.Job{}
}
