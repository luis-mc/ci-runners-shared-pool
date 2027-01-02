package runnerjob

import (
	"errors"
	"strings"
	"testing"
)

type fakeSys struct {
	pid       uint32
	anyJob    bool
	ownJob    bool
	readErr   error
	assignErr error
	assigned  []string
	limit     Limit
	limitErr  error
}

func (f *fakeSys) ServicePID(string) (uint32, error)         { return f.pid, nil }
func (f *fakeSys) InJobs(uint32, string) (bool, bool, error) { return f.anyJob, f.ownJob, f.readErr }
func (f *fakeSys) Assign(name string, _ uint32) error {
	f.assigned = append(f.assigned, name)
	return f.assignErr
}

func (f *fakeSys) ForeignLimit(uint32) (Limit, error) { return f.limit, f.limitErr }

func TestJobNameIsStableAndSafe(t *testing.T) {
	if got := JobName("actions.runner.box 1"); got != "crsp-runner-actions.runner.box-1" {
		t.Fatalf("got %q", got)
	}
	if JobName("") != "crsp-runner-service" {
		t.Fatal("name not stable")
	}
	if !strings.HasPrefix(JobName("x/y\\z"), Prefix) || strings.ContainsAny(JobName("x/y\\z"), `/\`) {
		t.Fatal("unsafe name")
	}
}

func TestClassify(t *testing.T) {
	cases := []struct {
		any, own bool
		want     Verdict
	}{{false, false, Free}, {true, true, Own}, {true, false, Foreign}, {false, true, Own}}
	for _, c := range cases {
		if got := Classify(c.any, c.own); got != c.want {
			t.Errorf("Classify(%v,%v)=%v want %v", c.any, c.own, got, c.want)
		}
	}
}

func TestPassPutsFreeProcessInOwnJob(t *testing.T) {
	f := &fakeSys{pid: 7}
	k := &Keeper{Sys: f}
	r := k.Pass([]Service{{Name: "svc", Running: true}})
	if len(r) != 1 || r[0].Verdict != Free || r[0].Stuck || len(f.assigned) != 1 || f.assigned[0] != "crsp-runner-svc" {
		t.Fatalf("%+v %v", r, f.assigned)
	}
}

func TestPassSkipsStoppedService(t *testing.T) {
	f := &fakeSys{pid: 7}
	if r := (&Keeper{Sys: f}).Pass([]Service{{Name: "svc"}}); len(r) != 0 || len(f.assigned) != 0 {
		t.Fatalf("%+v", r)
	}
}

func TestPassReportsForeignJobAsStuck(t *testing.T) {
	f := &fakeSys{pid: 7, anyJob: true, assignErr: errors.New("access denied")}
	r := (&Keeper{Sys: f}).Pass([]Service{{Name: "svc", Running: true}})
	if !r[0].Stuck || r[0].Verdict != Foreign {
		t.Fatalf("%+v", r)
	}
}

func TestFailedAssignIsLoggedOnceNotInALoop(t *testing.T) {
	f := &fakeSys{pid: 7, assignErr: errors.New("access denied")}
	var lines []string
	k := &Keeper{Sys: f, Log: func(m string) { lines = append(lines, m) }}
	for range 5 {
		k.Pass([]Service{{Name: "svc", Running: true}})
	}
	if len(lines) != 1 {
		t.Fatalf("want 1 line, got %d: %v", len(lines), lines)
	}
	// Seen well, then broken again: the line comes back once.
	f.assignErr, f.anyJob, f.ownJob = nil, true, true
	k.Pass([]Service{{Name: "svc", Running: true}})
	f.assignErr, f.anyJob, f.ownJob = errors.New("access denied"), false, false
	k.Pass([]Service{{Name: "svc", Running: true}})
	k.Pass([]Service{{Name: "svc", Running: true}})
	if len(lines) != 2 {
		t.Fatalf("want 2 lines, got %d: %v", len(lines), lines)
	}
}

func TestStuckIsLoggedOnce(t *testing.T) {
	f := &fakeSys{pid: 7, anyJob: true}
	n := 0
	k := &Keeper{Sys: f, Log: func(string) { n++ }}
	for range 4 {
		k.Pass([]Service{{Name: "svc", Running: true}})
	}
	if n != 1 {
		t.Fatalf("logged %d times", n)
	}
}

func TestReadErrorIsReportedAndLoggedOnce(t *testing.T) {
	f := &fakeSys{pid: 7, readErr: errors.New("denied")}
	n := 0
	k := &Keeper{Sys: f, Log: func(string) { n++ }}
	var r []Result
	for range 3 {
		r = k.Pass([]Service{{Name: "svc", Running: true}})
	}
	if r[0].Err == "" || r[0].Stuck || n != 1 {
		t.Fatalf("%+v n=%d", r, n)
	}
}

func TestForeignJobWithNoLimitIsNotStuck(t *testing.T) {
	f := &fakeSys{pid: 7, anyJob: true, assignErr: errors.New("access denied"), limit: Limit{Known: true}}
	n := 0
	r := (&Keeper{Sys: f, Log: func(string) { n++ }}).Pass([]Service{{Name: "svc", Running: true}})
	if r[0].Stuck || r[0].Verdict != Foreign || n != 0 {
		t.Fatalf("%+v logged %d", r, n)
	}
}

func TestForeignJobWithFullCPURateIsNotStuck(t *testing.T) {
	f := &fakeSys{pid: 7, anyJob: true, limit: Limit{Known: true, CPUPct: 100}}
	if r := (&Keeper{Sys: f}).Pass([]Service{{Name: "svc", Running: true}}); r[0].Stuck {
		t.Fatalf("%+v", r)
	}
}

func TestForeignJobWithCPULimitIsStuckWithThePercent(t *testing.T) {
	f := &fakeSys{pid: 7, anyJob: true, limit: Limit{Known: true, CPUPct: 25}}
	var lines []string
	r := (&Keeper{Sys: f, Log: func(m string) { lines = append(lines, m) }}).Pass([]Service{{Name: "svc", Running: true}})
	if !r[0].Stuck || r[0].Limit.CPUPct != 25 || len(lines) != 1 || !strings.Contains(lines[0], "CPU 25%") {
		t.Fatalf("%+v %v", r, lines)
	}
}

func TestForeignJobWithTimeLimitIsStuck(t *testing.T) {
	f := &fakeSys{pid: 7, anyJob: true, limit: Limit{Known: true, Time: true}}
	r := (&Keeper{Sys: f}).Pass([]Service{{Name: "svc", Running: true}})
	if !r[0].Stuck || !r[0].Limit.Time {
		t.Fatalf("%+v", r)
	}
}

func TestForeignJobThatCannotBeReadStaysStuck(t *testing.T) {
	f := &fakeSys{pid: 7, anyJob: true, limitErr: errors.New("denied"), limit: Limit{Known: true}}
	r := (&Keeper{Sys: f}).Pass([]Service{{Name: "svc", Running: true}})
	if !r[0].Stuck || r[0].Limit.Known {
		t.Fatalf("%+v", r)
	}
}

// OPS149: a foreign job that allows no breakaway locks git out of its own job: the service is stuck.
func TestForeignJobWithoutBreakawayIsStuck(t *testing.T) {
	f := &fakeSys{pid: 7, anyJob: true, limit: Limit{Known: true, Locked: true}}
	var lines []string
	r := (&Keeper{Sys: f, Log: func(m string) { lines = append(lines, m) }}).Pass([]Service{{Name: "svc", Running: true}})
	if !r[0].Stuck || r[0].PID != 7 || len(lines) != 1 || !strings.Contains(lines[0], "no breakaway") {
		t.Fatalf("%+v %v", r, lines)
	}
}

// OPS149: a foreign job that allows breakaway and limits nothing is still not stuck (CRSP868).
func TestForeignJobWithBreakawayAndNoLimitIsNotStuck(t *testing.T) {
	f := &fakeSys{pid: 7, anyJob: true, limit: Limit{Known: true}}
	if r := (&Keeper{Sys: f}).Pass([]Service{{Name: "svc", Running: true}}); r[0].Stuck {
		t.Fatalf("%+v", r)
	}
}

func TestHarmful(t *testing.T) {
	if (Limit{}).Harmful() || !(Limit{Locked: true}).Harmful() || !(Limit{CPUPct: 50}).Harmful() || (Limit{Locked: false, CPUPct: 100}).Harmful() {
		t.Fatal("harmful")
	}
}

func TestLimited(t *testing.T) {
	cases := []struct {
		l    Limit
		want bool
	}{{Limit{}, false}, {Limit{CPUPct: 100}, false}, {Limit{CPUPct: 99}, true}, {Limit{Time: true}, true}}
	for _, c := range cases {
		if got := c.l.Limited(); got != c.want {
			t.Errorf("%+v limited %v want %v", c.l, got, c.want)
		}
	}
}
