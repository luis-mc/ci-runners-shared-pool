package api

import (
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/update"
)

// CRSP423 and CRSP418: the steps, the bytes and the log lines reach the API answer.
func TestToGenUpdateCarriesStepsBytesAndLogLines(t *testing.T) {
	at := time.Unix(1_800_000_000, 0).UTC()
	st := update.Status{
		Current: "0.1.32", Latest: "0.1.38", State: update.StateDownloading, Error: "the installer returned 1603",
		Stage: &update.Stage{Name: update.StageDownloading, Percent: 40, BytesDone: 4 << 20, BytesTotal: 10 << 20, At: at},
		Steps: []update.Step{
			{Key: update.StepDownload, State: update.StepRunning, Began: at, BytesDone: 4 << 20, BytesTotal: 10 << 20, Percent: -1},
			{Key: update.StepWaitForJobs, State: update.StepTodo, Percent: -1},
			{Key: update.StepInstall, State: update.StepRunning, Percent: 30, WaitingOn: update.WaitInstaller, WaitingName: "Windows Update"},
			{Key: update.StepWaitForJobs, State: update.StepRunning, Percent: -1, WaitingOn: update.WaitJobs, Jobs: []update.Job{{Repository: "o/r", RunID: 5, Job: "build"}}},
		},
		ErrorLines: []string{"level=WARN msg=\"update refused or failed\""},
	}
	out := toGenUpdate(st)
	if out.Steps == nil || len(*out.Steps) != 4 {
		t.Fatalf("steps: %+v", out.Steps)
	}
	d := (*out.Steps)[0]
	if d.BeganAt == nil || d.BytesDone == nil || *d.BytesTotal != 10<<20 || d.Percent != nil {
		t.Fatalf("download step: %+v", d)
	}
	if w := (*out.Steps)[2]; w.WaitingOn == nil || string(*w.WaitingOn) != "installer" || *w.WaitingName != "Windows Update" || *w.Percent != 30 {
		t.Fatalf("install step: %+v", w)
	}
	if j := (*out.Steps)[3]; j.Jobs == nil || (*j.Jobs)[0].RunId != 5 {
		t.Fatalf("wait step names the job: %+v", j)
	}
	if out.ErrorLines == nil || len(*out.ErrorLines) != 1 || out.Stage.BytesDone == nil {
		t.Fatalf("log lines and stage bytes: %+v", out)
	}
	if empty := toGenUpdate(update.Status{}); empty.Steps != nil || empty.ErrorLines != nil {
		t.Fatal("nothing ran: no steps, no lines")
	}
}

func TestToGenLifecycleCarriesRefusalCauseAndLines(t *testing.T) {
	out := toGenLifecycle(update.LifecycleStatus{State: "refused", Refusal: update.RefusedBusy, Cause: "an update or restart is already running", LogLines: []string{"x"}})
	if out.Refusal == nil || *out.Refusal != "busy" || out.Cause == nil || out.LogLines == nil {
		t.Fatalf("%+v", out)
	}
	if plain := toGenLifecycle(update.LifecycleStatus{State: "up_to_date"}); plain.Refusal != nil || plain.Cause != nil || plain.LogLines != nil {
		t.Fatal("nothing to say when nothing failed")
	}
}
