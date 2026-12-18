package api

import (
	"encoding/json"
	"strings"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/machines"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/repos"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runners"
)

// LOOK433 (port T7): when persistent runners are recycled (D95) and the Linux containers switch of a machine (D91).
func TestRunnerModelSettingsAPI(t *testing.T) {
	state := &runners.TurnOnState{}
	h := newHarnessWith(t, nil, func(_ *repos.Config, o *Options) {
		o.TurnOn = state
		o.Machines = turnOnMachinesFake{views: []machines.View{turnOnView("pc", "This PC", "windows", 8, 32, true)}}
	})
	owner, csrf := h.setup(1, "alice")
	hdr := map[string]string{"X-CSRF-Token": csrf}
	if res, b := h.do("GET", "/api/v1/settings/kept-runners", nil, owner, nil); res.StatusCode != 200 || string(b) != `{"recycle_days":7,"recycle_jobs":100}`+"\n" {
		t.Fatalf("default: %d %q", res.StatusCode, b)
	}
	if res, b := h.do("PUT", "/api/v1/settings/kept-runners", json.RawMessage(`{"recycle_days":3}`), owner, hdr); res.StatusCode != 200 || !strings.Contains(string(b), `"recycle_days":3,"recycle_jobs":100`) {
		t.Fatalf("change: %d %s", res.StatusCode, b)
	}
	if res, _ := h.do("PUT", "/api/v1/settings/kept-runners", json.RawMessage(`{"recycle_jobs":0}`), owner, hdr); res.StatusCode != 400 {
		t.Fatalf("0 jobs: %d, want 400", res.StatusCode)
	}
	if res, b := h.do("PUT", "/api/v1/machines/pc/linux-containers", json.RawMessage(`{"on":false}`), owner, hdr); res.StatusCode != 200 || !strings.Contains(string(b), `"machine_id":"pc","on":false`) {
		t.Fatalf("switch: %d %s", res.StatusCode, b)
	}
	if res, _ := h.do("PUT", "/api/v1/machines/nope/linux-containers", json.RawMessage(`{"on":true}`), owner, hdr); res.StatusCode != 404 {
		t.Fatalf("unknown machine: %d", res.StatusCode)
	}
}
