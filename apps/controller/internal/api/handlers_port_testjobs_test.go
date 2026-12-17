package api

import (
	"context"
	"encoding/json"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/auth"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/github"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/jobsvc"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/machines"
)

type fakeTestGH struct {
	dispatched []string
	run        *github.TestRun
}

func (f *fakeTestGH) DispatchTestJob(_ context.Context, _ int64, owner, repo, ref, machine string) error {
	f.dispatched = append(f.dispatched, owner+"/"+repo+"@"+ref+" on "+machine)
	return nil
}

func (f *fakeTestGH) LatestTestRun(context.Context, int64, string, string, time.Time) (github.TestRun, bool, error) {
	if f.run == nil {
		return github.TestRun{}, false, nil
	}
	return *f.run, true, nil
}

func TestTestJobsUnwiredAnswer501(t *testing.T) { // LOOK434
	SetTestJobs(nil)
	checkPortStubs(t, []portStub{
		{"startTestJobs", "POST", "/api/v1/test-jobs", "admin"},
		{"listTestJobs", "GET", "/api/v1/test-jobs", "user"},
	})
}

func TestStartAndListTestJobs(t *testing.T) { // LOOK434, D800
	h, owner, csrf := grantRepo(t)
	hdr := map[string]string{"X-CSRF-Token": csrf}
	gh := &fakeTestGH{}
	// No Ready machine in this harness: the job fails with the reason, the press still answers 202.
	SetTestJobs(NewTestJobs(h.repos, noMachines{}, gh, nil))
	t.Cleanup(func() { SetTestJobs(nil) })
	res, b := h.do("POST", "/api/v1/test-jobs", map[string]any{"repository_ids": []int64{100}}, owner, hdr)
	if res.StatusCode != 202 {
		t.Fatalf("%d %s", res.StatusCode, b)
	}
	var list struct {
		Items []struct {
			Id           int64  `json:"id"`
			RepositoryId int64  `json:"repository_id"`
			Repo         string `json:"repo"`
			State        string `json:"state"`
		} `json:"items"`
	}
	if err := json.Unmarshal(b, &list); err != nil || len(list.Items) != 1 || list.Items[0].State != "failed" || list.Items[0].RepositoryId != 100 {
		t.Fatalf("%v %s", err, b)
	}
	if res, b = h.do("POST", "/api/v1/test-jobs", map[string]any{"repository_ids": []int64{}}, owner, hdr); res.StatusCode != 400 {
		t.Errorf("empty list: %d %s", res.StatusCode, b)
	}
	res, b = h.do("GET", "/api/v1/test-jobs?repository_ids=100", nil, owner, nil)
	if res.StatusCode != 200 {
		t.Fatalf("%d %s", res.StatusCode, b)
	}
	list.Items = nil
	if err := json.Unmarshal(b, &list); err != nil || len(list.Items) != 1 {
		t.Fatalf("%v %s", err, b)
	}
	if _, b = h.do("GET", "/api/v1/test-jobs?repository_ids=7", nil, owner, nil); string(b) != "{\"items\":[]}\n" && string(b) != "{\"items\":[]}" {
		t.Errorf("other repository: %s", b)
	}
}

func TestTestJobRunsOnPlannedOrFirstReadyMachine(t *testing.T) { // LOOK434, D808
	h, _, _ := grantRepo(t)
	ctx := withPrincipal(context.Background(), auth.Principal{UserID: 1, Login: "alice", Role: auth.RoleOwner})
	gh := &fakeTestGH{}
	list := readyMachines{{id: "a", name: "alpha", ready: false}, {id: "b", name: "beta", ready: true}, {id: "c", name: "gamma", ready: true}}
	ms := readyMachinesSvc{ms: &list}
	svc := NewTestJobs(h.repos, ms, gh, nil)
	if _, err := svc.Start(ctx, []int64{100}); err != nil {
		t.Fatal(err)
	}
	// The planned machine alpha is still joining: the job runs meanwhile on the first Ready one.
	planned := func(context.Context, int64) (string, string, bool) { return "a", "alpha", true }
	svc2 := NewTestJobs(h.repos, ms, gh, planned)
	_, _ = svc2.Start(ctx, []int64{100})
	list[0].ready = true
	planned2 := func(context.Context, int64) (string, string, bool) { return "c", "gamma", true }
	svc3 := NewTestJobs(h.repos, ms, gh, planned2)
	_, _ = svc3.Start(ctx, []int64{100})
	want := []string{"alice/app@main on beta", "alice/app@main on beta", "alice/app@main on gamma"}
	if len(gh.dispatched) != 3 || gh.dispatched[0] != want[0] || gh.dispatched[1] != want[1] || gh.dispatched[2] != want[2] {
		t.Fatalf("%v", gh.dispatched)
	}
	var _ *jobsvc.TestJobs = svc
}

// noMachines and readyMachines answer List only; the test job reads nothing else.
type noMachines struct{ MachinesService }

func (noMachines) List(context.Context) ([]machines.View, error) { return nil, nil }

type fakeMachine struct {
	id, name string
	ready    bool
}
type readyMachines []fakeMachine

type readyMachinesSvc struct {
	MachinesService
	ms *readyMachines
}

func (s readyMachinesSvc) List(context.Context) ([]machines.View, error) {
	var out []machines.View
	for _, m := range *s.ms {
		v := machines.View{}
		v.Machine = machines.Machine{ID: m.id, Name: m.name, State: machines.StateActive, Online: m.ready, Taking: machines.Availability{Taking: m.ready}}
		out = append(out, v)
	}
	return out, nil
}
