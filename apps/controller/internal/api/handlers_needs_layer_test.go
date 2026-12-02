package api

import (
	"context"
	"encoding/json"
	"strings"
	"sync"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api/gen"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/audit"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/needs"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/poollayers"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/repos"
)

// apiAdder is a layer adder that moves a layer to adding.
type apiAdder struct {
	mu    sync.Mutex
	state map[string]string
}

func (a *apiAdder) Status(_ context.Context, layer string, _ []string) (poollayers.Status, error) {
	a.mu.Lock()
	defer a.mu.Unlock()
	st := a.state[layer]
	if st == "" {
		st = needs.LayerOff
	}
	return poollayers.Status{Layer: layer, Route: poollayers.RouteOf(layer).Route, State: st}, nil
}

func (a *apiAdder) Add(_ context.Context, _ audit.Actor, layer string, _ []string) (poollayers.Status, error) {
	a.mu.Lock()
	defer a.mu.Unlock()
	a.state[layer] = needs.LayerAdding
	return poollayers.Status{Layer: layer, Route: poollayers.RouteOf(layer).Route, State: needs.LayerAdding}, nil
}

func (a *apiAdder) Idle(context.Context, []string) (bool, error) { return true, nil }

type apiMode struct{ mode string }

func (m *apiMode) LayersMode(context.Context) (string, error) {
	if m.mode == "" {
		return repos.LayersOffer, nil
	}
	return m.mode, nil
}

func (m *apiMode) SetLayersMode(_ context.Context, _ audit.Actor, mode string) error {
	m.mode = mode
	return nil
}

const layerWorkflow = "jobs:\n  e2e:\n    runs-on: [self-hosted, linux, x64]\n    steps:\n      - run: npx playwright test\n"

// CRSP522: the needs carry the browsers layer need with add_layer and its
// layer; the press adds it and with always sets the mode to automatic; a need
// without a layer answers 409.
func TestAddRepositoryNeedLayerAPI(t *testing.T) {
	h := newHarness(t)
	owner, csrf := h.setup(1, "alice")
	hdr := map[string]string{"X-CSRF-Token": csrf}
	h.fake.AddInstall(10, "alice", "User", 1)
	h.fake.AddRepo(100, 10, "alice", "app", true, 1)
	h.fake.SetWorkflow("alice/app", ".github/workflows/e2e.yml", layerWorkflow)
	h.repos.SetNeedsPool(homeNeedsPool{})
	h.repos.SetLayerAdder(&apiAdder{state: map[string]string{}})
	mode := &apiMode{}
	h.repos.SetLayersMode(mode)
	_, _ = h.do("GET", "/api/v1/github/repositories", nil, owner, nil)

	res, b := h.do("POST", "/api/v1/repositories/100/needs/scan", nil, owner, hdr)
	if res.StatusCode != 200 {
		t.Fatalf("scan: %d %s", res.StatusCode, b)
	}
	var got gen.RepositoryNeeds
	if err := json.Unmarshal(b, &got); err != nil {
		t.Fatal(err)
	}
	var layerID, otherID string
	for _, it := range got.Items {
		if it.Layer != nil {
			layerID = it.Id
			if it.Action != gen.RepositoryNeedActionAddLayer || it.Layer.Id != "browsers" || it.Layer.Route != "files" || it.Layer.State != "off" ||
				it.Layer.Title != "Browsers for Playwright" || len(it.Layer.DetectedBy) != 1 {
				t.Fatalf("layer need: %s", b)
			}
		} else {
			otherID = it.Id
		}
	}
	if layerID == "" || otherID == "" {
		t.Fatalf("needs: %s", b)
	}
	if res, b := h.do("POST", "/api/v1/repositories/100/needs/"+otherID+"/add-layer", nil, owner, hdr); res.StatusCode != 409 {
		t.Errorf("not a layer need: %d %s", res.StatusCode, b)
	}
	res, b = h.do("POST", "/api/v1/repositories/100/needs/"+layerID+"/add-layer", map[string]any{"always": true}, owner, hdr)
	if res.StatusCode != 200 {
		t.Fatalf("add: %d %s", res.StatusCode, b)
	}
	for _, want := range []string{`"outcome":"adding"`, `"mode":"automatic"`, `"state":"adding"`} {
		if !strings.Contains(string(b), want) {
			t.Errorf("answer lacks %s: %s", want, b)
		}
	}
	if mode.mode != repos.LayersAutomatic {
		t.Errorf("mode = %q", mode.mode)
	}
}

// A queued job of a repository whose layer need is open waits with
// missing_layer and wait_layer; another job of the repository does not.
func TestQueuedJobWaitsForMissingLayer(t *testing.T) {
	h := newHarness(t)
	owner, csrf := h.setup(1, "alice")
	h.fake.AddInstall(10, "alice", "User", 1)
	h.fake.AddRepo(100, 10, "alice", "app", true, 1)
	h.fake.SetWorkflow("alice/app", ".github/workflows/e2e.yml", layerWorkflow)
	h.repos.SetNeedsPool(homeNeedsPool{})
	_, _ = h.do("GET", "/api/v1/github/repositories", nil, owner, nil)
	if res, b := h.do("POST", "/api/v1/repositories/100/needs/scan", nil, owner, map[string]string{"X-CSRF-Token": csrf}); res.StatusCode != 200 {
		t.Fatalf("scan: %d %s", res.StatusCode, b)
	}
	s := &server{opts: Options{GitHub: &GitHubArea{Repos: h.repos}}}
	repo := int64(100)
	wf := ".github/workflows/e2e.yml"
	jobs := []gen.Job{
		{Id: 1, State: gen.JobStateQueued, RepositoryId: &repo, Workflow: &wf, JobName: "e2e"},
		{Id: 2, State: gen.JobStateQueued, RepositoryId: &repo, Workflow: &wf, JobName: "unit"},
		{Id: 3, State: gen.JobStateRunning, RepositoryId: &repo, Workflow: &wf, JobName: "e2e"},
	}
	o := gen.Overview{Queued: &jobs, Waiting: &[]gen.WaitingJob{{JobId: 1}, {JobId: 2}}}
	s.markMissingLayerOverview(context.Background(), &o)
	j := jobs[0]
	if j.WaitReason == nil || *j.WaitReason != gen.WaitReasonMissingLayer || j.WaitText == nil || *j.WaitText != "Waits for: Browsers for Playwright layer" ||
		j.WaitLayer == nil || j.WaitLayer.Layer != "browsers" || j.WaitLayer.RepositoryId != 100 || j.WaitLayer.Route != "files" || j.WaitLayer.State != "off" || j.WaitLayer.NeedId == "" {
		t.Fatalf("e2e job = %+v %+v", j, j.WaitLayer)
	}
	if jobs[1].WaitReason != nil || jobs[2].WaitReason != nil {
		t.Errorf("other jobs marked: %+v %+v", jobs[1], jobs[2])
	}
	w := (*o.Waiting)[0]
	if w.Reason != gen.WaitReasonMissingLayer || w.Words != "A job of this run needs Browsers for Playwright layer, which this pool lacks." {
		t.Errorf("waiting = %+v", w)
	}
	if (*o.Waiting)[1].Reason == gen.WaitReasonMissingLayer {
		t.Errorf("unit waiting = %+v", (*o.Waiting)[1])
	}
}
