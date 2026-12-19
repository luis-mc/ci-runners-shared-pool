package api

import (
	"context"
	"encoding/json"
	"strings"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api/gen"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/machines"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/repos"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/routing"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runners"
)

// turnOnMachinesFake answers List and Get from fixed views; every other machines operation is not used here.
type turnOnMachinesFake struct {
	MachinesService
	views []machines.View
}

func (f turnOnMachinesFake) List(context.Context) ([]machines.View, error) { return f.views, nil }
func (f turnOnMachinesFake) Get(_ context.Context, id string) (machines.View, error) {
	for _, v := range f.views {
		if v.Machine.ID == id {
			return v, nil
		}
	}
	return machines.View{}, machines.ErrNotFound
}

func turnOnView(id, name, os string, cores int, gib int64, controller bool) machines.View {
	m := machines.Machine{ID: id, Name: name, OS: os, Arch: "x64", State: "active", Online: true, IsController: controller}
	m.Facts.Cores, m.Facts.MemoryBytes = cores, gib<<30
	return machines.View{Machine: m, Settings: machines.DefaultSettings()}
}

// LOOK433 (port T7): the placement reads join_state and kvm from the machines API answer.
func TestPlaceMachinesReadsJoinStateAndKVM(t *testing.T) {
	joining, ready := gen.MachineJoinStateJoining, gen.MachineJoinStateReady
	yes := true
	cores, mem := 16, int64(64)<<30
	linux := gen.OSLinux
	ms := []gen.Machine{
		{Id: "a", Name: "old", Os: gen.OSLinux, Settings: gen.MachineSettings{BudgetCpuPct: 50, BudgetMemoryPct: 50, JobSlots: 3},
			Facts: &gen.MachineFacts{Cores: &cores, MemoryBytes: &mem}},
		{Id: "b", Name: "new", Os: gen.OSLinux, JoinState: &joining, Kvm: &yes},
		{Id: "c", Name: "pc", Os: gen.OSWindows, JoinState: &ready, IsController: true, ContainerOs: &linux},
		{Id: "d", Name: "win", Os: gen.OSWindows},
		{Id: "e", Name: "office", Os: gen.OSWindows, Desktop: &yes},
	}
	got := placeMachines(ms, map[string]int{"d": 1}, map[string]bool{"a": false})
	if !got[0].Ready || got[0].LinuxContainers || got[0].Budget.CPUs != 8 || got[0].Whole.GB != 64 || got[0].Slots != 3 {
		t.Errorf("a (no join_state reads ready, switch off): %+v", got[0])
	}
	if got[1].Ready || !got[1].KVM || !got[1].LinuxContainers {
		t.Errorf("b (joining, KVM): %+v", got[1])
	}
	if !got[2].Ready || !got[2].Desktop || !got[2].LinuxContainers {
		t.Errorf("c (This PC, Linux containers in WSL2): %+v", got[2])
	}
	if got[3].Desktop || !got[4].Desktop {
		t.Errorf("d is CI-only, e is a marked desktop PC (LOOK443): %+v %+v", got[3], got[4])
	}
	if got[3].LinuxContainers || got[3].KeptRunners != 1 {
		t.Errorf("d (Windows, one runner): %+v", got[3])
	}
	// A line of a machine not Ready says ready false and names its interim machine (D808).
	it := reviewItem(routing.ReviewItem{ID: "linux:b", Kind: routing.KindLinux, Jobs: 2, NotReady: true,
		Machine: &routing.MachineRef{ID: "b", Name: "new"}, Interim: &routing.MachineRef{ID: "c", Name: "pc"},
		Sizes: []routing.SizeJobs{{Size: "small", Jobs: 2}}, UpTo: 2})
	b, _ := json.Marshal(it)
	for _, want := range []string{`"ready":false`, `"interim_machine":{"id":"c","name":"pc"}`, `"up_to":2`, `"sizes":[{"jobs":2,"size":"small"}]`} {
		if !strings.Contains(string(b), want) {
			t.Errorf("item %s lacks %s", b, want)
		}
	}
	if b, _ := json.Marshal(reviewItem(routing.ReviewItem{ID: "linux:a", Kind: routing.KindLinux, Machine: &routing.MachineRef{ID: "a"}})); strings.Contains(string(b), "ready") {
		t.Errorf("a Ready line has no ready field: %s", b)
	}
}

// LOOK433 (port T7): the Review of Turn on over the API: Linux jobs on the CI-only machine before This PC, the
// Windows jobs on a new runner of the Windows machine, the spare Ready machine, and choices merged.
func TestPoolReviewAPI(t *testing.T) {
	views := []machines.View{
		turnOnView("pc", "This PC", "linux", 8, 32, true),
		turnOnView("srv", "linuxsrv", "linux", 16, 64, false),
		turnOnView("win", "winbuild", "windows", 16, 32, false),
	}
	state := &runners.TurnOnState{}
	h := newHarnessWith(t, nil, func(_ *repos.Config, o *Options) {
		o.TurnOn = state
		o.Machines = turnOnMachinesFake{views: views}
	})
	owner, csrf := h.setup(1, "alice")
	hdr := map[string]string{"X-CSRF-Token": csrf}
	h.fake.AddInstall(10, "alice", "User", 1)
	h.fake.AddRepo(100, 10, "alice", "app", true, 1)
	h.fake.SetWorkflow("alice/app", ".github/workflows/ci.yml",
		"jobs:\n  build:\n    runs-on: [self-hosted, linux]\n    steps: [{run: make}]\n  win:\n    runs-on: [self-hosted, windows]\n    steps: [{run: make}]\n")
	_, _ = h.do("GET", "/api/v1/github/repositories", nil, owner, nil)
	if res, b := h.do("POST", "/api/v1/repositories/100/needs/scan", nil, owner, hdr); res.StatusCode != 200 {
		t.Fatalf("scan: %d %s", res.StatusCode, b)
	}
	res, b := h.do("GET", "/api/v1/repositories/100/pool-review", nil, owner, nil)
	if res.StatusCode != 200 {
		t.Fatalf("review: %d %s", res.StatusCode, b)
	}
	var got gen.PoolReview
	if err := json.Unmarshal(b, &got); err != nil {
		t.Fatal(err)
	}
	if got.FullName != "alice/app" || got.Spare == nil || len(got.Spare.Machines) != 1 || got.Spare.Machines[0].Id != "pc" {
		t.Fatalf("review: %s", b)
	}
	kinds := map[string]gen.PoolReviewItem{}
	for _, it := range got.Items {
		kinds[it.Id] = it
	}
	if it, ok := kinds["linux:srv"]; !ok || it.Jobs != 1 || it.Ready != nil {
		t.Errorf("linux line on the CI-only machine: %s", b)
	}
	if it, ok := kinds["windows"]; !ok || it.Kind != gen.PoolReviewItemKindKeptReady || it.New == nil || !*it.New || it.Machine.Id != "win" {
		t.Errorf("windows line: %s", b)
	}
	// The choices are merged into those kept so far.
	_, _ = h.do("PUT", "/api/v1/repositories/100/pool-review/choices", json.RawMessage(`{"ticked":{"a":true}}`), owner, hdr)
	res, b = h.do("PUT", "/api/v1/repositories/100/pool-review/choices", json.RawMessage(`{"machine":{"windows":"win"}}`), owner, hdr)
	if res.StatusCode != 200 || !strings.Contains(string(b), `"ticked":{"a":true}`) || !strings.Contains(string(b), `"machine":{"windows":"win"}`) {
		t.Fatalf("choices: %d %s", res.StatusCode, b)
	}
	if res, _ := h.do("GET", "/api/v1/repositories/999/pool-review", nil, owner, nil); res.StatusCode != 404 {
		t.Fatalf("an unknown repository: %d", res.StatusCode)
	}
	// Turn on plans the Windows runner as a step; its apply records the machine for when it is Ready.
	res, b = h.do("POST", "/api/v1/repository-plans", json.RawMessage(`{"changes":[{"repository_id":100,"pool":"on"}]}`), owner, hdr)
	if res.StatusCode != 201 && res.StatusCode != 200 {
		t.Fatalf("plan: %d %s", res.StatusCode, b)
	}
	if !strings.Contains(string(b), `"action":"add_runner"`) || !strings.Contains(string(b), "Set up a Windows runner on winbuild, sized by crsp") {
		t.Fatalf("plan steps: %s", b)
	}
}
