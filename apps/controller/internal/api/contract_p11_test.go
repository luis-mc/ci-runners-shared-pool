package api

import (
	"encoding/json"
	"net/http"
	"strings"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/auth"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/machines"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/repos"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runners"
)

// P11 (Q-S2): overflow_after_minutes is read, written, range-checked (0 is off)
// and leaves an audit row.
func TestP11SettingsOverflowAfterMinutes(t *testing.T) {
	e := newOpsEnv(t)
	if rec := e.do("GET", "/api/v1/settings", ""); rec.Code != 200 || !strings.Contains(rec.Body.String(), `"overflow_after_minutes":0`) {
		t.Fatalf("default: %d %s", rec.Code, rec.Body)
	}
	if rec := e.do("PATCH", "/api/v1/settings", `{"overflow_after_minutes":15}`); rec.Code != 200 || !strings.Contains(rec.Body.String(), `"overflow_after_minutes":15`) {
		t.Fatalf("patch: %d %s", rec.Code, rec.Body)
	}
	if rec := e.do("PATCH", "/api/v1/settings", `{"overflow_after_minutes":2000}`); rec.Code != 400 {
		t.Fatalf("range: %d %s", rec.Code, rec.Body)
	}
	if rec := e.do("PATCH", "/api/v1/settings", `{"overflow_after_minutes":-1}`); rec.Code != 400 {
		t.Fatalf("negative: %d %s", rec.Code, rec.Body)
	}
	if rec := e.do("GET", "/api/v1/audit?action=settings.update", ""); !strings.Contains(rec.Body.String(), "overflow_after_minutes") {
		t.Fatalf("no audit row: %s", rec.Body)
	}
}

// P11: every class answers good_for.
func TestP11RunnerClassGoodFor(t *testing.T) {
	svc := &runners.ClassService{Store: &classMem{c: runners.TableSizes()}}
	rec := do(classMux(t, auth.RoleViewer, svc), http.MethodGet, "/api/v1/runner-classes", "")
	if rec.Code != 200 {
		t.Fatalf("%d %s", rec.Code, rec.Body)
	}
	var out struct {
		Classes []struct {
			Class   string `json:"class"`
			GoodFor string `json:"good_for"`
		} `json:"classes"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &out); err != nil {
		t.Fatal(err)
	}
	if len(out.Classes) != 4 {
		t.Fatalf("body %s", rec.Body)
	}
	for _, c := range out.Classes {
		if c.GoodFor == "" {
			t.Errorf("%s has no good_for", c.Class)
		}
	}
}

// P11: the repository answers fallback_mode, archived, pool_off_at and checked_at.
func TestP11RepositorySetupFields(t *testing.T) {
	at := time.Date(2026, 12, 1, 10, 0, 0, 0, time.UTC)
	v := repos.RepositoryView{
		Repository: repos.Repository{ID: 1, FullName: "o/r", Owner: "o", Name: "r", Visibility: "private", Archived: true, PoolChangedAt: at},
		Variables:  []repos.ManagedVariable{{Name: "CRSP_RUNS_ON_LINUX", CheckedAt: at.Add(time.Hour)}, {Name: "CRSP_RUNS_ON_WINDOWS", CheckedAt: at}},
	}
	got := toRepository(v)
	if got.FallbackMode == nil || string(*got.FallbackMode) != "follow" {
		t.Fatalf("mode %v", got.FallbackMode)
	}
	if got.Archived == nil || !*got.Archived || got.PoolOffAt == nil || !got.PoolOffAt.Equal(at) || got.CheckedAt == nil || !got.CheckedAt.Equal(at.Add(time.Hour)) {
		t.Fatalf("fields %+v", got)
	}
	v.Policy.HostedFallback, v.PoolOn = true, true
	got = toRepository(v)
	if string(*got.FallbackMode) != "allow" || got.PoolOffAt != nil {
		t.Fatalf("allow/on: %+v", got)
	}
}

// P11: a joined machine is `ready` at its first heartbeat and `runners_ready`
// once its agent reports a runner service.
func TestP11JoinProgress(t *testing.T) {
	if _, ok := joinProgressOf(machines.View{}); ok {
		t.Fatal("an offline machine has no progress")
	}
	v := machines.View{Machine: machines.Machine{Online: true}}
	if p, ok := joinProgressOf(v); !ok || string(p) != "ready" {
		t.Fatalf("online: %v %v", p, ok)
	}
	v.RunnerServices = []machines.RunnerService{{}}
	if p, ok := joinProgressOf(v); !ok || string(p) != "runners_ready" {
		t.Fatalf("with runners: %v %v", p, ok)
	}
}
