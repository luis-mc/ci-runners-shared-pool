package api

import (
	"encoding/json"
	"io"
	"log/slog"
	"net/http"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api/gen"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/auth"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/machines"
)

type fakeImageHost struct {
	rows    map[string][]ReportedImage
	can     bool
	sent    []string
	layers  []string
	sendErr error
}

func (f *fakeImageHost) MachineImages(id string) ([]ReportedImage, bool) {
	r, ok := f.rows[id]
	return r, ok
}
func (f *fakeImageHost) CanAct(string) bool { return f.can }
func (f *fakeImageHost) Send(machine, action string, layers, _ []string) error {
	f.sent = append(f.sent, machine+" "+action)
	f.layers = layers
	return f.sendErr
}

var imgT0 = time.Date(2026, 12, 3, 20, 0, 0, 0, time.UTC)

// IMG9: each state of an image shows, from what the machine reported.
func TestBuiltImagesStates(t *testing.T) {
	rows := []ReportedImage{
		{Key: "aaaaaaaa1111", Layers: []string{"kvm"}, Version: "1.0.0", SizeBytes: 3 << 30, CreatedAt: imgT0, InUse: true},
		{Key: "bbbbbbbb2222", Layers: []string{"kvm"}, Version: "1.0.0", SizeBytes: 4 << 30, CreatedAt: imgT0.Add(time.Hour)},
		{Key: "cccccccc3333", Layers: []string{"kvm"}, Version: "1.0.0", SizeBytes: 2 << 30, CreatedAt: imgT0.Add(-time.Hour)},
		{Key: "dddddddd4444", Layers: []string{"llvm"}, Version: "1.0.0", SizeBytes: 2 << 30, CreatedAt: imgT0.Add(-2 * time.Hour)},
		{Key: "eeeeeeee5555", Layers: []string{"kvm"}, Version: "0.9.0", SizeBytes: 2 << 30, CreatedAt: imgT0.Add(-3 * time.Hour)},
		{Key: "ffffffff6666", BuildState: "building", Since: imgT0.Add(2 * time.Hour)},
		{Key: "99999999aaaa", BuildState: "failed", Error: "no space left on device", Since: imgT0},
	}
	got := builtImages(rows, []string{"kvm"}, "1.0.0", true)
	want := map[string]gen.ImageBuiltState{
		"aaaaaaaa1111": gen.ImageBuiltStateInUse,
		"bbbbbbbb2222": gen.ImageBuiltStateReady,
		"cccccccc3333": gen.ImageBuiltStateCached,
		"dddddddd4444": gen.ImageBuiltStateStale, // layers differ from the saved choice
		"eeeeeeee5555": gen.ImageBuiltStateStale, // built by another version
		"ffffffff6666": gen.ImageBuiltStateBuilding,
		"99999999aaaa": gen.ImageBuiltStateFailed,
	}
	if len(got) != len(want) {
		t.Fatalf("rows: %d", len(got))
	}
	for _, b := range got {
		if b.State != want[b.Key] {
			t.Errorf("%s: %s, want %s", b.Key, b.State, want[b.Key])
		}
		if b.ShortId != b.Key[:8] {
			t.Errorf("short key %q", b.ShortId)
		}
	}
	if got[0].State != gen.ImageBuiltStateBuilding || got[0].BuildingSince == nil {
		t.Errorf("a running build comes first with its start: %+v", got[0])
	}
	for _, b := range got {
		if b.State == gen.ImageBuiltStateReady && (b.SwitchesWhenIdle == nil || !*b.SwitchesWhenIdle) {
			t.Errorf("ready switches when idle while another image runs: %+v", b)
		}
		if b.State == gen.ImageBuiltStateFailed && (b.Error == nil || *b.Error == "") {
			t.Errorf("failed carries its reason: %+v", b)
		}
	}
}

// An image without a version label is not stale for that; a dev controller compares no versions.
func TestBuiltImagesFallBackGracefully(t *testing.T) {
	rows := []ReportedImage{{Key: "k1", Layers: []string{"kvm"}, CreatedAt: imgT0}}
	if got := builtImages(rows, []string{"kvm"}, "2.0.0", true); got[0].State != gen.ImageBuiltStateReady || got[0].Version != nil {
		t.Errorf("no version label: %+v", got[0])
	}
	rows[0].Version = "1.0.0"
	if got := builtImages(rows, []string{"kvm"}, "dev", true); got[0].State != gen.ImageBuiltStateReady {
		t.Errorf("dev: %+v", got[0])
	}
	if got := builtImages(rows, nil, "1.0.0", false); got[0].State != gen.ImageBuiltStateReady {
		t.Errorf("no saved choice: %+v", got[0])
	}
}

func imagesMuxHost(host ImageHost, online bool) http.Handler {
	docker := []machines.BackendView{{Backend: machines.Backend{Name: "docker", Present: true, Usable: true}}}
	svc := imageMachines{views: []machines.View{
		{Machine: machines.Machine{ID: "w1", Name: "WinBox", OS: "windows", Online: online}, Backends: docker,
			Engine: machines.Engine{Reported: true, Usable: true, ContainerOS: "linux"}},
	}}
	mux := http.NewServeMux()
	Register(mux, Options{Version: "1.0.0", DB: fakeDB{}, Logger: slog.New(slog.NewTextHandler(io.Discard, nil)),
		Caches: &fakeCaches{}, Machines: svc, ImageHost: host, Authn: asRole(auth.RoleOwner)})
	return mux
}

// A Windows host that runs the Linux pool in Linux containers lists its images.
func TestWindowsHostListsItsImages(t *testing.T) {
	host := &fakeImageHost{can: true, rows: map[string][]ReportedImage{"w1": {
		{Key: "winbase-one", Layers: []string{}, Version: "1.0.0", SizeBytes: 5 << 30, CreatedAt: imgT0},
	}}}
	rec := do(imagesMuxHost(host, true).(*http.ServeMux), http.MethodGet, "/api/v1/images", "")
	if rec.Code != 200 {
		t.Fatalf("%d %s", rec.Code, rec.Body)
	}
	var list gen.ImageList
	if err := json.Unmarshal(rec.Body.Bytes(), &list); err != nil {
		t.Fatal(err)
	}
	if len(list.Items) != 1 || list.Items[0].MachineId != "w1" {
		t.Fatalf("items: %+v", list.Items)
	}
	img := list.Items[0]
	if img.BuiltImages == nil || len(*img.BuiltImages) != 1 || (*img.BuiltImages)[0].ShortId != "winbase-" {
		t.Fatalf("built images: %+v", img.BuiltImages)
	}
	if img.State != gen.ImageStateReady || img.SizeBytes != 5<<30 || img.CanAct == nil || !*img.CanAct {
		t.Errorf("image: %+v", img)
	}
}

// Rebuild and Delete reach the machine's agent; an offline machine answers 409.
func TestImageActionsCallTheAgent(t *testing.T) {
	host := &fakeImageHost{can: true, rows: map[string][]ReportedImage{"w1": {}}}
	mux := imagesMuxHost(host, true).(*http.ServeMux)
	if rec := do(mux, http.MethodPost, "/api/v1/images/img_w1_linux/actions", `{"action":"rebuild"}`); rec.Code != http.StatusAccepted {
		t.Fatalf("rebuild: %d %s", rec.Code, rec.Body)
	}
	if rec := do(mux, http.MethodPost, "/api/v1/images/img_w1_linux/actions", `{"action":"delete_unused"}`); rec.Code != http.StatusAccepted {
		t.Fatalf("delete: %d %s", rec.Code, rec.Body)
	}
	if len(host.sent) != 2 || host.sent[0] != "w1 rebuild" || host.sent[1] != "w1 delete_unused" {
		t.Errorf("sent: %v", host.sent)
	}
	if rec := do(mux, http.MethodPost, "/api/v1/images/img_w1_linux/actions", `{"action":"explode"}`); rec.Code != http.StatusBadRequest {
		t.Errorf("unknown action: %d", rec.Code)
	}
	off := &fakeImageHost{can: true}
	if rec := do(imagesMuxHost(off, false).(*http.ServeMux), http.MethodPost, "/api/v1/images/img_w1_linux/actions", `{"action":"rebuild"}`); rec.Code != http.StatusConflict || len(off.sent) != 0 {
		t.Errorf("offline: %d %v", rec.Code, off.sent)
	}
}
