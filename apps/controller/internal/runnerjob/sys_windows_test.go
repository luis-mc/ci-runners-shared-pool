//go:build windows

package runnerjob

import (
	"os"
	"os/exec"
	"strconv"
	"testing"
	"unsafe"

	"golang.org/x/sys/windows"
)

func newJob(t *testing.T, name string) windows.Handle {
	t.Helper()
	var n *uint16
	if name != "" {
		n, _ = windows.UTF16PtrFromString(name)
	}
	h, err := windows.CreateJobObject(nil, n)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = windows.CloseHandle(h) })
	return h
}

const breakaway = windows.JOB_OBJECT_LIMIT_BREAKAWAY_OK | windows.JOB_OBJECT_LIMIT_SILENT_BREAKAWAY_OK

// OPS149: the job of a runner service lets a child leave it, and never ends the runner when its handle closes.
func TestNamedJobAllowsBreakawayAndNeverKillsOnClose(t *testing.T) {
	name := "crsp-runner-test-" + strconv.Itoa(os.Getpid())
	o := &OSSys{}
	h, err := o.job(name)
	if err != nil {
		t.Fatal(err)
	}
	flags, err := JobFlags(h)
	if err != nil {
		t.Fatal(err)
	}
	if flags&breakaway != breakaway || flags&windows.JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE != 0 {
		t.Fatalf("flags %#x", flags)
	}
}

// OPS149: a job an older crsp made (no flags, same name, kept alive by its process) gets the flags on the next open.
func TestOldNamedJobGetsTheFlagsWhenOpenedAgain(t *testing.T) {
	name := "crsp-runner-old-" + strconv.Itoa(os.Getpid())
	old := newJob(t, name)
	if f, _ := JobFlags(old); f&breakaway != 0 {
		t.Fatalf("a new job has no breakaway flags: %#x", f)
	}
	if _, err := (&OSSys{}).job(name); err != nil {
		t.Fatal(err)
	}
	if f, _ := JobFlags(old); f&breakaway != breakaway {
		t.Fatalf("the old job was not changed: %#x", f)
	}
}

// OPS149: the breakaway flags keep the limits a job already has (the memory cap of memcap).
func TestAllowBreakawayKeepsOtherLimits(t *testing.T) {
	h := newJob(t, "")
	var info windows.JOBOBJECT_EXTENDED_LIMIT_INFORMATION
	info.BasicLimitInformation.LimitFlags = windows.JOB_OBJECT_LIMIT_JOB_MEMORY | windows.JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE
	info.JobMemoryLimit = 1 << 30
	if _, err := windows.SetInformationJobObject(h, windows.JobObjectExtendedLimitInformation, uintptr(unsafe.Pointer(&info)), uint32(unsafe.Sizeof(info))); err != nil {
		t.Fatal(err)
	}
	if err := AllowBreakaway(h, false); err != nil {
		t.Fatal(err)
	}
	var got windows.JOBOBJECT_EXTENDED_LIMIT_INFORMATION
	if err := windows.QueryInformationJobObject(h, windows.JobObjectExtendedLimitInformation, uintptr(unsafe.Pointer(&got)), uint32(unsafe.Sizeof(got)), nil); err != nil {
		t.Fatal(err)
	}
	f := got.BasicLimitInformation.LimitFlags
	want := uint32(windows.JOB_OBJECT_LIMIT_JOB_MEMORY | windows.JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE | windows.JOB_OBJECT_LIMIT_BREAKAWAY_OK)
	if f != want || got.JobMemoryLimit != 1<<30 {
		t.Fatalf("flags %#x want %#x, memory %d", f, want, got.JobMemoryLimit)
	}
}

// OPS149: readJobLimit says Locked for a job with no breakaway flag, and not for one with it.
func TestReadJobLimitSaysLockedWithoutBreakaway(t *testing.T) {
	h := newJob(t, "")
	l, err := readJobLimit(h)
	if err != nil || !l.Locked {
		t.Fatalf("%+v %v", l, err)
	}
	if err := AllowBreakaway(h, false); err != nil {
		t.Fatal(err)
	}
	if l, err = readJobLimit(h); err != nil || l.Locked {
		t.Fatalf("%+v %v", l, err)
	}
}

// OPS149: a child of the runner service, once in the named job, can still be put in a job of its own, which is
// what git does at its first call. The test stands in for git: it assigns the child to a new job.
func TestChildInTheNamedJobCanJoinAJobOfItsOwn(t *testing.T) {
	cmd := exec.CommandContext(t.Context(), "ping", "-n", "30", "127.0.0.1")
	if err := cmd.Start(); err != nil {
		t.Skip("no ping to make a child: ", err)
	}
	defer func() { _ = cmd.Process.Kill(); _ = cmd.Wait() }()
	o := &OSSys{}
	name := "crsp-runner-child-" + strconv.Itoa(os.Getpid())
	if err := o.Assign(name, uint32(cmd.Process.Pid)); err != nil { //nolint:gosec // a pid is small
		t.Skip("the test machine does not let this child join a nested job: ", err)
	}
	p, err := windows.OpenProcess(windows.PROCESS_SET_QUOTA|windows.PROCESS_TERMINATE, false, uint32(cmd.Process.Pid)) //nolint:gosec // a pid is small
	if err != nil {
		t.Fatal(err)
	}
	defer func() { _ = windows.CloseHandle(p) }()
	own := newJob(t, "")
	if err := windows.AssignProcessToJobObject(own, p); err != nil {
		t.Fatalf("the child cannot start a job of its own (the error git shows): %v", err)
	}
}
