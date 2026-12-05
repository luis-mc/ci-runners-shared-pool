package repos

import (
	"context"
	"errors"
	"reflect"
	"strings"
	"sync"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/audit"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/auth"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/needs"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/poollayers"
)

// fakeAdder keeps the state of each layer; Add moves a files layer to adding
// and an image layer to its rebuild.
type fakeAdder struct {
	mu       sync.Mutex
	state    map[string]poollayers.Status
	idle     bool
	adds     []string
	machines [][]string
	actors   []string
	err      error
}

func newFakeAdder() *fakeAdder { return &fakeAdder{state: map[string]poollayers.Status{}, idle: true} }

func (f *fakeAdder) Status(_ context.Context, layer string, _ []string) (poollayers.Status, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	if st, ok := f.state[layer]; ok {
		return st, nil
	}
	return poollayers.Status{Layer: layer, Route: poollayers.RouteOf(layer).Route, State: needs.LayerOff}, nil
}

func (f *fakeAdder) Add(_ context.Context, actor audit.Actor, layer string, machineIDs []string) (poollayers.Status, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	if f.err != nil {
		return poollayers.Status{}, f.err
	}
	f.adds = append(f.adds, layer)
	f.machines = append(f.machines, machineIDs)
	f.actors = append(f.actors, actor.Login)
	st := f.state[layer]
	st.Layer, st.Route, st.State = layer, poollayers.RouteOf(layer).Route, needs.LayerAdding
	f.state[layer] = st
	return st, nil
}

func (f *fakeAdder) Idle(context.Context, []string) (bool, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	return f.idle, nil
}

func (f *fakeAdder) set(layer string, st poollayers.Status) {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.state[layer] = st
}

func (f *fakeAdder) added() []string {
	f.mu.Lock()
	defer f.mu.Unlock()
	return append([]string{}, f.adds...)
}

type fakeMode struct {
	mu   sync.Mutex
	mode string
}

func (m *fakeMode) LayersMode(context.Context) (string, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	if m.mode == "" {
		return LayersOffer, nil
	}
	return m.mode, nil
}

func (m *fakeMode) SetLayersMode(_ context.Context, _ audit.Actor, mode string) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	m.mode = mode
	return nil
}

const playwrightWF = `jobs:
  e2e:
    runs-on: [self-hosted, linux, x64]
    steps:
      - run: pnpm install --frozen-lockfile
      - run: npx playwright test
  unit:
    runs-on: [self-hosted, linux, x64]
    steps: [{run: go test ./...}]
`

const kvmWF = `jobs:
  boot:
    runs-on: [self-hosted, linux, kvm]
    steps: [{run: make vm-test}]
`

func layerPool() needs.Pool {
	return needs.Pool{
		Machines: []needs.Machine{{ID: "m1", Name: "box", OS: "linux", Arch: "x64", Online: true, FreeSlots: 2}},
		Runners: []needs.Runner{{Name: "home-1", MachineID: "m1", OS: "linux", Arch: "x64", Kind: "persistent",
			State: "idle", Labels: []string{"kvm"}, ForRepo: true, Container: true}},
	}
}

// layerEnv: repository 101 (alice/secret) with the workflow wf and, when pkg,
// a package.json that depends on @playwright/test.
func layerEnv(t *testing.T, wf string, pkg bool) (*env, *fakeAdder, *fakeMode) {
	t.Helper()
	e := newEnv(t)
	e.world()
	e.svc.SetNeedsPool(fixedPool{p: layerPool()})
	e.fake.SetWorkflow("alice/secret", ".github/workflows/ci.yml", wf)
	if pkg {
		e.fake.SetWorkflow("alice/secret", "package.json", `{"devDependencies":{"@playwright/test":"1.49.1"}}`)
	}
	a, m := newFakeAdder(), &fakeMode{}
	e.svc.SetLayerAdder(a)
	e.svc.SetLayersMode(m)
	return e, a, m
}

func layerResult(t *testing.T, e *env, layer string) needs.Result {
	t.Helper()
	rep, err := e.svc.Needs(context.Background(), 101)
	if err != nil {
		t.Fatal(err)
	}
	for _, r := range rep.Results {
		if r.Layer != nil && r.Layer.ID == layer {
			return r
		}
	}
	t.Fatalf("no %s need in %+v", layer, rep.Results)
	return needs.Result{}
}

// CRSP522: a Playwright repository gets a browsers need with add_layer (route
// files); a press adds it on the Linux machine that serves the repository; a
// need without a layer is refused 409; a viewer may not press.
func TestAddNeedLayerOutcomes(t *testing.T) {
	e, a, m := layerEnv(t, playwrightWF, true)
	ctx := context.Background()
	if err := e.svc.ScanNeeds(ctx, 101); err != nil {
		t.Fatal(err)
	}
	r := layerResult(t, e, "browsers")
	if r.Action != needs.ActAddLayer || r.Layer.Title != "Browsers for Playwright" || r.Layer.Route != needs.RouteFiles ||
		!reflect.DeepEqual(r.Layer.DetectedBy, []string{"@playwright/test in package.json", "npx playwright test in .github/workflows/ci.yml"}) {
		t.Fatalf("browsers need = %+v %+v", r, r.Layer)
	}
	id := needs.ID(r.Key)
	if _, err := e.svc.AddNeedLayer(ctx, viewerP, 101, id, false); !errors.Is(err, auth.ErrForbidden) {
		t.Fatalf("viewer: %v", err)
	}
	rep, _ := e.svc.Needs(ctx, 101)
	for _, other := range rep.Results {
		if other.Layer == nil {
			if _, err := e.svc.AddNeedLayer(ctx, adminP, 101, needs.ID(other.Key), false); !errors.Is(err, auth.ErrConflict) {
				t.Fatalf("not a layer need: %v", err)
			}
		}
	}
	if _, err := e.svc.AddNeedLayer(ctx, adminP, 101, "nope", false); !errors.Is(err, ErrNotFixable) {
		t.Fatalf("unknown need: %v", err)
	}
	out, err := e.svc.AddNeedLayer(ctx, adminP, 101, id, false)
	if err != nil || out.Outcome != LayerOutcomeAdding || out.Mode != LayersOffer || m.mode != "" {
		t.Fatalf("press = %+v %v", out, err)
	}
	if !reflect.DeepEqual(a.added(), []string{"browsers"}) || !reflect.DeepEqual(a.machines[0], []string{"m1"}) || a.actors[0] != "alice" {
		t.Fatalf("adder = %+v", a)
	}
	if !e.audit.has("repository.layer_added") {
		t.Error("the press was not audited")
	}
	// The layer is on: Ready, no button, and a press answers on without adding again.
	a.set("browsers", poollayers.Status{Layer: "browsers", Route: needs.RouteFiles, State: needs.LayerOn})
	if r := layerResult(t, e, "browsers"); r.Status != needs.Ready || r.Action != needs.ActNone {
		t.Fatalf("on = %+v", r)
	}
	if out, err := e.svc.AddNeedLayer(ctx, adminP, 101, id, false); err != nil || out.Outcome != LayerOutcomeOn || len(a.added()) != 1 {
		t.Fatalf("again = %+v %v", out, err)
	}
	// An adder error refuses with the words of content.md.
	a.set("browsers", poollayers.Status{Layer: "browsers", Route: needs.RouteFiles, State: needs.LayerOff})
	a.err = errors.New("the dependency volume is full")
	if out, err := e.svc.AddNeedLayer(ctx, adminP, 101, id, false); err != nil || out.Outcome != LayerOutcomeRefused ||
		out.Reason != "Could not add browsers layer. The dependency volume is full." {
		t.Fatalf("refused = %+v %v", out, err)
	}
}

// Route image: rebuild_for_layer, and a press starts the rebuild. A
// repository without package.json scans without error.
func TestAddNeedLayerImageRoute(t *testing.T) {
	e, a, _ := layerEnv(t, kvmWF, false)
	ctx := context.Background()
	if err := e.svc.ScanNeeds(ctx, 101); err != nil {
		t.Fatal(err)
	}
	r := layerResult(t, e, "kvm")
	if r.Action != needs.ActRebuildForLayer || !strings.Contains(r.Problem, "needs an image rebuild") {
		t.Fatalf("kvm = %+v", r)
	}
	out, err := e.svc.AddNeedLayer(ctx, adminP, 101, needs.ID(r.Key), false)
	if err != nil || out.Outcome != LayerOutcomeRebuildStarted || !reflect.DeepEqual(a.added(), []string{"kvm"}) {
		t.Fatalf("press = %+v %v", out, err)
	}
}

// always sets Layers from job needs to automatic.
func TestAddNeedLayerAlwaysSetsAutomatic(t *testing.T) {
	e, _, m := layerEnv(t, playwrightWF, true)
	ctx := context.Background()
	if err := e.svc.ScanNeeds(ctx, 101); err != nil {
		t.Fatal(err)
	}
	r := layerResult(t, e, "browsers")
	out, err := e.svc.AddNeedLayer(ctx, adminP, 101, needs.ID(r.Key), true)
	if err != nil || out.Mode != LayersAutomatic || m.mode != LayersAutomatic {
		t.Fatalf("always = %+v %v (mode %q)", out, err, m.mode)
	}
}

// Without an adder a layer need is an offer only (off), and a press is refused.
func TestAddNeedLayerWithoutAdder(t *testing.T) {
	e, _, _ := layerEnv(t, playwrightWF, true)
	e.svc.SetLayerAdder(nil)
	ctx := context.Background()
	if err := e.svc.ScanNeeds(ctx, 101); err != nil {
		t.Fatal(err)
	}
	r := layerResult(t, e, "browsers")
	if r.Layer.State != needs.LayerOff || r.Action != needs.ActAddLayer {
		t.Fatalf("offer = %+v", r)
	}
	if out, err := e.svc.AddNeedLayer(ctx, adminP, 101, needs.ID(r.Key), false); err != nil || out.Outcome != LayerOutcomeRefused {
		t.Fatalf("press = %+v %v", out, err)
	}
}

// Automatic: a scan adds a files layer at once, writes the pool history line,
// and never asks for a Playwright version (the adder keeps the pool's).
func TestAutomaticAddsFilesLayerAtOnce(t *testing.T) {
	e, a, m := layerEnv(t, playwrightWF, true)
	m.mode = LayersAutomatic
	a.set("browsers", poollayers.Status{Layer: "browsers", Route: needs.RouteFiles, State: needs.LayerOff, PlaywrightVersion: "1.50.0"})
	if err := e.svc.ScanNeeds(context.Background(), 101); err != nil {
		t.Fatal(err)
	}
	if !reflect.DeepEqual(a.added(), []string{"browsers"}) || a.actors[0] != "system" {
		t.Fatalf("adds = %v %v", a.added(), a.actors)
	}
	if d := e.audit.detail("repository.layer_added"); d != "Added browsers layer for alice/secret: its jobs need it." {
		t.Errorf("history = %q", d)
	}
	if r := layerResult(t, e, "browsers"); r.Layer.PlaywrightVersion != "1.50.0" || r.Layer.State != needs.LayerAdding {
		t.Errorf("after = %+v", r.Layer)
	}
	// Offer mode: a scan adds nothing.
	e2, a2, _ := layerEnv(t, playwrightWF, true)
	if err := e2.svc.ScanNeeds(context.Background(), 101); err != nil || len(a2.added()) != 0 {
		t.Fatalf("offer added %v (%v)", a2.added(), err)
	}
}

// IMG8: Automatic has no idle gate. An image layer needed while a job runs
// queues the build aside at once; the row has no button and says it builds.
func TestAutomaticImageLayerQueuesWhileBusy(t *testing.T) {
	e, a, m := layerEnv(t, kvmWF, false)
	m.mode = LayersAutomatic
	a.idle = false
	if err := e.svc.ScanNeeds(context.Background(), 101); err != nil {
		t.Fatal(err)
	}
	if got := a.added(); len(got) != 1 || got[0] != "kvm" {
		t.Fatalf("added while busy: %v", got)
	}
	r := layerResult(t, e, "kvm")
	if r.Layer.State != needs.LayerAdding || r.Action != needs.ActNone || r.Status != needs.GettingReady || r.Problem != "crsp is adding the kvm layer; jobs that need it wait until it is ready." {
		t.Fatalf("row = %+v %+v", r, r.Layer)
	}
}

// IMG8: in Automatic a failed launch check keeps its action (Try again); the
// other states have no action. Ask first keeps the button.
func TestAutomaticRowActions(t *testing.T) {
	e, a, m := layerEnv(t, playwrightWF, true)
	if err := e.svc.ScanNeeds(context.Background(), 101); err != nil {
		t.Fatal(err)
	}
	a.set("browsers", poollayers.Status{Layer: "browsers", Route: needs.RouteFiles, State: needs.LayerCheckFailed, Reason: "no display"})
	if r := layerResult(t, e, "browsers"); r.Action != needs.ActAddLayer {
		t.Fatalf("ask first action = %q", r.Action)
	}
	m.mode = LayersAutomatic
	if r := layerResult(t, e, "browsers"); r.Action != needs.ActAddLayer {
		t.Fatalf("failed check action = %q", r.Action)
	}
	a.set("browsers", poollayers.Status{Layer: "browsers", Route: needs.RouteFiles, State: needs.LayerOff})
	if r := layerResult(t, e, "browsers"); r.Action != needs.ActNone {
		t.Fatalf("off action = %q", r.Action)
	}
}

// D216: one image per machine holds the union of the layers of the
// repositories it serves; a layer two repositories need is added once.
func TestUnionLayers(t *testing.T) {
	pw := needs.LayerNeed{ID: "browsers"}
	kvm := needs.LayerNeed{ID: "kvm"}
	a, b := Repository{FullName: "alice/web"}, Repository{FullName: "alice/secret"}
	got := unionLayers([]layerWant{
		{repo: a, layer: pw, machines: []string{"m1"}},
		{repo: b, layer: pw, machines: []string{"m1", "m2"}},
		{repo: b, layer: kvm, machines: []string{"m1"}},
	})
	var keys []string
	for _, u := range got {
		keys = append(keys, u.machine+":"+u.layer.ID+":"+strings.Join(u.repos, "+"))
	}
	want := []string{"m1:browsers:alice/web+alice/secret", "m1:kvm:alice/secret", "m2:browsers:alice/secret"}
	if !reflect.DeepEqual(keys, want) {
		t.Fatalf("union = %v", keys)
	}
}

// D216: the periodic pass over two opted-in repositories adds each layer both
// need once, and the layers only one needs.
func TestAutoAddLayersUnionAcrossRepos(t *testing.T) {
	e, a, m := layerEnv(t, playwrightWF, true)
	e.fake.SetWorkflow("alice/web", ".github/workflows/ci.yml", playwrightWF)
	e.fake.SetWorkflow("alice/web", "package.json", `{"devDependencies":{"@playwright/test":"1.49.1"}}`)
	m.mode = LayersAutomatic
	ctx := context.Background()
	e.turnOn(100, 101)
	for _, id := range []int64{100, 101} {
		if err := e.svc.ScanNeeds(ctx, id); err != nil {
			t.Fatal(err)
		}
	}
	a.mu.Lock()
	a.adds, a.machines, a.actors = nil, nil, nil
	delete(a.state, "browsers")
	a.mu.Unlock()
	if err := e.svc.AutoAddLayers(ctx); err != nil {
		t.Fatal(err)
	}
	if got := a.added(); !reflect.DeepEqual(got, []string{"browsers"}) {
		t.Fatalf("adds = %v", got)
	}
	if d := e.audit.detail("repository.layer_added"); d != "Added browsers layer for alice/secret, alice/web: its jobs need it." {
		t.Errorf("history = %q", d)
	}
}

// OpenLayerNeeds lists the layer needs not on yet, with their jobs.
func TestOpenLayerNeeds(t *testing.T) {
	e, a, _ := layerEnv(t, playwrightWF, true)
	ctx := context.Background()
	if err := e.svc.ScanNeeds(ctx, 101); err != nil {
		t.Fatal(err)
	}
	ws, err := e.svc.OpenLayerNeeds(ctx, 101)
	if err != nil || len(ws) != 1 || ws[0].Layer != "browsers" || ws[0].State != needs.LayerOff || !needs.JobNeedsLayer(ws[0].Need, "", "e2e") {
		t.Fatalf("open = %+v %v", ws, err)
	}
	a.set("browsers", poollayers.Status{Layer: "browsers", Route: needs.RouteFiles, State: needs.LayerOn})
	if ws, _ := e.svc.OpenLayerNeeds(ctx, 101); len(ws) != 0 {
		t.Fatalf("open after on = %+v", ws)
	}
}
