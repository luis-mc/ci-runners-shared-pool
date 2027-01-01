package hypervvm_test

import (
	"context"
	"errors"
	"net/netip"
	"strings"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend/hypervvm"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend/hypervvm/fakedriver"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend/hypervvm/vmguest"
)

const jit = "jit-config-must-not-leak"

func newCore(d *fakedriver.Driver) *hypervvm.Core {
	return &hypervvm.Core{Driver: d, Owner: "agent-1", Dir: "D:/crsp/vm", Switch: "crsp-nat",
		DialPoll: time.Millisecond, Sleep: func(context.Context, time.Duration) error { return nil }}
}

func launch(id string) hypervvm.Launch {
	return hypervvm.Launch{JobID: id, Parent: "D:/crsp/image/win.vhdx", Size: hypervvm.Size{CPUs: 4, MemoryMB: 8192}, JITConfig: jit,
		Fence: hypervvm.FenceSpec{Allowed: []netip.AddrPort{netip.MustParseAddrPort("192.168.1.10:8443")},
			HostAddr: netip.MustParseAddr("172.30.0.1"), HostPorts: []uint16{8443}}}
}

// R5.16: clone, boot, run, stop: one job runs through every driver step in order.
func TestStartRunsJobAndCloseCleansUp(t *testing.T) {
	d := fakedriver.New()
	var got vmguest.Job
	d.Handler = func(_ context.Context, j vmguest.Job, log func(string, string)) vmguest.Result {
		got = j
		log("info", "hello from the guest")
		return vmguest.Result{}
	}
	c := newCore(d)
	in, err := c.Start(context.Background(), launch("job-1"))
	if err != nil {
		t.Fatal(err)
	}
	if len(in.Stages) != len(hypervvm.StageOrder) {
		t.Fatalf("stages %v", in.Stages)
	}
	for i, s := range in.Stages {
		if s.Name != hypervvm.StageOrder[i] {
			t.Fatalf("stage %d is %s", i, s.Name)
		}
	}
	var lines []string
	res, err := in.Wait(context.Background(), func(_, m string) { lines = append(lines, m) })
	if err != nil || res.ExitCode != 0 {
		t.Fatalf("%v %+v", err, res)
	}
	if got.JITConfig != jit || got.CPUs != 4 || got.MemoryMB != 8192 {
		t.Fatalf("guest job %+v", got)
	}
	if len(lines) != 1 {
		t.Fatalf("lines %v", lines)
	}
	if err := in.Close(context.Background()); err != nil {
		t.Fatal(err)
	}
	if err := in.Close(context.Background()); err != nil {
		t.Fatalf("second close: %v", err)
	}
	if len(d.VMs()) != 0 || len(d.Disks()) != 0 {
		t.Fatalf("left behind: %v %v", d.VMs(), d.Disks())
	}
}

// R5.163, R6.2: the JIT config reaches only the guest channel, never a driver call.
func TestSecretNeverReachesDriver(t *testing.T) {
	d := fakedriver.New()
	c := newCore(d)
	in, err := c.Start(context.Background(), launch("job-s"))
	if err != nil {
		t.Fatal(err)
	}
	_, _ = in.Wait(context.Background(), nil)
	_ = in.Close(context.Background())
	for _, s := range append(d.Seen, d.Events...) {
		if strings.Contains(s, jit) {
			t.Fatalf("secret in driver call %q", s)
		}
	}
}

// R5.163: no fence, no start. A failed fence leaves no VM and no disk.
func TestFenceFailureStopsStartAndCleansUp(t *testing.T) {
	d := fakedriver.New()
	d.Fail["ApplyFence"] = errors.New("firewall rule refused")
	_, err := newCore(d).Start(context.Background(), launch("job-f"))
	if !errors.Is(err, hypervvm.ErrFenceFailed) {
		t.Fatalf("got %v", err)
	}
	for _, e := range d.Events {
		if strings.HasPrefix(e, "Start ") {
			t.Fatalf("VM started without a fence: %v", d.Events)
		}
	}
	if len(d.VMs()) != 0 || len(d.Disks()) != 0 {
		t.Fatalf("left behind: %v %v", d.VMs(), d.Disks())
	}
}

// R5.63: a job with no admitted size never gets a VM the size of the pool.
func TestNoSizeNoVM(t *testing.T) {
	d := fakedriver.New()
	l := launch("job-z")
	l.Size = hypervvm.Size{}
	if _, err := newCore(d).Start(context.Background(), l); err == nil || !strings.Contains(err.Error(), "no admitted size") {
		t.Fatalf("got %v", err)
	}
	if len(d.Events) != 0 {
		t.Fatalf("driver was called: %v", d.Events)
	}
}

func TestBootFailureCleansUp(t *testing.T) {
	d := fakedriver.New()
	d.Fail["Start"] = errors.New("not enough memory")
	if _, err := newCore(d).Start(context.Background(), launch("job-b")); err == nil {
		t.Fatal("want error")
	}
	if len(d.VMs()) != 0 || len(d.Disks()) != 0 {
		t.Fatalf("left behind: %v %v", d.VMs(), d.Disks())
	}
}

func TestGuestServiceNotUpYetIsRetried(t *testing.T) {
	d := fakedriver.New()
	d.DialFailures = 3
	in, err := newCore(d).Start(context.Background(), launch("job-r"))
	if err != nil {
		t.Fatal(err)
	}
	_ = in.Close(context.Background())
}

func TestGuestNeverAnswersTimesOut(t *testing.T) {
	d := fakedriver.New()
	d.DialFailures = 1 << 20
	c := newCore(d)
	now := time.Unix(0, 0)
	c.Now = func() time.Time { now = now.Add(30 * time.Second); return now }
	c.DialTimeout = time.Minute
	_, err := c.Start(context.Background(), launch("job-t"))
	if err == nil || !strings.Contains(err.Error(), "did not answer") {
		t.Fatalf("got %v", err)
	}
	if len(d.VMs()) != 0 || len(d.Disks()) != 0 {
		t.Fatalf("left behind: %v %v", d.VMs(), d.Disks())
	}
}

// R5.160: a guest that names another VM is refused.
func TestWrongGuestRefused(t *testing.T) {
	d := fakedriver.New()
	d.WrongGuestID = true
	_, err := newCore(d).Start(context.Background(), launch("job-w"))
	if !errors.Is(err, vmguest.ErrWrongVM) {
		t.Fatalf("got %v", err)
	}
	if len(d.VMs()) != 0 {
		t.Fatalf("VM left: %v", d.VMs())
	}
}

// Cancel: the undo runs on a cancelled context.
func TestCancelledJobStillCleansUp(t *testing.T) {
	d := fakedriver.New()
	c := newCore(d)
	in, err := c.Start(context.Background(), launch("job-c"))
	if err != nil {
		t.Fatal(err)
	}
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	if err := in.Close(ctx); err != nil {
		t.Fatal(err)
	}
	if len(d.VMs()) != 0 || len(d.Disks()) != 0 {
		t.Fatalf("left behind: %v %v", d.VMs(), d.Disks())
	}
}

// R5.162: the sweep deletes crsp's own unowned VMs and disks, keeps running
// jobs, and never touches a VM crsp did not make or another agent made.
func TestSweepKeepsForeignAndOwned(t *testing.T) {
	d := fakedriver.New()
	c := newCore(d)
	run, err := c.Start(context.Background(), launch("running"))
	if err != nil {
		t.Fatal(err)
	}
	_ = run
	stale, err := c.Start(context.Background(), launch("stale"))
	if err != nil {
		t.Fatal(err)
	}
	_ = stale
	d.AddVM(hypervvm.VMInfo{Ref: hypervvm.VMRef{ID: "f1", Name: "my-dev-box"}, Notes: "mine"})
	d.AddVM(hypervvm.VMInfo{Ref: hypervvm.VMRef{ID: "f2", Name: "crsp-job-other-agent"}, Notes: hypervvm.Notes("agent-2", "x")})
	d.AddVM(hypervvm.VMInfo{Ref: hypervvm.VMRef{ID: "f3", Name: "crsp-job-no-marker"}, Notes: "owner=agent-1"})
	d.AddDisk("D:/crsp/vm/orphan" + hypervvm.DiskSuffix)
	gone, err := c.Sweep(context.Background(), map[string]bool{"running": true})
	if err != nil {
		t.Fatal(err)
	}
	names := strings.Join(gone, ",")
	for _, want := range []string{"crsp-job-stale", "orphan" + hypervvm.DiskSuffix, "stale" + hypervvm.DiskSuffix} {
		if !strings.Contains(names, want) {
			t.Fatalf("sweep %q lacks %q", names, want)
		}
	}
	left := map[string]bool{}
	for _, v := range d.VMs() {
		left[v.Ref.Name] = true
	}
	for _, keep := range []string{"crsp-job-running", "my-dev-box", "crsp-job-other-agent", "crsp-job-no-marker"} {
		if !left[keep] {
			t.Fatalf("sweep deleted %s; left %v", keep, left)
		}
	}
	if left["crsp-job-stale"] {
		t.Fatal("stale VM kept")
	}
}

func TestListShowsOnlyOwn(t *testing.T) {
	d := fakedriver.New()
	c := newCore(d)
	if _, err := c.Start(context.Background(), launch("a")); err != nil {
		t.Fatal(err)
	}
	d.AddVM(hypervvm.VMInfo{Ref: hypervvm.VMRef{ID: "f1", Name: "other"}})
	l, err := c.List(context.Background())
	if err != nil || len(l) != 1 || l[0].Ref.Name != "crsp-job-a" {
		t.Fatalf("%v %v", l, err)
	}
}

// R5.163: the fence blocks every private range, inbound traffic and unlisted host ports,
// and allows only what the pool lists.
func TestBuildFence(t *testing.T) {
	rules := hypervvm.BuildFence(launch("x").Fence)
	if err := hypervvm.CheckFence(rules); err != nil {
		t.Fatal(err)
	}
	if rules[0].Action != hypervvm.Allow || rules[0].Port != 8443 || rules[0].Remote.String() != "192.168.1.10/32" {
		t.Fatalf("first rule %v", rules[0])
	}
	var hostBlock bool
	for _, r := range rules {
		if r.Action == hypervvm.Block && r.Direction == hypervvm.HostInbound {
			hostBlock = true
		}
	}
	if !hostBlock {
		t.Fatal("no block of the other host ports")
	}
}

func TestCheckFenceRefusesOpenRange(t *testing.T) {
	rules := hypervvm.BuildFence(hypervvm.FenceSpec{})
	var cut []hypervvm.FenceRule
	for _, r := range rules {
		if r.Remote.String() != "192.168.0.0/16" {
			cut = append(cut, r)
		}
	}
	if err := hypervvm.CheckFence(cut); !errors.Is(err, hypervvm.ErrFenceFailed) || !strings.Contains(err.Error(), "192.168.0.0/16") {
		t.Fatalf("got %v", err)
	}
	if err := hypervvm.CheckFence(nil); err == nil {
		t.Fatal("empty rules must fail")
	}
}

func TestNotes(t *testing.T) {
	n := hypervvm.Notes("a1", "j1")
	if hypervvm.NotesJob(n) != "j1" || hypervvm.NotesOwner(n) != "a1" {
		t.Fatal(n)
	}
	if hypervvm.SafeName("a/b c..") != "a-b-c--" {
		t.Fatal(hypervvm.SafeName("a/b c.."))
	}
}

// CRSP895: a VM of this agent that still exists means its job still runs; a
// host that cannot be listed drops nothing.
func TestJobRuns(t *testing.T) {
	d := fakedriver.New()
	c := newCore(d)
	in, err := c.Start(context.Background(), launch("job-r"))
	if err != nil {
		t.Fatal(err)
	}
	if !c.JobRuns(context.Background(), "job-r") || c.JobRuns(context.Background(), "job-other") {
		t.Fatal("job presence wrong")
	}
	_ = in.Close(context.Background())
	if c.JobRuns(context.Background(), "job-r") {
		t.Fatal("job runs after close")
	}
	d.Fail["List"] = context.DeadlineExceeded
	if !c.JobRuns(context.Background(), "job-r") {
		t.Fatal("an unreadable host dropped a job")
	}
}
