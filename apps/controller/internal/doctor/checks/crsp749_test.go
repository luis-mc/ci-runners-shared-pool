package checks

import (
	"context"
	"errors"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/doctor"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/github"
)

// ghx is the fake GitHub with deliveries and open jobs, for the CRSP749 checks.
type ghx struct {
	*gh
	deliveries []github.HookDelivery
	delErr     error
	jobs       []github.Job
	jobsErr    error
}

func (g ghx) ListHookDeliveries(context.Context) ([]github.HookDelivery, error) {
	return g.deliveries, g.delErr
}

func (g ghx) ListOpenJobs(context.Context, int64, string, string) ([]github.Job, error) {
	return g.jobs, g.jobsErr
}

func TestGithubWebhookLate(t *testing.T) {
	at := func(d time.Duration) []github.HookDelivery {
		return []github.HookDelivery{{DeliveredAt: now.Add(-d), StatusCode: 200}}
	}
	open := []github.Job{{Status: "queued"}}
	cases := []struct {
		name string
		g    ghx
		want doctor.Severity
	}{
		{"recent", ghx{gh: newGH(), deliveries: at(10 * time.Minute)}, doctor.OK},
		{"late with open jobs", ghx{gh: newGH(), deliveries: at(3 * time.Hour), jobs: open}, doctor.Warn},
		{"late and no jobs", ghx{gh: newGH(), deliveries: at(3 * time.Hour)}, doctor.OK},
		{"none on record", ghx{gh: newGH()}, doctor.Skip},
		{"list fails", ghx{gh: newGH(), delErr: github.ErrUnavailable}, doctor.Skip},
		{"jobs unreadable", ghx{gh: newGH(), deliveries: at(3 * time.Hour), jobsErr: github.ErrUnavailable}, doctor.Skip},
	}
	for _, c := range cases {
		env := doctor.Env{GitHub: c.g, Fleet: &fleet{repos: []doctor.Repository{repo(1, "o/r", nil)}}}
		fs := run(t, env, "github.webhook_late")
		if len(fs) != 1 || fs[0].Severity != c.want {
			t.Errorf("%s: %+v", c.name, fs)
		}
	}
	if fs := run(t, doctor.Env{Fleet: &fleet{}}, "github.webhook_late"); len(fs) != 1 || fs[0].Severity != doctor.Skip {
		t.Errorf("no GitHub: %+v", fs)
	}
}

func TestAssignUnservable(t *testing.T) {
	mac := github.Job{Status: "queued", Labels: []string{"self-hosted", "macOS"}}
	cases := []struct {
		name     string
		machines []doctor.Machine
		jobs     []github.Job
		err      error
		want     []doctor.Severity
	}{
		{"mac jobs without a mac", []doctor.Machine{{ID: "a", OS: "linux"}}, []github.Job{mac, mac}, nil, []doctor.Severity{doctor.Warn}},
		{"mac present", []doctor.Machine{{ID: "a", OS: "darwin"}}, []github.Job{mac}, nil, nil},
		{"hosted job ignored", []doctor.Machine{{ID: "a", OS: "linux"}}, []github.Job{{Status: "queued", Labels: []string{"ubuntu-latest"}}}, nil, nil},
		{"running job ignored", []doctor.Machine{{ID: "a", OS: "linux"}}, []github.Job{{Status: "in_progress", Labels: []string{"self-hosted", "macOS"}}}, nil, nil},
		{"removing machine does not count", []doctor.Machine{{ID: "a", OS: "macos", State: "removing"}}, []github.Job{mac}, nil, []doctor.Severity{doctor.Warn}},
		{"jobs unreadable", nil, nil, github.ErrUnavailable, []doctor.Severity{doctor.Skip}},
	}
	for _, c := range cases {
		env := doctor.Env{GitHub: ghx{gh: newGH(), jobs: c.jobs, jobsErr: c.err}, Fleet: &fleet{machines: c.machines, repos: []doctor.Repository{repo(1, "o/r", nil)}}}
		fs := run(t, env, "assign.unservable")
		if len(fs) != len(c.want) {
			t.Errorf("%s: %+v", c.name, fs)
			continue
		}
		for i, f := range fs {
			if f.Severity != c.want[i] {
				t.Errorf("%s: %+v", c.name, f)
			}
		}
	}
}

func TestMachineCPUCap(t *testing.T) {
	on := func(c *doctor.CPUCap) doctor.Machine {
		return doctor.Machine{ID: "m", Name: "box", OS: "windows", Online: true, LastSeen: now, CPUCap: c}
	}
	off := on(nil)
	off.Online = false
	cases := []struct {
		name string
		m    doctor.Machine
		want doctor.Severity
	}{
		{"applied", on(&doctor.CPUCap{WantedPct: 50, AppliedPct: 50, State: "applied"}), doctor.OK},
		{"failed", on(&doctor.CPUCap{WantedPct: 50, State: "failed", Detail: "Windows refused."}), doctor.Warn},
		{"not supported", on(&doctor.CPUCap{State: "not_supported", Detail: "No cap on macOS."}), doctor.Info},
		{"no report", on(nil), doctor.Skip},
		{"offline", off, doctor.Skip},
	}
	for _, c := range cases {
		fs := run(t, doctor.Env{Fleet: &fleet{machines: []doctor.Machine{c.m}}}, "machine.cpucap")
		if len(fs) != 1 || fs[0].Severity != c.want {
			t.Errorf("%s: %+v", c.name, fs)
		}
		if c.want == doctor.Warn && (fs[0].Fix.What == "" || fs[0].Fix.Target != "box") {
			t.Errorf("%s: fix fields %+v", c.name, fs[0].Fix)
		}
	}
}

func TestGithubRepoPermission(t *testing.T) {
	cases := []struct {
		name string
		err  error
		want doctor.Severity
	}{
		{"readable", nil, doctor.OK},
		{"forbidden", github.ErrForbidden, doctor.Fail},
		{"not shared", github.ErrNotFound, doctor.Fail},
		{"github down", errors.New("boom"), doctor.Skip},
	}
	for _, c := range cases {
		g := newGH()
		g.varsErr = c.err
		fs := run(t, doctor.Env{GitHub: g, Fleet: &fleet{repos: []doctor.Repository{repo(1, "o/r", nil)}}}, "github.app.repo_permission")
		if len(fs) != 1 || fs[0].Severity != c.want {
			t.Errorf("%s: %+v", c.name, fs)
		}
		if c.want == doctor.Fail && fs[0].Fix.Target != "o/r" {
			t.Errorf("%s: target %+v", c.name, fs[0].Fix)
		}
	}
}
