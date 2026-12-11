package update

import (
	"context"
	"errors"
	"os"
	"path/filepath"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/update/lifecycle"
)

// ---- CRSP421: a refusal before the install is a refusal, never a rollback

type refusingEnv struct {
	err error
}

func (e *refusingEnv) Get(string) ([]byte, error)                 { return nil, errors.New("unused") }
func (e *refusingEnv) Package(lifecycle.Manifest) (string, error) { return "aa", nil }
func (e *refusingEnv) Install(lifecycle.Manifest, string, bool) (bool, error) {
	return true, e.err
}

func TestRefusalBeforeInstallIsNotARollback(t *testing.T) {
	t.Parallel()
	for _, tc := range []struct {
		name string
		err  error
		want string
	}{
		{"busy", ErrBusy, RefusedBusy},
		{"no update", ErrNoUpdate, RefusedNoUpdate},
		{"lock taken", ErrInProgress, RefusedLocked},
		{"drain refused", &Refused{Reason: RefusedDrain, Err: errors.New("the machine is gone")}, RefusedDrain},
		{"no drain service", ErrNoDrainer, RefusedNoDrainSrvc},
	} {
		t.Run(tc.name, func(t *testing.T) {
			r := AsRefusal(tc.err)
			if r == nil || r.Refusal() != tc.want {
				t.Fatalf("AsRefusal(%v) = %v, want reason %s", tc.err, r, tc.want)
			}
			e := &refusingEnv{err: r}
			u := lifecycle.New("1.0.0", true, lifecycle.PolicyAskFirst, nil, "stable", true, 1_000_000, "", nil, 1, e, nil)
			u.Offered = &lifecycle.Manifest{Version: "1.1.0", SHA256: "aa", URL: "https://x/pkg"}
			u.State = "review"
			u.Install("octo", false, true)
			if u.State != "refused" || u.Refusal != tc.want {
				t.Fatalf("state %s refusal %q, want refused/%s", u.State, u.Refusal, tc.want)
			}
			if u.Failures != 0 || u.RetryAt != nil {
				t.Fatalf("a refusal counts no failure: %d %v", u.Failures, u.RetryAt)
			}
			for _, row := range u.Rows {
				if row.Kind == "rollback" || row.Result == "rolled_back" {
					t.Fatalf("a refusal is never a rollback: %+v", row)
				}
			}
		})
	}
}

func TestAsRefusalIgnoresRealFailures(t *testing.T) {
	t.Parallel()
	if AsRefusal(errors.New("self-test failed")) != nil || AsRefusal(nil) != nil {
		t.Fatal("only the refusals before an install are refusals")
	}
}

func TestServiceInstallRefusedByBusyEngineShowsTheReasonNotARollback(t *testing.T) {
	t.Parallel()
	f := newSvc(t, true, true)
	f.svc.o.Engine = &busyEngine{fakeEngine: f.eng}
	f.svc.SetPolicy(context.Background(), lifecycle.PolicyAskFirst, nil) //nolint:errcheck // test
	f.svc.Check(context.Background(), "octo")                            //nolint:errcheck // test
	st, err := f.svc.Install(context.Background(), "octo", false, "1.1.0")
	if err != nil {
		t.Fatal(err)
	}
	if st.State != "refused" || st.Refusal != RefusedBusy || st.Failures != nil {
		t.Fatalf("state %s refusal %q failures %+v", st.State, st.Refusal, st.Failures)
	}
	if !strings.Contains(st.Cause, "already running") {
		t.Fatalf("the cause says what blocks: %q", st.Cause)
	}
	for _, r := range f.rows {
		if r.Kind == "rollback" {
			t.Fatalf("rollback row on a refusal: %+v", r)
		}
	}
}

type busyEngine struct{ *fakeEngine }

func (b *busyEngine) Apply(context.Context, Kind, bool, string) (Status, error) {
	return Status{}, ErrBusy
}

// A drain that is refused is a refusal: no failure counted, the lock is released.
type refusingDrainer struct{ *fakeDrainer }

func (refusingDrainer) BeginDrain(context.Context, Kind, string) error {
	return errors.New("the machine did not accept the drain")
}

func TestDrainRefusedIsARefusalAndCountsNoFailure(t *testing.T) {
	t.Parallel()
	h := newHarness(t, "windows", false, true)
	h.m.o.Drainer = refusingDrainer{h.d}
	_, err := h.m.Apply(context.Background(), KindUpdate, true, "octo")
	r := AsRefusal(err)
	if r == nil || r.Reason != RefusedDrain {
		t.Fatalf("want a drain refusal, got %v", err)
	}
	if f := readFailures(h.m.o.Dir); f.Count != 0 {
		t.Fatalf("a refusal counts no failure: %+v", f)
	}
	if _, serr := os.Stat(filepath.Join(h.m.o.Dir, LockFile)); !os.IsNotExist(serr) {
		t.Fatal("the lock must be released")
	}
	if st := h.m.Status(context.Background()); st.Error == "" || len(st.ErrorLines) == 0 && st.Stage == nil {
		t.Fatalf("the cause shows: %+v", st)
	}
}

// ---- CRSP421: cancelling a drain ends the update that waits on it

// signalDrainer tells a test when the drain is cancelled, so it waits on a signal, not a sleep.
type signalDrainer struct {
	*fakeDrainer
	cancelled chan struct{}
}

func (d *signalDrainer) CancelDrain(ctx context.Context, actor string) error {
	err := d.fakeDrainer.CancelDrain(ctx, actor)
	d.cancelled <- struct{}{}
	return err
}

type openDrainer struct {
	*fakeDrainer
	open atomic.Bool
}

func (d *openDrainer) DrainOpen(context.Context, Kind) (bool, error) { return d.open.Load(), nil }

func TestResumeEndsTheUpdateThatWaits(t *testing.T) {
	t.Parallel()
	h := newHarness(t, "windows", false, true)
	ctx := context.Background()
	if _, err := h.m.Apply(ctx, KindUpdate, true, "octo"); err != nil {
		t.Fatal(err)
	}
	if st := h.m.Status(ctx); st.State != StateWaitingForJobs {
		t.Fatalf("setup: %s", st.State)
	}
	if !h.m.DrainCancelled(KindUpdate, "luis") {
		t.Fatal("the waiting update must end")
	}
	st := h.m.Status(ctx)
	if st.State != StateIdle || !strings.Contains(st.Error, "resumed") || !strings.Contains(st.Error, "nothing changed") {
		t.Fatalf("idle with a clear message: %s %q", st.State, st.Error)
	}
	if h.d.cancelCount() != 0 {
		t.Fatal("the drain is already ended; the manager must not cancel it again")
	}
	if _, err := os.Stat(filepath.Join(h.m.o.Dir, LockFile)); !os.IsNotExist(err) {
		t.Fatal("the lock must be released")
	}
	if _, err := h.m.Apply(ctx, KindUpdate, true, "octo"); err != nil {
		t.Fatalf("a new update starts: %v", err)
	}
}

func TestDrainCancelledIgnoresOtherKindsAndIdle(t *testing.T) {
	t.Parallel()
	h := newHarness(t, "windows", false, true)
	ctx := context.Background()
	if h.m.DrainCancelled(KindUpdate, "x") {
		t.Fatal("nothing waits")
	}
	if _, err := h.m.Apply(ctx, KindUpdate, true, "octo"); err != nil {
		t.Fatal(err)
	}
	if h.m.DrainCancelled(KindRestart, "x") {
		t.Fatal("a restart's drain is not this update's")
	}
}

func TestReconcileEndsAWaitWhoseDrainIsGone(t *testing.T) {
	t.Parallel()
	h := newHarness(t, "windows", false, true)
	d := &openDrainer{fakeDrainer: h.d}
	d.open.Store(true)
	h.m.o.Drainer = d
	ctx := context.Background()
	if _, err := h.m.Apply(ctx, KindUpdate, true, "octo"); err != nil {
		t.Fatal(err)
	}
	h.m.Reconcile(ctx)
	h.m.Reconcile(ctx)
	if st := h.m.Status(ctx); st.State != StateWaitingForJobs {
		t.Fatalf("an open drain keeps the wait: %s", st.State)
	}
	d.open.Store(false)
	h.m.Reconcile(ctx)
	if st := h.m.Status(ctx); st.State != StateWaitingForJobs {
		t.Fatalf("one missed look is not enough: %s", st.State)
	}
	h.m.Reconcile(ctx)
	if st := h.m.Status(ctx); st.State != StateIdle || st.Error == "" {
		t.Fatalf("a lost drain ends the wait: %s %q", st.State, st.Error)
	}
}

// A job that runs after the idle answer keeps the drain waiting, and its limit timer keeps running,
// so an automatic update never waits for good (CRSP421).
func TestOnIdleWithAJobKeepsTheTimer(t *testing.T) {
	t.Parallel()
	h := newHarness(t, "windows", true, true)
	h.m.o.AutoDrainLimit = 50 * time.Millisecond
	cd := &signalDrainer{fakeDrainer: h.d, cancelled: make(chan struct{}, 1)}
	h.m.o.Drainer = cd
	h.d.jobs = []Job{{Repository: "o/r", RunID: 1, Job: "build"}}
	ctx := context.Background()
	if _, err := h.m.Apply(ctx, KindUpdate, true, "auto-update"); err != nil {
		t.Fatal(err)
	}
	if err := h.m.OnIdle(ctx, KindUpdate); !errors.Is(err, ErrNotIdle) {
		t.Fatalf("want ErrNotIdle, got %v", err)
	}
	select {
	case <-cd.cancelled:
	case <-time.After(5 * time.Second):
		t.Fatal("the limit timer never ended the wait")
	}
	st := h.m.Status(ctx)
	if st.State != StateIdle || !strings.Contains(st.Error, "did not end within") {
		t.Fatalf("the limit timer must still end the wait: %s %q", st.State, st.Error)
	}
	if h.d.cancelCount() != 1 {
		t.Fatalf("the drain must be cancelled once: %d", h.d.cancelCount())
	}
}

// ---- CRSP423: every step by name, from the real stage data

func TestStepsOfARunningUpdateFollowTheStage(t *testing.T) {
	t.Parallel()
	at := time.Unix(1_800_000_000, 0).UTC()
	began := map[string]time.Time{
		StageDownloading: at, StageVerifying: at.Add(20 * time.Second), StageWaitingForJobs: at.Add(30 * time.Second),
	}
	st := Status{
		Attempt:     &Attempt{ID: "a1", Kind: KindUpdate, StartedAt: at},
		Stage:       &Stage{Name: StageWaitingForJobs, Percent: -1, At: at.Add(30 * time.Second), Began: began},
		RunningJobs: []Job{{Repository: "o/r", RunID: 7, Job: "build"}},
	}
	got := BuildSteps(st)
	want := []struct{ key, state string }{
		{StepDownload, StepDone}, {StepVerify, StepDone}, {StepWaitForJobs, StepRunning},
		{StepInstall, StepTodo}, {StepRestart, StepTodo}, {StepSelfTest, StepTodo},
	}
	if len(got) != len(want) {
		t.Fatalf("steps: %+v", got)
	}
	for i, w := range want {
		if got[i].Key != w.key || got[i].State != w.state {
			t.Fatalf("step %d: %+v, want %s %s", i, got[i], w.key, w.state)
		}
	}
	if !got[0].Ended.Equal(began[StageVerifying]) || !got[0].Began.Equal(at) {
		t.Fatalf("a finished step has its times: %+v", got[0])
	}
	if w := got[2]; w.WaitingOn != WaitJobs || len(w.Jobs) != 1 || w.Jobs[0].RunID != 7 || !w.Began.Equal(began[StageWaitingForJobs]) {
		t.Fatalf("the wait names the job and says since when: %+v", w)
	}
}

func TestStepsDownloadHasBytes(t *testing.T) {
	t.Parallel()
	at := time.Unix(1_800_000_000, 0).UTC()
	st := Status{Stage: &Stage{Name: StageDownloading, Percent: 40, BytesDone: 4 << 20, BytesTotal: 10 << 20, At: at, Began: map[string]time.Time{StageDownloading: at}}}
	s := BuildSteps(st)[0]
	if s.State != StepRunning || s.BytesDone != 4<<20 || s.BytesTotal != 10<<20 {
		t.Fatalf("download step: %+v", s)
	}
}

func TestStepsWaitingInstallerNamesIt(t *testing.T) {
	t.Parallel()
	at := time.Unix(1_800_000_000, 0).UTC()
	st := Status{Stage: &Stage{Name: StageWaitingInstaller, WaitingFor: "Windows Update", Percent: -1, At: at, Began: map[string]time.Time{StageWaitingInstaller: at}}}
	var inst Step
	for _, s := range BuildSteps(st) {
		if s.Key == StepInstall {
			inst = s
		}
	}
	if inst.State != StepRunning || inst.WaitingOn != WaitInstaller || inst.WaitingName != "Windows Update" {
		t.Fatalf("install step: %+v", inst)
	}
}

func TestStepsAfterRestartShowTheSelfTest(t *testing.T) {
	t.Parallel()
	at := time.Unix(1_800_000_000, 0).UTC()
	st := Status{
		Attempt: &Attempt{ID: "a1", Kind: KindUpdate}, ServiceStarted: at.Add(90 * time.Second),
		Stage: &Stage{Name: StageRestarting, Percent: -1, At: at.Add(60 * time.Second), Began: map[string]time.Time{StageRestarting: at.Add(60 * time.Second)}},
	}
	byKey := map[string]Step{}
	for _, s := range BuildSteps(st) {
		byKey[s.Key] = s
	}
	if byKey[StepRestart].State != StepDone || byKey[StepSelfTest].State != StepRunning || !byKey[StepSelfTest].Began.Equal(st.ServiceStarted) {
		t.Fatalf("restart done, self-test running since the new start: %+v", byKey)
	}
}

func TestStepsOfAFailedUpdateMarkTheFailedStep(t *testing.T) {
	t.Parallel()
	at := time.Unix(1_800_000_000, 0).UTC()
	st := Status{Stage: &Stage{Name: StageFailed, FailedAt: StageWaitingForJobs, Error: "x", At: at,
		Began: map[string]time.Time{StageDownloading: at, StageWaitingForJobs: at.Add(time.Minute)}}}
	var states []string
	for _, s := range BuildSteps(st) {
		states = append(states, s.Key+":"+s.State)
	}
	if got := strings.Join(states, " "); got != "download:done verify:done wait_for_jobs:failed install:todo restart:todo self_test:todo" {
		t.Fatalf("steps: %s", got)
	}
}

func TestStepsOfADoneUpdateAreAllDone(t *testing.T) {
	t.Parallel()
	at := time.Unix(1_800_000_000, 0).UTC()
	for _, s := range BuildSteps(Status{Stage: &Stage{Name: StageDone, At: at}}) {
		if s.State != StepDone {
			t.Fatalf("done update, step %s is %s", s.Key, s.State)
		}
	}
}

func TestRestartHasItsOwnSteps(t *testing.T) {
	t.Parallel()
	at := time.Unix(1_800_000_000, 0).UTC()
	st := Status{Attempt: &Attempt{Kind: KindRestart}, Stage: &Stage{Name: StageWaitingForJobs, At: at}}
	var keys []string
	for _, s := range BuildSteps(st) {
		keys = append(keys, s.Key)
	}
	if strings.Join(keys, ",") != "wait_for_jobs,restart,self_test" {
		t.Fatalf("restart steps: %v", keys)
	}
	if BuildSteps(Status{}) != nil {
		t.Fatal("no stage, no steps")
	}
}

func TestWriteStageKeepsWhenEachStageBegan(t *testing.T) {
	t.Parallel()
	dir := t.TempDir()
	t0 := time.Unix(1_800_000_000, 0).UTC()
	_ = WriteStage(dir, Stage{Name: StageDownloading, Attempt: "a1", At: t0})
	_ = WriteStage(dir, Stage{Name: StageDownloading, Attempt: "a1", Percent: 50, At: t0.Add(5 * time.Second)})
	_ = WriteStage(dir, Stage{Name: StageVerifying, Attempt: "a1", At: t0.Add(10 * time.Second)})
	sg, _ := ReadStage(dir)
	if !sg.Began[StageDownloading].Equal(t0) || !sg.Began[StageVerifying].Equal(t0.Add(10*time.Second)) {
		t.Fatalf("began: %v", sg.Began)
	}
	_ = WriteStage(dir, Stage{Name: StageDownloading, Attempt: "a2", At: t0.Add(time.Hour)})
	sg, _ = ReadStage(dir)
	if _, old := sg.Began[StageVerifying]; old {
		t.Fatalf("a new attempt starts a new record: %v", sg.Began)
	}
}

// ---- CRSP418: a failed update says why, with the last relevant log lines

func TestFailedUpdateShowsTheCauseAndLogLines(t *testing.T) {
	t.Parallel()
	h := newHarness(t, "windows", false, true)
	log := filepath.Join(h.dir, "crsp.log")
	body := "time=1 level=INFO msg=\"http request\" path=/healthz\n" +
		"time=2 level=WARN msg=\"update refused or failed\" err=\"the installer returned 1603\"\n" +
		"time=3 level=INFO msg=\"machine heartbeat\"\n" +
		"time=4 level=ERROR msg=\"msiexec exited\" code=1603\n"
	if err := os.WriteFile(log, []byte(body), 0o600); err != nil {
		t.Fatal(err)
	}
	h.m.o.LogFiles = []string{log}
	h.m.o.StartMSI = func(context.Context, string, string) (int, error) { return 0, errors.New("could not start msiexec") }
	h.m.o.MSILog = filepath.Join(h.dir, "logs", "msi-update.log")
	ctx := context.Background()
	if _, err := h.m.Apply(ctx, KindUpdate, true, "octo"); err != nil {
		t.Fatal(err)
	}
	_ = h.m.OnIdle(ctx, KindUpdate)
	st := h.m.Status(ctx)
	if st.State != StateFailed || !strings.Contains(st.Error, "could not start") {
		t.Fatalf("failed with its cause: %s %q", st.State, st.Error)
	}
	joined := strings.Join(st.ErrorLines, "\n")
	if !strings.Contains(joined, "1603") || strings.Contains(joined, "heartbeat") || strings.Contains(joined, "healthz") {
		t.Fatalf("only the relevant lines, newest last:\n%s", joined)
	}
	cause, lines := h.m.FailureDetail(ctx)
	if cause == "" || len(lines) == 0 {
		t.Fatalf("FailureDetail: %q %v", cause, lines)
	}
}

func TestErrorLinesAreCappedAndShortened(t *testing.T) {
	t.Parallel()
	h := newHarness(t, "linux", false, true)
	var b strings.Builder
	for i := 0; i < 100; i++ {
		b.WriteString("level=WARN msg=\"update step\" " + strings.Repeat("x", 500) + "\n")
	}
	log := filepath.Join(h.dir, "big.log")
	_ = os.WriteFile(log, []byte(b.String()), 0o600)
	h.m.o.LogFiles = []string{log}
	lines := h.m.errorLines(nil)
	if len(lines) == 0 || len(lines) > errorLinesN {
		t.Fatalf("%d lines", len(lines))
	}
	for _, l := range lines {
		if len([]rune(l)) > logLineMax+1 {
			t.Fatalf("line too long: %d", len(l))
		}
	}
}
