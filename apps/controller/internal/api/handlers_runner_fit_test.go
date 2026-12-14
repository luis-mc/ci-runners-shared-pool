package api

import (
	"context"
	"encoding/json"
	"net/http"
	"strings"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runnerfit"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runners"
)

// fitRunners is the runners fake plus the room answer.
type fitRunners struct {
	*fakeRunners
	ans                     runnerfit.Answer
	err                     error
	machine, os, kind, size string
	planErr                 error
}

func (f *fitRunners) Fit(_ context.Context, machineID, os, kind, size string) (runnerfit.Answer, error) {
	f.machine, f.os, f.kind, f.size = machineID, os, kind, size
	return f.ans, f.err
}

func (f *fitRunners) PlanAdd(ctx context.Context, req runners.AddRequest, actor string) (runners.Plan, error) {
	if f.planErr != nil {
		return runners.Plan{}, f.planErr
	}
	return f.fakeRunners.PlanAdd(ctx, req, actor)
}

func fitAnswer() runnerfit.Answer {
	return runnerfit.Answer{
		Known: true, Class: "medium", OS: "linux", Kind: "persistent", Need: runnerfit.Need{CPUs: 4, MemoryGiB: 8},
		Held:     []runnerfit.Held{{Class: "small", Count: 1, CPUs: 2, MemoryGiB: 4}, {Class: "medium", Count: 2, CPUs: 8, MemoryGiB: 16}},
		HeldCPUs: 10, HeldMemoryGiB: 20, CapCPUs: 16, CapMemoryGiB: 32, FitsMore: 2, Recommended: 2,
		ReasonCode: runnerfit.ReasonNoHistory, Reason: "no job history yet", Basis: runnerfit.BasisMeasured,
	}
}

func TestRunnerFitAnswer(t *testing.T) {
	f := &fitRunners{fakeRunners: sample(), ans: fitAnswer()}
	rec := do(runnersMux(f), http.MethodGet, "/api/v1/machines/m1/runner-fit?os=linux&kind=persistent", "")
	if rec.Code != http.StatusOK {
		t.Fatalf("%d %s", rec.Code, rec.Body)
	}
	if f.machine != "m1" || f.os != "linux" || f.kind != "persistent" || f.size != "" {
		t.Fatalf("args %q %q %q %q", f.machine, f.os, f.kind, f.size)
	}
	var got map[string]any
	if err := json.Unmarshal(rec.Body.Bytes(), &got); err != nil {
		t.Fatal(err)
	}
	if got["known"] != true || got["size"] != "medium" || got["fits_more"] != float64(2) || got["recommended"] != float64(2) ||
		got["basis"] != "measured" || got["reason"] != "no job history yet" || got["reason_code"] != "no_job_history" ||
		got["reserved_cpus"] != float64(10) || got["reserved_memory_gib"] != float64(20) ||
		got["capacity_cpus"] != float64(16) || got["capacity_memory_gib"] != float64(32) {
		t.Fatalf("%s", rec.Body)
	}
	need := got["need"].(map[string]any)
	if need["cpus"] != float64(4) || need["memory_gib"] != float64(8) {
		t.Fatalf("need %v", need)
	}
	if _, ok := need["disk_gib"]; ok {
		t.Fatalf("disk is left out when unknown: %v", need)
	}
	held := got["held"].([]any)
	if len(held) != 2 || held[1].(map[string]any)["size"] != "medium" || held[1].(map[string]any)["count"] != float64(2) {
		t.Fatalf("held %v", held)
	}
	for _, k := range []string{"short", "frees", "over_budget", "peak_jobs"} {
		if _, ok := got[k]; ok {
			t.Fatalf("%s must be left out: %s", k, rec.Body)
		}
	}
}

func TestRunnerFitPassesTheSize(t *testing.T) {
	f := &fitRunners{fakeRunners: sample(), ans: fitAnswer()}
	f.ans.OS, f.ans.Kind, f.ans.Class = "windows", "ephemeral", "large"
	rec := do(runnersMux(f), http.MethodGet, "/api/v1/machines/m1/runner-fit?os=windows&kind=ephemeral&size=large", "")
	if rec.Code != http.StatusOK || f.size != "large" || f.os != "windows" || f.kind != "ephemeral" {
		t.Fatalf("%d %s size=%q", rec.Code, rec.Body, f.size)
	}
}

func TestRunnerFitNoRoomSaysWhyAndWhatFrees(t *testing.T) {
	a := fitAnswer()
	a.FitsMore, a.Recommended, a.Short, a.ReasonCode, a.Reason = 0, 0, runnerfit.ShortMemory, runnerfit.ReasonNoRoom, "the memory budget is used up; CPUs are not the limit"
	a.PeakJobs = 3
	a.Frees = []runnerfit.Frees{{Kind: runnerfit.FreesSmaller, Class: "small", Text: "choose a smaller size"}, {Kind: runnerfit.FreesRemove, Text: "remove a runner"}, {Kind: runnerfit.FreesBudget, Text: "raise the pool budget in Pool configuration"}}
	a.IsOver, a.Over = true, runnerfit.Overage{CPUs: 4, MemoryGiB: 8, Text: "the runners reserve more"}
	f := &fitRunners{fakeRunners: sample(), ans: a}
	rec := do(runnersMux(f), http.MethodGet, "/api/v1/machines/m1/runner-fit?os=linux&kind=persistent", "")
	var got map[string]any
	if err := json.Unmarshal(rec.Body.Bytes(), &got); err != nil {
		t.Fatal(err)
	}
	frees := got["frees"].([]any)
	if got["fits_more"] != float64(0) || got["short"] != "memory" || len(frees) != 3 || frees[0].(map[string]any)["size"] != "small" ||
		frees[2].(map[string]any)["kind"] != "larger_budget" || got["peak_jobs"] != float64(3) {
		t.Fatalf("%s", rec.Body)
	}
	ob := got["over_budget"].(map[string]any)
	if ob["cpus"] != float64(4) || ob["memory_gib"] != float64(8) {
		t.Fatalf("%v", ob)
	}
}

func TestRunnerFitUnknownBudgetLeavesOutTheNumbers(t *testing.T) {
	a := runnerfit.Answer{Class: "medium", Need: runnerfit.Need{CPUs: 4, MemoryGiB: 8}, Basis: runnerfit.BasisUnknown, ReasonCode: runnerfit.ReasonUnknown, Reason: "not known yet"}
	f := &fitRunners{fakeRunners: sample(), ans: a}
	rec := do(runnersMux(f), http.MethodGet, "/api/v1/machines/m1/runner-fit?os=linux&kind=persistent", "")
	var got map[string]any
	_ = json.Unmarshal(rec.Body.Bytes(), &got)
	if rec.Code != http.StatusOK || got["known"] != false || got["basis"] != "unknown" {
		t.Fatalf("%d %s", rec.Code, rec.Body)
	}
	for _, k := range []string{"fits_more", "recommended", "capacity_cpus", "capacity_memory_gib"} {
		if _, ok := got[k]; ok {
			t.Fatalf("%s must be left out: %s", k, rec.Body)
		}
	}
}

func TestRunnerFitErrorsAndNoService(t *testing.T) {
	f := &fitRunners{fakeRunners: sample(), err: runners.ErrNotFound}
	if rec := do(runnersMux(f), http.MethodGet, "/api/v1/machines/zz/runner-fit?os=linux&kind=persistent", ""); rec.Code != http.StatusNotFound {
		t.Fatalf("%d %s", rec.Code, rec.Body)
	}
	f.err = &runners.RefusalError{Reason: "size class \"huge\" is not one of small, medium, large, xl"}
	if rec := do(runnersMux(f), http.MethodGet, "/api/v1/machines/m1/runner-fit?os=linux&kind=persistent", ""); rec.Code != http.StatusConflict {
		t.Fatalf("%d %s", rec.Code, rec.Body)
	}
	// A runners service without the room answer is "not built", never a crash.
	if rec := do(runnersMux(sample()), http.MethodGet, "/api/v1/machines/m1/runner-fit?os=linux&kind=persistent", ""); rec.Code != http.StatusNotImplemented {
		t.Fatalf("%d %s", rec.Code, rec.Body)
	}
}

func TestPlanRefusedWhenItDoesNotFit(t *testing.T) {
	in := base2()
	in.Budget = runnerfit.Budget{Known: true, CPUs: 8, MemoryGiB: 16, Basis: runnerfit.BasisMeasured}
	err := runnerfit.Check(in, 4)
	dn, ok := err.(*runnerfit.DoesNotFit)
	if !ok {
		t.Fatalf("%v", err)
	}
	f := &fitRunners{fakeRunners: sample(), planErr: &runners.FitError{DoesNotFit: dn}}
	body := `{"os":"linux","kind":"persistent","machine_id":"m1","count":4,"size":"medium"}`
	rec := do(runnersMux(f), http.MethodPost, "/api/v1/runner-plans", body)
	if rec.Code != http.StatusConflict {
		t.Fatalf("%d %s", rec.Code, rec.Body)
	}
	assertEnvelope(t, rec, CodeRunnersDoNotFit)
	if !strings.Contains(rec.Body.String(), "box has room for 2 more medium runners; asked for 4") {
		t.Fatalf("%s", rec.Body)
	}
	var env struct {
		Error struct {
			Details []struct{ Kind, Text string } `json:"details"`
		} `json:"error"`
	}
	_ = json.Unmarshal(rec.Body.Bytes(), &env)
	if len(env.Error.Details) < 2 || env.Error.Details[0].Kind != "fits_more" || env.Error.Details[0].Text != "2" || env.Error.Details[1].Kind != "asked" || env.Error.Details[1].Text != "4" {
		t.Fatalf("the numbers are in the details: %s", rec.Body)
	}
}

func TestPlanPassesTheSize(t *testing.T) {
	f := &fitRunners{fakeRunners: sample()}
	body := `{"os":"linux","kind":"persistent","machine_id":"m1","count":1,"size":"large"}`
	rec := do(runnersMux(f), http.MethodPost, "/api/v1/runner-plans", body)
	if rec.Code != http.StatusCreated || f.lastAdd.Size != "large" {
		t.Fatalf("%d %s size=%q", rec.Code, rec.Body, f.lastAdd.Size)
	}
}

func base2() runnerfit.Inputs {
	return runnerfit.Inputs{MachineName: "box", HostOS: "linux", OS: "linux", Kind: "persistent", Class: "medium",
		Table: []runnerfit.Class{{Name: "small", CPUs: 2, MemoryGiB: 4}, {Name: "medium", CPUs: 4, MemoryGiB: 8}}}
}
