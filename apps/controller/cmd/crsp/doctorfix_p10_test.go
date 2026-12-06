package main

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/agentlink"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/doctor"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/doctor/fixes"
	agentv1 "github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/gen/agent/v1"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/github"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/machines"
)

// reportingLink is a fixLink that also lists the machines' last reports.
type reportingLink struct {
	fakeFixLink
	reports map[string]agentlink.Report
}

func (r *reportingLink) Reports() map[string]agentlink.Report { return r.reports }

func engineKind(kind string) agentlink.Report {
	return agentlink.Report{MachineReport: &agentv1.MachineReport{EngineActions: true, Engine: &agentv1.EngineReport{Kind: kind}}}
}

// Q-D2: Windows with Docker Desktop gets no Start Docker button; the other systems and engines keep it.
func TestStartEngineButtonNotOnWindowsDockerDesktop(t *testing.T) {
	link := &reportingLink{reports: map[string]agentlink.Report{
		"win-desktop": engineKind("docker-desktop"), "win-wsl": engineKind("docker-wsl2-windows-cli"),
		"mac-desktop": engineKind("docker-desktop"), "lin": engineKind("docker-native"),
	}}
	a := &agentFixes{link: link, machines: fakeFixMachines{all: []machines.Machine{
		{ID: "win-desktop", OS: "windows"}, {ID: "win-wsl", OS: "windows"}, {ID: "mac-desktop", OS: "darwin"}, {ID: "lin", OS: "linux"},
	}}}
	b := fixBackend{agentActions: a}
	for id, want := range map[string]bool{"win-desktop": false, "win-wsl": true, "mac-desktop": true, "lin": true, "unknown": true} {
		f := doctor.Finding{Check: "machine.engine", Subject: doctor.Subject{Kind: "machine", ID: id}}
		if got := b.CanFix(fixes.StartEngine, f); got != want {
			t.Errorf("%s: start_engine offered = %v, want %v", id, got, want)
		}
	}
	// The other actions are not touched by the engine rule.
	if f := (doctor.Finding{Subject: doctor.Subject{ID: "win-desktop"}}); !b.CanFix(fixes.CleanDisk, f) {
		t.Error("clean_disk lost its button on the same machine")
	}
	// Through the decorator the finding has no action and the steps by hand.
	g := fixes.DecoratorFor(b.CanFix)(doctor.Finding{Check: "machine.engine", Severity: doctor.Warn,
		Subject: doctor.Subject{Kind: "machine", ID: "win-desktop", Name: "GameRoomPC"}})
	if g.Action != nil || len(g.Manual) != 3 || g.Manual[0].OS != "windows" {
		t.Fatalf("finding = %+v", g)
	}
}

func TestSendTestWebhookSupportNeedsAWebhook(t *testing.T) {
	if (fixBackend{}).Supports(fixes.SendTestWebhook) || !(fixBackend{webhook: webhookPing{}}).Supports(fixes.SendTestWebhook) {
		t.Fatal("support must follow the webhook")
	}
	if err := (fixBackend{}).SendTestWebhook(context.Background(), "a"); !errors.Is(err, fixes.ErrNotSupported) {
		t.Fatalf("err = %v", err)
	}
}

func pingWith(url string, secret []byte, client *http.Client) webhookPing {
	return webhookPing{
		address: func(context.Context) (string, error) { return url, nil },
		secret:  func(context.Context) ([]byte, error) { return secret, nil },
		client:  client,
	}
}

func TestWebhookPingSignsAndReadsTheAnswer(t *testing.T) {
	secret := []byte("s-" + strings.Repeat("x", 8)) // built at run time
	var gotSig, gotEvent, gotPath string
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		gotSig, gotEvent, gotPath = r.Header.Get("X-Hub-Signature-256"), r.Header.Get("X-GitHub-Event"), r.URL.Path
		switch r.URL.Query().Get("answer") {
		case "401":
			w.WriteHeader(http.StatusUnauthorized)
		default:
			w.WriteHeader(http.StatusOK)
		}
	}))
	defer srv.Close()
	if err := pingWith(srv.URL, secret, srv.Client()).TestWebhook(context.Background()); err != nil {
		t.Fatal(err)
	}
	if gotEvent != "ping" || gotPath != "/webhooks/github" || !strings.HasPrefix(gotSig, "sha256=") {
		t.Fatalf("event %q path %q sig %q", gotEvent, gotPath, gotSig)
	}
	if want := github.Sign(secret, []byte(`{"zen":"crsp doctor test delivery","hook_id":0}`)); gotSig != want {
		t.Fatalf("signature %q, want %q", gotSig, want)
	}
	for status, want := range map[int]string{401: "did not accept the signed test", 404: "answered 404", 502: "answered 502"} {
		s := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(status) }))
		err := pingWith(s.URL, secret, s.Client()).TestWebhook(context.Background())
		s.Close()
		if err == nil || !strings.Contains(err.Error(), want) {
			t.Errorf("%d: err = %v, want %q", status, err, want)
		}
	}
}

func TestWebhookPingOffAndUnreachable(t *testing.T) {
	off := webhookPing{address: func(context.Context) (string, error) { return "", nil }, secret: func(context.Context) ([]byte, error) { return nil, nil }}
	if err := off.TestWebhook(context.Background()); !errors.Is(err, errWebhookOff) {
		t.Fatalf("err = %v", err)
	}
	// The default client refuses addresses inside this network: a loopback address cannot be tested.
	srv := httptest.NewServer(http.HandlerFunc(func(http.ResponseWriter, *http.Request) {}))
	defer srv.Close()
	err := pingWith(srv.URL, []byte("k"), nil).TestWebhook(context.Background())
	if err == nil || !strings.Contains(err.Error(), "could not reach") {
		t.Fatalf("err = %v", err)
	}
}
