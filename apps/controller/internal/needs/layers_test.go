package needs

import (
	"os"
	"path/filepath"
	"reflect"
	"strings"
	"testing"
)

func layerFile(t *testing.T, name string) []byte {
	t.Helper()
	b, err := os.ReadFile(filepath.Join("testdata", "layers", name))
	if err != nil {
		t.Fatal(err)
	}
	return b
}

func workflows(t *testing.T, names ...string) map[string][]byte {
	t.Helper()
	out := map[string][]byte{}
	for _, n := range names {
		out[".github/workflows/"+n] = layerFile(t, n)
	}
	return out
}

var testLayers = []LayerDef{
	{ID: "browsers", Labels: []string{"browsers", "playwright"}},
	{ID: "windows-packaging", Labels: []string{"windows-packaging"}},
}

func layerNeeds(rec Record) []Need {
	var out []Need
	for _, n := range rec.Needs {
		if n.Layer != "" {
			out = append(out, n)
		}
	}
	return out
}

// CRSP522: @playwright/test in package.json and npx playwright test in a step
// give one browsers need (OS linux) for the self-hosted job only; the hosted
// job and the job without Playwright are left out.
func TestScanLayerPlaywright(t *testing.T) {
	rec := ScanWith(workflows(t, "e2e.yml"), nil, ScanInput{PackageJSON: layerFile(t, "package.json"), Layers: testLayers})
	ls := layerNeeds(rec)
	if len(ls) != 1 {
		t.Fatalf("layer needs = %+v", ls)
	}
	n := ls[0]
	if n.Layer != "browsers" || n.OS != "linux" || n.InstallsItself || len(n.Jobs) != 1 || n.Jobs[0].Job != "e2e" {
		t.Fatalf("need = %+v", n)
	}
	want := []string{"@playwright/test in package.json", "npx playwright test in .github/workflows/e2e.yml"}
	if !reflect.DeepEqual(n.DetectedBy, want) {
		t.Errorf("detected_by = %q, want %q", n.DetectedBy, want)
	}
	if !strings.HasSuffix(n.Key, "|layer:browsers") {
		t.Errorf("key = %q", n.Key)
	}
}

// A repository without Playwright keeps its needs exactly as before.
func TestScanLayerNone(t *testing.T) {
	files := workflows(t, "plain.yml")
	got := ScanWith(files, nil, ScanInput{Layers: testLayers})
	if !reflect.DeepEqual(got, Scan(files, nil)) || len(layerNeeds(got)) != 0 {
		t.Fatalf("needs changed: %+v", got.Needs)
	}
	// package.json with Playwright but no job that runs a package manager on the pool: no need either.
	if ls := layerNeeds(ScanWith(workflows(t, "labels.yml"), nil, ScanInput{PackageJSON: layerFile(t, "package.json")})); len(ls) != 0 {
		t.Fatalf("layer needs = %+v", ls)
	}
	// The package manager job of a repository that depends on Playwright needs the browsers.
	ls := layerNeeds(ScanWith(files, nil, ScanInput{PackageJSON: layerFile(t, "package.json")}))
	if len(ls) != 1 || ls[0].Jobs[0].Job != "build" {
		t.Fatalf("layer needs = %+v", ls)
	}
}

// Jobs that run playwright install themselves still need the layer, marked
// installs_itself.
func TestScanLayerInstallsItself(t *testing.T) {
	ls := layerNeeds(ScanWith(workflows(t, "installs.yml"), nil, ScanInput{Layers: testLayers}))
	if len(ls) != 1 || !ls[0].InstallsItself {
		t.Fatalf("layer needs = %+v", ls)
	}
	if want := "npx playwright install in .github/workflows/installs.yml"; ls[0].DetectedBy[0] != want {
		t.Errorf("detected_by = %q", ls[0].DetectedBy)
	}
}

// A runs-on label a layer lists asks for that layer.
func TestScanLayerByLabel(t *testing.T) {
	ls := layerNeeds(ScanWith(workflows(t, "labels.yml"), nil, ScanInput{Layers: testLayers}))
	if len(ls) != 1 || ls[0].Layer != "windows-packaging" || ls[0].DetectedBy[0] != "runs-on label windows-packaging in .github/workflows/labels.yml" {
		t.Fatalf("layer needs = %+v", ls)
	}
}

func browsersNeed(t *testing.T) Need {
	t.Helper()
	ls := layerNeeds(ScanWith(workflows(t, "e2e.yml"), nil, ScanInput{PackageJSON: layerFile(t, "package.json")}))
	if len(ls) != 1 {
		t.Fatalf("layer needs = %+v", ls)
	}
	return ls[0]
}

// Route files: add_layer with the Why of content.md; route image:
// rebuild_for_layer and the rebuild sentence; a pool that already has the
// layer: Ready and no button.
func TestMatchLayerRoutes(t *testing.T) {
	n := browsersNeed(t)
	rec := Record{Needs: []Need{n}}
	files := Pool{Layers: map[string]LayerNeed{"browsers": {ID: "browsers", Title: "Browsers for Playwright", Route: RouteFiles, State: LayerOff, PlaywrightVersion: "1.49.1"}}}
	r := Match(rec, files, Repo{})[0]
	if r.Status != NeedsFix || r.Action != ActAddLayer || r.Layer == nil || r.Layer.PlaywrightVersion != "1.49.1" {
		t.Fatalf("files = %+v", r)
	}
	if want := "Browsers layer is off on this pool. Found: @playwright/test in package.json, npx playwright test in .github/workflows/e2e.yml."; r.Problem != want {
		t.Errorf("problem = %q", r.Problem)
	}
	image := Pool{Layers: map[string]LayerNeed{"browsers": {ID: "browsers", Title: "Browsers for Playwright", Route: RouteImage, State: LayerOff}}}
	r = Match(rec, image, Repo{})[0]
	if r.Action != ActRebuildForLayer || r.Problem != "Browsers layer is off on this pool, and it needs an image rebuild." {
		t.Errorf("image = %+v", r)
	}
	on := Pool{Layers: map[string]LayerNeed{"browsers": {ID: "browsers", Title: "Browsers for Playwright", Route: RouteFiles, State: LayerOn}}}
	r = Match(rec, on, Repo{})[0]
	if r.Status != Ready || r.Action != ActNone || r.Problem != "" || Status(true, []Result{r}) != Ready {
		t.Errorf("on = %+v", r)
	}
	// No status known: off, route image, an offer only.
	if r := Match(rec, Pool{}, Repo{})[0]; r.Layer.State != LayerOff || r.Action != ActRebuildForLayer {
		t.Errorf("unknown = %+v", r)
	}
	n.InstallsItself = true
	r = Match(Record{Needs: []Need{n}}, files, Repo{})[0]
	if r.Problem != "The jobs download the browsers themselves, but the pool lacks the system libraries the browsers need to start." || !r.Layer.InstallsItself {
		t.Errorf("installs itself = %+v", r)
	}
}

func TestJobNeedsLayer(t *testing.T) {
	n := browsersNeed(t)
	for _, c := range []struct {
		wf, job string
		want    bool
	}{
		{".github/workflows/e2e.yml", "e2e", true},
		{"e2e", "e2e (chromium)", true},
		{"", "E2E", true},
		{".github/workflows/other.yml", "e2e", false},
		{".github/workflows/e2e.yml", "unit", false},
	} {
		if got := JobNeedsLayer(n, c.wf, c.job); got != c.want {
			t.Errorf("JobNeedsLayer(%q, %q) = %v", c.wf, c.job, got)
		}
	}
}

// CRSP629: a layer crsp is building is Getting ready (neutral, no action); the
// repository is not "needs a fix" because of it; a failed check still is.
func TestMatchLayerBuildingIsGettingReady(t *testing.T) {
	n := browsersNeed(t)
	rec := Record{Needs: []Need{n}}
	pool := Pool{Layers: map[string]LayerNeed{"browsers": {ID: "browsers", Title: "Browsers for Playwright", Route: RouteImage, State: LayerAdding,
		Build: &LayerBuild{Step: 2, StepsTotal: 5, TypicalSeconds: 600}}}}
	r := Match(rec, pool, Repo{})[0]
	if r.Status != GettingReady || r.Action != ActNone || r.Layer.Build == nil || r.Layer.Build.Step != 2 {
		t.Fatalf("building = %+v", r)
	}
	if want := "crsp is adding the browsers layer; jobs that need it wait until it is ready."; r.Problem != want {
		t.Errorf("problem = %q", r.Problem)
	}
	if got := Status(true, []Result{r}); got != GettingReady {
		t.Errorf("repository status = %q", got)
	}
	if got := Status(true, []Result{r, {Status: NeedsFix}}); got != NeedsFix {
		t.Errorf("with a real fix = %q", got)
	}
	failed := Pool{Layers: map[string]LayerNeed{"browsers": {ID: "browsers", Route: RouteImage, State: LayerCheckFailed, Reason: "disk full"}}}
	if r := Match(rec, failed, Repo{})[0]; r.Status != NeedsFix || r.Action != ActRebuildForLayer {
		t.Errorf("failed = %+v", r)
	}
}
