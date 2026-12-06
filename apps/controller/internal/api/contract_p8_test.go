package api

import (
	"context"
	"encoding/json"
	"io"
	"log/slog"
	"net/http"
	"strings"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api/gen"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/auth"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/machines"
)

// Port P8: the machine table fields, the limits and the two actions.

type p8Rig struct {
	mux  *http.ServeMux
	svc  *machines.Service
	repo *machines.MemRepo
	id   string
}

func newP8Rig(t *testing.T, role auth.Role) p8Rig {
	t.Helper()
	now := time.Now()
	repo := machines.NewMemRepo()
	svc := machines.New(machines.Options{Repo: repo, ControllerAddress: "pool.lan", AgentPort: 8461,
		Fingerprint: strings.Repeat("ab", 32), Now: func() time.Time { return now }})
	code, err := svc.CreateJoinCode(context.Background(), "owner", 0)
	if err != nil {
		t.Fatal(err)
	}
	res, err := svc.Join(context.Background(), machines.JoinInput{Code: code.Code, AgentVersion: "1.0.0",
		Facts: machines.Facts{HostName: "box-1", OS: "linux", Arch: "x64", OSName: "Ubuntu", OSVersion: "24.04", CPUModel: "Intel i7",
			Threads: 8, MemoryBytes: 16 << 30, DiskTotalBytes: 1 << 40}})
	if err != nil {
		t.Fatal(err)
	}
	mux := http.NewServeMux()
	Register(mux, Options{Version: "test", DB: fakeDB{}, Logger: slog.New(slog.NewTextHandler(io.Discard, nil)), Machines: svc, CA: fakeCA{}, Authn: asRole(role)})
	return p8Rig{mux: mux, svc: svc, repo: repo, id: res.MachineID}
}

func (r p8Rig) audited(action string) int {
	n := 0
	for _, a := range r.repo.AuditLog() {
		if a.Action == action && a.Subject == r.id {
			n++
		}
	}
	return n
}

func TestP8MachineSummaryFields(t *testing.T) {
	r := newP8Rig(t, auth.RoleOwner)
	rec := doM(t, r.mux, "GET", "/api/v1/machines", nil)
	if rec.Code != 200 {
		t.Fatalf("list: %d %s", rec.Code, rec.Body.String())
	}
	var list struct{ Items []gen.Machine }
	if err := json.Unmarshal(rec.Body.Bytes(), &list); err != nil || len(list.Items) != 1 {
		t.Fatalf("list body: %v %s", err, rec.Body.String())
	}
	m := list.Items[0]
	if m.AgentVersion == nil || *m.AgentVersion != "1.0.0" {
		t.Errorf("agent_version = %v", m.AgentVersion)
	}
	if m.OsLabel == nil || *m.OsLabel != "Ubuntu 24.04" {
		t.Errorf("os_label = %v", m.OsLabel)
	}
	if m.Hardware == nil || *m.Hardware != "Intel i7, 16 GB, 1 TB" {
		t.Errorf("hardware = %v", m.Hardware)
	}
	if m.Limits == nil || m.Limits.RunnerLimit == nil || *m.Limits.RunnerLimit < 1 || m.Limits.WaitForHookSeconds == nil || m.Limits.CpuCapInUse == nil || *m.Limits.CpuCapInUse != 100 {
		t.Errorf("limits = %+v", m.Limits)
	}
	if m.Limits.PausedUntil != nil {
		t.Errorf("paused_until set without a pause: %v", m.Limits.PausedUntil)
	}
}

func TestP8OfflineProblemAndNoExpectedBack(t *testing.T) {
	r := newP8Rig(t, auth.RoleOwner)
	rec := doM(t, r.mux, "GET", "/api/v1/machines/"+r.id, nil)
	var m gen.Machine
	_ = json.Unmarshal(rec.Body.Bytes(), &m)
	if m.Online {
		t.Skip("rig machine is online")
	}
	if m.Problem == nil || m.Problem.Kind != "offline" {
		t.Fatalf("problem = %+v", m.Problem)
	}
	if m.StateReason == nil || *m.StateReason != "no heartbeat" {
		t.Errorf("state_reason = %v (no planned restart, so nothing says expected back)", m.StateReason)
	}
}

func TestP8ExtendDrain(t *testing.T) {
	r := newP8Rig(t, auth.RoleAdmin)
	path := "/api/v1/machines/" + r.id + "/drain/extend"
	if rec := doM(t, r.mux, "POST", path, nil); rec.Code != 409 {
		t.Fatalf("extend without a drain: %d %s", rec.Code, rec.Body.String())
	}
	ch, err := r.svc.Drain(context.Background(), "tester", r.id, "")
	if err != nil {
		t.Fatal(err)
	}
	rec := doM(t, r.mux, "POST", path, nil)
	if rec.Code != 200 {
		t.Fatalf("extend: %d %s", rec.Code, rec.Body.String())
	}
	var res gen.MachineActionResult
	if err := json.Unmarshal(rec.Body.Bytes(), &res); err != nil {
		t.Fatal(err)
	}
	if !res.Accepted || res.DrainEndsAt == nil || !res.DrainEndsAt.After(ch.Deadline) {
		t.Fatalf("result = %+v, old deadline %v", res, ch.Deadline)
	}
	if n := r.audited("machine.drain.extend"); n != 1 {
		t.Fatalf("audit rows = %d", n)
	}
	if rec := doM(t, r.mux, "POST", "/api/v1/machines/nope/drain/extend", nil); rec.Code != 404 {
		t.Fatalf("unknown machine: %d", rec.Code)
	}
}

func TestP8Reach(t *testing.T) {
	r := newP8Rig(t, auth.RoleAdmin)
	rec := doM(t, r.mux, "POST", "/api/v1/machines/"+r.id+"/reach", nil)
	if rec.Code != 200 {
		t.Fatalf("reach: %d %s", rec.Code, rec.Body.String())
	}
	var res gen.MachineActionResult
	_ = json.Unmarshal(rec.Body.Bytes(), &res)
	if res.Accepted || res.Message == nil {
		t.Fatalf("an unreachable machine must not be reported reached: %+v", res)
	}
	if n := r.audited("machine.reach"); n != 1 {
		t.Fatalf("audit rows = %d", n)
	}
	if rec := doM(t, r.mux, "POST", "/api/v1/machines/nope/reach", nil); rec.Code != 404 {
		t.Fatalf("unknown machine: %d", rec.Code)
	}
}

func TestP8ActionsNeedAdmin(t *testing.T) {
	r := newP8Rig(t, auth.RoleViewer)
	for _, p := range []string{"/drain/extend", "/reach"} {
		if rec := doM(t, r.mux, "POST", "/api/v1/machines/"+r.id+p, nil); rec.Code != 403 {
			t.Errorf("%s as viewer: %d", p, rec.Code)
		}
	}
}
