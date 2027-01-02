package container

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"strconv"
	"strings"
	"sync"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend/sys"
	agentv1 "github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/gen/agent/v1"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/profiles"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/registry"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/registry/builds"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/registry/core"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/registry/records"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/registry/sink"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/store"
)

const pushMachine = "m1"

// linkToSink is the agent link of one machine, straight into the controller's
// sink: no wire, the same answers.
type linkToSink struct{ s *sink.Sink }

func (l linkToSink) Available() bool { return true }
func (l linkToSink) EnsureImage(ctx context.Context, r *agentv1.EnsureImage) (*agentv1.EnsureImageAnswer, error) {
	return l.s.EnsureImage(ctx, pushMachine, r), nil
}
func (l linkToSink) RegistryToken(ctx context.Context, r *agentv1.RegistryTokenRequest) (*agentv1.RegistryToken, error) {
	return l.s.RegistryToken(ctx, pushMachine, r), nil
}
func (l linkToSink) PushReport(r *agentv1.PushReport) {
	l.s.PushReport(context.Background(), pushMachine, r)
}
func (l linkToSink) PullReport(r *agentv1.PullReport) {
	l.s.PullReport(context.Background(), pushMachine, r)
}

type machineBuilds struct{ *builds.Recorder }

func (m machineBuilds) Begin(ctx context.Context, meta builds.Meta) (builds.Handle, error) {
	meta.MachineID = pushMachine
	return m.Recorder.Begin(ctx, meta)
}

// pushEngine is the fake engine with a `push` that uploads an image, with the
// labels of the last build, to the test registry with the token it was given.
type pushEngine struct {
	t      *testing.T
	next   sys.Commands
	read   func(string) ([]byte, error)
	url    string
	mu     sync.Mutex
	labels map[string]string
}

func (e *pushEngine) Run(ctx context.Context, c sys.Command) (sys.Result, error) {
	args := c.Args
	if len(args) > 0 && args[0] == "build" {
		e.mu.Lock()
		e.labels = map[string]string{}
		for i := 0; i+1 < len(args); i++ {
			if args[i] == "--label" {
				k, v, _ := strings.Cut(args[i+1], "=")
				e.labels[k] = v
			}
		}
		e.mu.Unlock()
	}
	if len(args) == 4 && args[0] == "--config" && args[2] == "push" {
		return sys.Result{Stdout: "digest: " + e.push(args[1], args[3]) + " size: 1"}, nil
	}
	return e.next.Run(ctx, c)
}

func (e *pushEngine) push(configDir, ref string) string {
	raw, err := e.read(filepath.Join(configDir, "config.json"))
	if err != nil {
		e.t.Error(err)
		return ""
	}
	var cfg struct {
		Auths map[string]struct {
			Token string `json:"registrytoken"`
		} `json:"auths"`
	}
	if err := json.Unmarshal(raw, &cfg); err != nil {
		e.t.Error(err)
		return ""
	}
	_, rest, _ := strings.Cut(ref, "/")
	i := strings.LastIndex(rest, ":")
	name, tag := rest[:i], rest[i+1:]
	var token string
	for _, a := range cfg.Auths {
		token = a.Token
	}
	do := func(method, url, ctype string, body []byte) (int, string) {
		if !strings.HasPrefix(url, "http") {
			url = e.url + url
		}
		req, err := http.NewRequestWithContext(context.Background(), method, url, bytes.NewReader(body))
		if err != nil {
			e.t.Error(err)
			return 0, ""
		}
		req.Header.Set("Authorization", "Bearer "+token)
		if ctype != "" {
			req.Header.Set("Content-Type", ctype)
		}
		resp, err := http.DefaultClient.Do(req)
		if err != nil {
			e.t.Error(err)
			return 0, ""
		}
		_, _ = io.Copy(io.Discard, resp.Body)
		_ = resp.Body.Close()
		return resp.StatusCode, resp.Header.Get("Location")
	}
	digestOf := func(b []byte) string { s := sha256.Sum256(b); return "sha256:" + hex.EncodeToString(s[:]) }
	blob := func(b []byte) string {
		_, loc := do(http.MethodPost, "/v2/"+name+"/blobs/uploads/", "", nil)
		sep := "?"
		if strings.Contains(loc, "?") {
			sep = "&"
		}
		if code, _ := do(http.MethodPut, loc+sep+"digest="+digestOf(b), "application/octet-stream", b); code != http.StatusCreated {
			e.t.Error("blob upload: " + strconv.Itoa(code))
		}
		return digestOf(b)
	}
	e.mu.Lock()
	image, _ := json.Marshal(map[string]any{"architecture": "amd64", "os": "linux",
		"config": map[string]any{"Labels": e.labels}, "rootfs": map[string]any{"type": "layers", "diff_ids": []string{}}})
	e.mu.Unlock()
	layer := []byte("layer")
	desc := func(mt string, b []byte) map[string]any {
		return map[string]any{"mediaType": mt, "digest": blob(b), "size": len(b)}
	}
	manifest, _ := json.Marshal(map[string]any{"schemaVersion": 2, "mediaType": "application/vnd.oci.image.manifest.v1+json",
		"config": desc("application/vnd.oci.image.config.v1+json", image),
		"layers": []any{desc("application/vnd.oci.image.layer.v1.tar+gzip", layer)}})
	if code, _ := do(http.MethodPut, "/v2/"+name+"/manifests/"+tag, "application/vnd.oci.image.manifest.v1+json", manifest); code != http.StatusCreated {
		e.t.Error("manifest upload: " + strconv.Itoa(code))
	}
	return digestOf(manifest)
}

// R5.5, R5.16: an image built here is pushed, checked and promoted by the
// controller's own registry parts, and the next machine is offered it.
func TestBuildIsPushedAndPromoted(t *testing.T) {
	ctx := context.Background()
	st, err := store.OpenForTests(ctx, t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = st.Close() })
	ledger := st.RegistryCore()
	iss := &core.Issuer{Secret: bytes.Repeat([]byte{7}, 32), Leases: ledger}
	reg, err := core.New(ctx, core.Options{Dir: t.TempDir(), ListenAddr: "127.0.0.1:8460", Tokens: iss})
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = reg.Close() })
	mux := http.NewServeMux()
	mux.Handle("/v2/", reg.Handler())
	srv := httptest.NewServer(mux)
	t.Cleanup(srv.Close)
	recs := records.New(st.RegistryQueries(), records.Config{Host: "ctl.lan:8443"})
	link := linkToSink{&sink.Sink{Locator: recs, Tokens: iss, Recorder: recs, Outcomes: recs,
		Promoter: &core.Promoter{Registry: reg, Ledger: ledger}, Host: "ctl.lan:8443"}}
	rec := &builds.Recorder{Q: st.ImageBuilds()}

	r := newRig(t, func(c *Config) {
		c.Controller = link
		c.Builds = machineBuilds{rec}
		c.BaseRef, c.BaseDigest = "ubuntu:24.04", "sha256:"+strings.Repeat("d", 64)
	})
	engine := &pushEngine{t: t, next: r.b.d.Cmd, read: r.b.d.FS.ReadFile, url: srv.URL}
	r.b.d.Cmd = engine

	spec := backend.ImageSpec{OS: "linux", Arch: "x64", Layers: []string{"node"}}
	if _, err := r.b.PrepareImage(ctx, spec); err != nil {
		t.Fatal(err)
	}
	r.b.pushWG.Wait()

	key := r.b.KeyFor(spec)
	ans := link.s.EnsureImage(ctx, "m2", &agentv1.EnsureImage{Key: key, Arch: "amd64"})
	if ans.GetOutcome() != agentv1.EnsureImageAnswer_OUTCOME_FOUND || ans.GetName() != "crsp/std/base" {
		t.Fatalf("another machine is told %v\nlog: %s", ans, strings.Join(r.logs, "\n"))
	}
	list, err := rec.List(ctx, pushMachine, r.b.now())
	if err != nil || len(list) != 1 || string(list[0].PushState) != "promoted" {
		t.Fatalf("build records %+v %v", list, err)
	}
}

// A build that is not pushed says why.
func TestSkippedPushIsLogged(t *testing.T) {
	er := newEnsureRig(t, &fakeCtl{ensure: func(int) (*agentv1.EnsureImageAnswer, error) { return notFound(false), nil }})
	er.b.cfg.BaseDigest = "sha256:" + strings.Repeat("d", 64)
	if _, err := er.prepare(context.Background()); err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(er.logText(), pushSkipText+skipNoName) {
		t.Fatalf("log:\n%s", er.logText())
	}
}

// The production config asks the registry with full key details and trusts the
// controller's CA, and names only profiles the controller seeds.
func TestDefaultConfigWiresTheRegistry(t *testing.T) {
	cfg := DefaultConfig()
	if cfg.BaseRef == "" || !strings.HasPrefix(cfg.BaseDigest, "sha256:") || cfg.ControllerCA == nil {
		t.Fatalf("base %q %q, CA set %v", cfg.BaseRef, cfg.BaseDigest, cfg.ControllerCA != nil)
	}
	b := New(sys.Deps{}, newFake(), cfg)
	seeded := map[string]bool{}
	for _, p := range profiles.Defaults() {
		seeded[p.ID] = true
	}
	for _, layers := range [][]string{nil, {"llvm"}, {"node"}} {
		spec := backend.ImageSpec{OS: "linux", Arch: "x64", Layers: layers}
		var in registry.KeyInput
		if err := json.Unmarshal([]byte(b.registryRequest(spec).KeyInputJSON), &in); err != nil {
			t.Fatal(err)
		}
		key, err := registry.ComputeKey(in)
		if err != nil || key.String() != b.KeyFor(spec) || !seeded[in.Profile] {
			t.Fatalf("layers %v: key %s, backend %s, profile %q, %v", layers, key, b.KeyFor(spec), in.Profile, err)
		}
	}
}
