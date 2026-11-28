package api

import (
	"context"
	"encoding/json"
	"io"
	"log/slog"
	"net/http"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/auth"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/update"
)

// liveUpdate is an engine with an update in progress.
type liveUpdate struct {
	st        update.Status
	cancelled []string
	cancelErr error
}

func (f *liveUpdate) Status(context.Context) update.Status         { return f.st }
func (f *liveUpdate) Check(context.Context) (update.Status, error) { return f.st, nil }
func (f *liveUpdate) Apply(context.Context, update.Kind, bool, string) (update.Status, error) {
	return f.st, nil
}
func (f *liveUpdate) Cancel(_ context.Context, actor string) (update.Status, error) {
	if f.cancelErr != nil {
		return f.st, f.cancelErr
	}
	f.cancelled = append(f.cancelled, actor)
	f.st.State, f.st.Stage = update.StateIdle, nil
	return f.st, nil
}

type abortLifecycle struct {
	fakeLifecycle
	aborted int
}

func (a *abortLifecycle) Abort(context.Context) update.LifecycleStatus {
	a.aborted++
	a.status.State = "review"
	return a.status
}

var at = time.Date(2026, 11, 28, 21, 38, 42, 0, time.UTC)

func waitingUpdate() *liveUpdate {
	return &liveUpdate{st: update.Status{
		Current: "0.1.32", Latest: "0.1.34", Available: true, State: update.StateWaitingForJobs,
		Attempt:       &update.Attempt{ID: "a1", Kind: update.KindUpdate, StartedAt: at},
		Stage:         &update.Stage{Name: update.StageWaitingForJobs, Percent: -1, Version: "0.1.34", At: at},
		NoAnswerSince: at, ServerTime: at.Add(10 * time.Minute),
	}}
}

func progressMux(u UpdateService, l LifecycleService) *http.ServeMux {
	mux := http.NewServeMux()
	Register(mux, Options{Version: "0.1.32", DB: okPinger{}, Logger: slog.New(slog.NewTextHandler(io.Discard, nil)),
		Update: u, Lifecycle: l, Authn: asRole(auth.RoleOwner)})
	return mux
}

// CRSP409: the lifecycle core says installing as soon as it hands the install over, while the engine still
// waits for the drain. The status says the engine's truth: waiting, from and to, and since when the machine
// has not answered.
func TestLifecycleStatusSaysTheEngineStage(t *testing.T) {
	l := &abortLifecycle{fakeLifecycle: fakeLifecycle{status: update.LifecycleStatus{State: "installing", Current: "0.1.32", Available: "0.1.34", Policy: "automatic_when_idle"}}}
	rec := doReq(progressMux(waitingUpdate(), l), "GET", "/api/v1/update/status")
	if rec.Code != 200 {
		t.Fatalf("%d %s", rec.Code, rec.Body)
	}
	var got struct {
		State          string `json:"state"`
		WaitingForJobs bool   `json:"waiting_for_jobs"`
		Progress       *struct {
			Stage         string     `json:"stage"`
			From          string     `json:"from"`
			To            string     `json:"to"`
			Since         time.Time  `json:"since"`
			Percent       *int       `json:"percent"`
			Jobs          int        `json:"jobs"`
			NoAnswerSince *time.Time `json:"no_answer_since"`
			Cancellable   bool       `json:"cancellable"`
		} `json:"progress"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &got); err != nil {
		t.Fatal(err)
	}
	p := got.Progress
	if got.State != "waiting" || !got.WaitingForJobs || p == nil {
		t.Fatalf("state %q waiting %v progress %v", got.State, got.WaitingForJobs, p)
	}
	if p.Stage != "waiting_for_jobs" || p.From != "0.1.32" || p.To != "0.1.34" || !p.Since.Equal(at) || p.Percent != nil ||
		p.NoAnswerSince == nil || !p.NoAnswerSince.Equal(at) || !p.Cancellable {
		t.Fatalf("progress = %+v", *p)
	}
}

// A download reports its percent; installing cannot be cancelled; no update means no progress.
func TestProgressStages(t *testing.T) {
	u := waitingUpdate()
	u.st.State, u.st.NoAnswerSince = update.StateDownloading, time.Time{}
	u.st.Stage = &update.Stage{Name: update.StageDownloading, Percent: 40, Version: "0.1.34", At: at}
	p := progressOf(u.st)
	if p == nil || p.Stage != "downloading" || p.Percent == nil || *p.Percent != 40 || !p.Cancellable || p.NoAnswerSince != nil {
		t.Fatalf("downloading = %+v", p)
	}
	u.st.State = update.StateInstalling
	u.st.Stage = &update.Stage{Name: update.StageInstalling, Percent: 10, Version: "0.1.34", At: at}
	if p := progressOf(u.st); p == nil || p.Stage != "installing" || p.Percent != nil || p.Cancellable {
		t.Fatalf("installing = %+v", p)
	}
	u.st.State = update.StateIdle
	if p := progressOf(u.st); p != nil {
		t.Fatalf("idle has progress %+v", p)
	}
}

// CRSP409: Cancel ends the drain and puts the offer back to review; installing answers 409.
func TestCancelUpdate(t *testing.T) {
	u := waitingUpdate()
	l := &abortLifecycle{fakeLifecycle: fakeLifecycle{status: update.LifecycleStatus{State: "installing", Current: "0.1.32", Available: "0.1.34"}}}
	mux := progressMux(u, l)
	rec := doReq(mux, "POST", "/api/v1/update/cancel")
	if rec.Code != 200 || len(u.cancelled) != 1 || l.aborted != 1 {
		t.Fatalf("%d %s cancelled=%v aborted=%d", rec.Code, rec.Body, u.cancelled, l.aborted)
	}
	u.cancelErr = update.ErrNotCancellable
	rec = doReq(mux, "POST", "/api/v1/update/cancel")
	if rec.Code != http.StatusConflict {
		t.Fatalf("installing: %d %s", rec.Code, rec.Body)
	}
	assertEnvelope(t, rec, CodeConflict)
	if l.aborted != 1 {
		t.Fatal("a refused cancel changed the lifecycle")
	}
}
