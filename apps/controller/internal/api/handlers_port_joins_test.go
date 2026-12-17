package api

import (
	"encoding/json"
	"strings"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api/gen"
)

// portRoute is one LOOK438 console port operation of T5: its id, route and x-auth role.
type portRoute struct {
	ID, Method, Path, Role string
}

// checkPortRoutes asserts each operation is in the contract with its method, path and role, and that authz.go
// gives it the same role (LOOK431 keeps what the T0 stub test proved, now that the routes answer).
func checkPortRoutes(t *testing.T, routes []portRoute) {
	t.Helper()
	byID := map[string]contractOp{}
	for _, op := range loadContractOps(t) {
		byID[op.ID] = op
	}
	for _, want := range routes {
		op, ok := byID[want.ID]
		if !ok {
			t.Errorf("%s: not in the contract", want.ID)
			continue
		}
		if op.Method != want.Method || op.Path != want.Path || op.Auth != want.Role {
			t.Errorf("%s: contract has %s %s as %s, want %s %s as %s", want.ID, op.Method, op.Path, op.Auth, want.Method, want.Path, want.Role)
		}
		if got, ok := roleFor(want.ID); !ok || got != want.Role {
			t.Errorf("%s: authz.go role %q (known %v), want %q", want.ID, got, ok, want.Role)
		}
	}
}

// TestPortJoinsRoutes: the join routes keep their contract route and role (LOOK438, LOOK431).
func TestPortJoinsRoutes(t *testing.T) {
	checkPortRoutes(t, []portRoute{
		{"getJoinPlan", "GET", "/api/v1/join-plan", "admin"},
		{"createJoinLink", "POST", "/api/v1/join-links", "admin"},
		{"getJoinLink", "GET", "/api/v1/join-links/{joinLinkId}", "admin"},
		{"getJoinPage", "GET", "/api/v1/join-pages/{code}", "public"},
	})
}

// TestJoinPlanLinkAndPage: the join plan names what the join does on Windows; a join link has a short code
// and waits; the public page by that code names the machine and lists the installers and opens the link;
// an unknown code or link is 404 (D708, D780).
func TestJoinPlanLinkAndPage(t *testing.T) {
	mux, _, _ := machinesMux(t)
	rec := doM(t, mux, "GET", "/api/v1/join-plan?os=windows&arch=arm64", nil)
	var plan gen.JoinPlan
	if rec.Code != 200 || json.Unmarshal(rec.Body.Bytes(), &plan) != nil {
		t.Fatalf("plan %d %s", rec.Code, rec.Body)
	}
	if plan.Installer.System != "Windows" || plan.Installer.Arch != "arm64" || plan.RunnerTypes[0] != "Windows native" || len(plan.Actions) != 3 ||
		plan.Controller.Address != "pool.lan:8461" {
		t.Fatalf("plan %+v", plan)
	}
	rec = doM(t, mux, "POST", "/api/v1/join-links", map[string]any{"name": "OFFICE-PC", "os": "windows"})
	var link gen.JoinLink
	if rec.Code != 201 || json.Unmarshal(rec.Body.Bytes(), &link) != nil {
		t.Fatalf("link %d %s", rec.Code, rec.Body)
	}
	if len(link.Code) != 7 || !strings.HasSuffix(link.Url, "/add/"+link.Code) || link.State != gen.JoinLinkStateWaiting || link.Progress != gen.JoinLinkProgressWaiting || link.MachineId != nil {
		t.Fatalf("link %+v", link)
	}
	rec = doM(t, mux, "GET", "/api/v1/join-pages/"+link.Code, nil)
	var page gen.JoinPage
	if rec.Code != 200 || json.Unmarshal(rec.Body.Bytes(), &page) != nil || page.Name != "OFFICE-PC" || page.Expired || len(page.Installers) != 3 {
		t.Fatalf("page %d %s", rec.Code, rec.Body)
	}
	rec = doM(t, mux, "GET", "/api/v1/join-links/"+link.Id, nil)
	if rec.Code != 200 || json.Unmarshal(rec.Body.Bytes(), &link) != nil || link.State != gen.JoinLinkStateOpened {
		t.Fatalf("after the page %d %s", rec.Code, rec.Body)
	}
	rec = doM(t, mux, "GET", "/api/v1/join-pages/ZZZ-ZZZ", nil)
	if rec.Code != 404 {
		t.Fatalf("unknown code %d", rec.Code)
	}
	assertEnvelope(t, rec, CodeNotFound)
	if rec := doM(t, mux, "GET", "/api/v1/join-links/jl_nope", nil); rec.Code != 404 {
		t.Fatalf("unknown link %d", rec.Code)
	}
	if rec := doM(t, mux, "POST", "/api/v1/join-links", map[string]any{"name": "", "os": "windows"}); rec.Code != 400 {
		t.Fatalf("empty name %d", rec.Code)
	}
}

// TestMachineJoinStateOnList: a machine this run did not add through a join reads ready with no needs (D807).
func TestMachineJoinStateOnList(t *testing.T) {
	mux, _, _ := machinesMux(t)
	rec := doM(t, mux, "GET", "/api/v1/machines", nil)
	var list gen.MachineList
	if rec.Code != 200 || json.Unmarshal(rec.Body.Bytes(), &list) != nil || len(list.Items) != 1 {
		t.Fatalf("%d %s", rec.Code, rec.Body)
	}
	m := list.Items[0]
	if m.JoinState == nil || *m.JoinState != gen.MachineJoinStateReady || m.Needs == nil || len(*m.Needs) != 0 {
		t.Fatalf("join state %v needs %v", m.JoinState, m.Needs)
	}
}
