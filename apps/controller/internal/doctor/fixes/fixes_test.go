package fixes

import (
	"context"
	"encoding/json"
	"errors"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/agentlink"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/audit"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/doctor"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/leftovers"
)

type auditRow struct {
	actor   audit.Actor
	action  string
	target  audit.Target
	details map[string]any
	refused bool
}

type fakeAudit struct {
	mu   sync.Mutex
	rows []auditRow
}

func (a *fakeAudit) Record(_ context.Context, actor audit.Actor, action string, t audit.Target, d map[string]any) error {
	a.mu.Lock()
	defer a.mu.Unlock()
	a.rows = append(a.rows, auditRow{actor, action, t, d, false})
	return nil
}

func (a *fakeAudit) RecordRefused(_ context.Context, actor audit.Actor, action string, t audit.Target, d map[string]any) error {
	a.mu.Lock()
	defer a.mu.Unlock()
	a.rows = append(a.rows, auditRow{actor, action, t, d, true})
	return nil
}

type fakeFindings struct {
	latest   map[string]doctor.Finding
	after    doctor.Finding
	still    bool
	err      error
	rechecks int
	mu       sync.Mutex
}

func (f *fakeFindings) Latest(_ context.Context, check, kind, id string) (doctor.Finding, bool, error) {
	x, ok := f.latest[check+":"+id]
	if ok && x.Subject.Kind != kind {
		return doctor.Finding{}, false, nil
	}
	return x, ok, nil
}

func (f *fakeFindings) Recheck(context.Context, doctor.Finding) (doctor.Finding, bool, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.rechecks++
	return f.after, f.still, f.err
}

type fakeBackend struct {
	mu    sync.Mutex
	calls []string
	err   error
	res   []leftovers.Result
}

func (b *fakeBackend) rec(s string) error {
	b.mu.Lock()
	defer b.mu.Unlock()
	b.calls = append(b.calls, s)
	return b.err
}
func (b *fakeBackend) Supports(string) bool                         { return true }
func (b *fakeBackend) Resume(_ context.Context, _, id string) error { return b.rec("resume " + id) }
func (b *fakeBackend) RestartAgent(_ context.Context, _, id string) error {
	return b.rec("restart " + id)
}
func (b *fakeBackend) ReconnectViaPeer(_ context.Context, _, id string) error {
	return b.rec("reconnect " + id)
}
func (b *fakeBackend) StartEngine(_ context.Context, _, id string) error {
	return b.rec("engine " + id)
}
func (b *fakeBackend) RestartRunnerServices(_ context.Context, _, id string) error {
	return b.rec("services " + id)
}
func (b *fakeBackend) CleanDisk(_ context.Context, _, id string) error { return b.rec("disk " + id) }
func (b *fakeBackend) RerunJob(_ context.Context, _, id string) error  { return b.rec("rerun " + id) }
func (b *fakeBackend) RemoveLeftovers(_ context.Context, _, id string, refs []leftovers.Ref) ([]leftovers.Result, error) {
	if err := b.rec("leftovers " + id); err != nil {
		return nil, err
	}
	if b.res != nil {
		return b.res, nil
	}
	var out []leftovers.Result
	for _, r := range refs {
		out = append(out, leftovers.Result{Kind: r.Kind, Name: r.Name, Outcome: leftovers.Removed})
	}
	return out, nil
}
func (b *fakeBackend) SendTestWebhook(_ context.Context, _ string) error { return b.rec("webhook") }
func (b *fakeBackend) RemoveGitHubRunner(_ context.Context, _ string, a doctor.ActionArgs) error {
	return b.rec("ghrunner " + a.Name)
}
func (b *fakeBackend) RemoveRunnerRecord(_ context.Context, _, id string) error {
	return b.rec("record " + id)
}

var admin = audit.Actor{Login: "luis-mc", Source: audit.SourceWeb}

func offline() doctor.Finding {
	return doctor.Finding{Check: "machine.online", Subject: doctor.Subject{Kind: "machine", ID: "m1", Name: "Mac mini"},
		Severity: doctor.Fail, Title: "Mac mini is offline", Action: &doctor.Action{ID: ReconnectViaPeer, Label: "Reconnect it"}}
}

func setup(f doctor.Finding) (*Engine, *fakeFindings, *fakeBackend, *fakeAudit) {
	if f.CheckedAt.IsZero() {
		f.CheckedAt = time.Now()
	}
	fd := &fakeFindings{latest: map[string]doctor.Finding{doctor.FindingID(f.Check, f.Subject.ID): f}, after: f, still: false}
	be, au := &fakeBackend{}, &fakeAudit{}
	return &Engine{Findings: fd, Backend: be, Audit: au}, fd, be, au
}

func TestFixRunsRechecksAndAuditsOnce(t *testing.T) {
	f := offline()
	e, fd, be, au := setup(f)
	fx, err := e.Start(context.Background(), admin, Request{FindingID: "machine.online:m1", ActionID: ReconnectViaPeer})
	if err != nil || fx.ID == "" || fx.Total != 1 {
		t.Fatalf("start = %+v, %v", fx, err)
	}
	e.Wait()
	got, err := e.Get(fx.ID)
	if err != nil || got.State != Done || got.Done != got.Total {
		t.Fatalf("fix = %+v, %v", got, err)
	}
	if len(be.calls) != 1 || be.calls[0] != "reconnect m1" || fd.rechecks != 1 {
		t.Fatalf("calls %v rechecks %d", be.calls, fd.rechecks)
	}
	if len(au.rows) != 1 || au.rows[0].action != ActionAuditReconnect || au.rows[0].refused || au.rows[0].actor.Login != "luis-mc" {
		t.Fatalf("audit = %+v", au.rows)
	}
	if audit.Sentence(audit.WordsInput{Actor: "luis-mc", Action: ActionAuditReconnect}) == "" || !audit.HasTemplate(ActionAuditReconnect) {
		t.Fatal("no sentence for the audit action")
	}
}

func TestStillBrokenSaysWhy(t *testing.T) {
	f := offline()
	e, fd, _, au := setup(f)
	fd.still = true
	fd.after = f
	fd.after.Detail = "The agent was last seen 5m0s ago."
	fx, _ := e.Start(context.Background(), admin, Request{FindingID: "machine.online:m1", ActionID: ReconnectViaPeer})
	e.Wait()
	got, _ := e.Get(fx.ID)
	if got.State != Failed || got.Message == "" || got.Done != 0 {
		t.Fatalf("fix = %+v", got)
	}
	if len(au.rows) != 1 || !au.rows[0].refused {
		t.Fatalf("audit = %+v", au.rows)
	}
}

func TestNotSupportedFallsBackToManual(t *testing.T) {
	f := offline()
	e, fd, be, _ := setup(f)
	be.err = ErrNotSupported
	fx, _ := e.Start(context.Background(), admin, Request{FindingID: "machine.online:m1", ActionID: ReconnectViaPeer})
	e.Wait()
	got, _ := e.Get(fx.ID)
	if got.State != Failed || !got.Manual || fd.rechecks != 0 {
		t.Fatalf("fix = %+v rechecks %d", got, fd.rechecks)
	}
}

// The machine's own reason is shown; without one the old words stay (CRSP842).
func TestNotSupportedShowsTheMachinesReason(t *testing.T) {
	for _, c := range []struct{ name, reason, want, not string }{
		{"with a reason", "nobody is at the screen of this PC", "nobody is at the screen of this PC", "cannot do this from here"},
		{"without a reason", "", "cannot do this from here", ""},
	} {
		f := offline()
		e, _, be, _ := setup(f)
		be.err = NotSupportedBecause(c.reason)
		if !errors.Is(be.err, ErrNotSupported) {
			t.Fatalf("%s: errors.Is lost", c.name)
		}
		fx, _ := e.Start(context.Background(), admin, Request{FindingID: "machine.online:m1", ActionID: ReconnectViaPeer})
		e.Wait()
		got, _ := e.Get(fx.ID)
		if got.State != Failed || !got.Manual || !strings.Contains(got.Message, c.want) || (c.not != "" && strings.Contains(got.Message, c.not)) {
			t.Fatalf("%s: %+v", c.name, got)
		}
	}
}

func TestRefusals(t *testing.T) {
	f := offline()
	e, _, be, au := setup(f)
	ctx := context.Background()
	cases := []struct {
		name string
		req  Request
		want error
	}{
		{"unknown action id", Request{FindingID: "machine.online:m1", ActionID: "format_disk"}, ErrInvalid},
		{"free text as id", Request{FindingID: "machine.online:m1", ActionID: "rm -rf /"}, ErrInvalid},
		{"another action than the finding offers", Request{FindingID: "machine.online:m1", ActionID: CleanDisk, Confirm: true}, ErrNotAllowed},
		{"not in the latest check", Request{FindingID: "machine.online:zzz", ActionID: ReconnectViaPeer}, ErrNotLatest},
		{"bad finding id", Request{FindingID: "nocolon", ActionID: ReconnectViaPeer}, ErrInvalid},
	}
	for _, c := range cases {
		if _, err := e.Start(ctx, admin, c.req); !errors.Is(err, c.want) {
			t.Errorf("%s: err = %v, want %v", c.name, err, c.want)
		}
	}
	if len(be.calls) != 0 || len(au.rows) != 0 {
		t.Fatalf("a refused fix reached the backend or the audit: %v %v", be.calls, au.rows)
	}
}

func TestOkFindingIsNotFixed(t *testing.T) {
	f := offline()
	f.Severity = doctor.OK
	e, _, _, _ := setup(f)
	if _, err := e.Start(context.Background(), admin, Request{FindingID: "machine.online:m1", ActionID: ReconnectViaPeer}); !errors.Is(err, ErrNotLatest) {
		t.Fatalf("err = %v", err)
	}
}

func TestDestructiveNeedsConfirm(t *testing.T) {
	f := doctor.Finding{Check: "machine.disk", Subject: doctor.Subject{Kind: "machine", ID: "m2", Name: "Linux server"},
		Severity: doctor.Warn, Action: &doctor.Action{ID: CleanDisk, Label: "Clean up now"}}
	e, _, be, au := setup(f)
	var nc *NeedsConfirmationError
	if _, err := e.Start(context.Background(), admin, Request{FindingID: "machine.disk:m2", ActionID: CleanDisk}); !errors.As(err, &nc) || len(nc.Names) != 1 {
		t.Fatalf("err = %v", err)
	}
	if len(be.calls) != 0 || len(au.rows) != 0 {
		t.Fatal("ran without confirm")
	}
	if _, err := e.Start(context.Background(), admin, Request{FindingID: "machine.disk:m2", ActionID: CleanDisk, Confirm: true}); err != nil {
		t.Fatal(err)
	}
	e.Wait()
	if len(be.calls) != 1 || be.calls[0] != "disk m2" {
		t.Fatalf("calls %v", be.calls)
	}
}

func TestActionMustMatchTheCheck(t *testing.T) {
	// A finding of another check that claims clean_disk is refused: the allowlist names the checks.
	f := doctor.Finding{Check: "runner.service", Subject: doctor.Subject{Kind: "machine", ID: "m2", Name: "x"},
		Severity: doctor.Warn, Action: &doctor.Action{ID: CleanDisk}}
	e, _, _, _ := setup(f)
	if _, err := e.Start(context.Background(), admin, Request{FindingID: "runner.service:m2", ActionID: CleanDisk, Confirm: true}); !errors.Is(err, ErrNotAllowed) {
		t.Fatalf("err = %v", err)
	}
}

func TestRateLimit(t *testing.T) {
	f := offline()
	e, _, _, _ := setup(f)
	e.PerSubject = 2
	now := time.Date(2026, 12, 4, 10, 0, 0, 0, time.UTC)
	e.Now = func() time.Time { return now }
	ctx := context.Background()
	for i := 0; i < 2; i++ {
		if _, err := e.Start(ctx, admin, Request{FindingID: "machine.online:m1", ActionID: ReconnectViaPeer}); err != nil {
			t.Fatalf("start %d: %v", i, err)
		}
		e.Wait() // one fix per machine at a time: let it end
	}
	if _, err := e.Start(ctx, admin, Request{FindingID: "machine.online:m1", ActionID: ReconnectViaPeer}); !errors.Is(err, ErrRateLimited) {
		t.Fatalf("err = %v", err)
	}
	now = now.Add(2 * time.Minute)
	if _, err := e.Start(ctx, admin, Request{FindingID: "machine.online:m1", ActionID: ReconnectViaPeer}); err != nil {
		t.Fatalf("after the window: %v", err)
	}
	e.Wait()
}

func TestGetUnknownFix(t *testing.T) {
	e, _, _, _ := setup(offline())
	if _, err := e.Get("nope"); !errors.Is(err, ErrFixNotFound) {
		t.Fatal(err)
	}
}

func TestAllowlistIsClosed(t *testing.T) {
	want := map[string]bool{"resume_machine": true, "restart_agent": true, "reconnect_via_peer": true, "start_engine": true, "fix_container_dns": true, "restart_runner_services": true,
		"clean_disk": true, "rerun_job": true, "send_test_webhook": true, "remove_runner_leftovers": true, "remove_github_runner": true, "remove_runner_record": true}
	if len(allowlist) != len(want) || len(IDs()) != len(want) {
		t.Fatalf("allowlist has %d ids", len(allowlist))
	}
	for id := range want {
		if !Allowed(id) {
			t.Errorf("%s missing", id)
		}
	}
	for _, id := range IDs() {
		if !audit.HasTemplate(allowlist[id].audit) {
			t.Errorf("%s: audit action %s has no sentence", id, allowlist[id].audit)
		}
	}
}

func TestRegistrationActions(t *testing.T) {
	f := doctor.Finding{Check: "runner.registrations", Subject: doctor.Subject{Kind: "runner", ID: "r1", Name: "crsp-x"}, Severity: doctor.Warn,
		Action: &doctor.Action{ID: RemoveRunnerRecord, Args: &doctor.ActionArgs{RunnerID: "r1"}}}
	e, _, be, _ := setup(f)
	if _, err := e.Start(context.Background(), admin, Request{FindingID: "runner.registrations:r1", ActionID: RemoveRunnerRecord, Confirm: true}); err != nil {
		t.Fatal(err)
	}
	e.Wait()
	if len(be.calls) != 1 || be.calls[0] != "record r1" {
		t.Fatalf("calls %v", be.calls)
	}
}

func TestPoolLeftovers(t *testing.T) {
	e, _, be, au := setup(offline())
	items := []LeftoverItem{{"m1", "folder", "/a"}, {"m1", "service", "svc"}, {"m2", "account", "bob"}}
	var nc *NeedsConfirmationError
	if _, err := e.RemoveLeftovers(context.Background(), admin, items, false); !errors.As(err, &nc) {
		t.Fatalf("err = %v", err)
	}
	if _, err := e.RemoveLeftovers(context.Background(), admin, nil, true); !errors.Is(err, ErrInvalid) {
		t.Fatalf("empty: %v", err)
	}
	if _, err := e.RemoveLeftovers(context.Background(), admin, []LeftoverItem{{"m1", "rm", "x"}}, true); !errors.Is(err, ErrInvalid) {
		t.Fatalf("kind: %v", err)
	}
	fx, err := e.RemoveLeftovers(context.Background(), admin, items, true)
	if err != nil || fx.Total != 3 {
		t.Fatalf("fx = %+v, %v", fx, err)
	}
	e.Wait()
	got, _ := e.Get(fx.ID)
	if got.State != Done || got.Done != 3 || got.Total != 3 {
		t.Fatalf("fix = %+v", got)
	}
	if len(be.calls) != 2 {
		t.Fatalf("one call per machine, got %v", be.calls)
	}
	if len(au.rows) != 1 || au.rows[0].action != ActionAuditPool || au.rows[0].refused || !audit.HasTemplate(ActionAuditPool) {
		t.Fatalf("one audit row for the whole call, got %+v", au.rows)
	}
}

func TestPoolLeftoversPartial(t *testing.T) {
	e, _, be, au := setup(offline())
	be.res = []leftovers.Result{{Kind: "folder", Name: "/a", Outcome: leftovers.Removed}, {Kind: "service", Name: "svc", Outcome: leftovers.Refused, Error: "a runner owns it"}}
	fx, _ := e.RemoveLeftovers(context.Background(), admin, []LeftoverItem{{"m1", "folder", "/a"}, {"m1", "service", "svc"}}, true)
	e.Wait()
	got, _ := e.Get(fx.ID)
	if got.State != Failed || got.Done != 2 || got.Message == "" {
		t.Fatalf("fix = %+v", got)
	}
	if len(au.rows) != 1 || !au.rows[0].refused {
		t.Fatalf("audit = %+v", au.rows)
	}
}

func TestDecorator(t *testing.T) {
	both := Decorator(func(string) bool { return true })
	none := Decorator(func(string) bool { return false })
	f := doctor.Finding{Check: "machine.engine", Subject: doctor.Subject{Kind: "machine", ID: "m1", Name: "GameRoomPC"}, Severity: doctor.Warn}
	g := both(f)
	if g.Action == nil || g.Action.ID != StartEngine || len(g.Manual) != 3 {
		t.Fatalf("with a button: %+v", g)
	}
	for i, want := range []string{"windows", "macos", "linux"} {
		if g.Manual[i].OS != want || len(g.Manual[i].Steps) == 0 || len(g.Manual[i].Commands) == 0 {
			t.Errorf("manual[%d] = %+v", i, g.Manual[i])
		}
	}
	h := none(f)
	if h.Action != nil || len(h.Manual) != 3 {
		t.Fatalf("crsp cannot fix it: action must be nil and manual set, got %+v", h)
	}
	ok := f
	ok.Severity = doctor.OK
	if x := both(ok); x.Action != nil || x.Manual != nil {
		t.Fatalf("an ok finding got a button: %+v", x)
	}
	unk := doctor.Finding{Check: "repo.vars", Subject: doctor.Subject{Kind: "repository", ID: "1"}, Severity: doctor.Warn}
	if x := both(unk); x.Action != nil || x.Manual != nil {
		t.Fatalf("unrelated check changed: %+v", x)
	}
	pre := f
	pre.Action = &doctor.Action{ID: RemoveRunnerLeftovers}
	if x := both(pre); x.Action.ID != RemoveRunnerLeftovers {
		t.Fatal("overwrote the check's own action")
	}
}

func TestRecheckThroughRealDoctor(t *testing.T) {
	healthy := false
	reg := doctor.NewRegistry()
	reg.Register(doctor.NewCheck("machine.engine", doctor.GroupMachine, 1, false, func(context.Context, doctor.Env) []doctor.Finding {
		sub := doctor.Subject{Kind: "machine", ID: "m1", Name: "GameRoomPC"}
		if healthy {
			return nil
		}
		return []doctor.Finding{{Subject: sub, Severity: doctor.Warn, Title: "Docker is not running", Fix: doctor.Fix{Text: "x"}}}
	}))
	store := doctor.NewMemStore()
	eng := &doctor.Engine{Registry: reg, Store: store, Env: func(context.Context) (doctor.Env, error) { return doctor.Env{}, nil },
		Decorate: Decorator(func(string) bool { return true })}
	ctx := context.Background()
	if _, err := eng.Run(ctx, doctor.Scope{}, doctor.TriggerWeb, "t"); err != nil {
		t.Fatal(err)
	}
	be, au := &fakeBackend{}, &fakeAudit{}
	fe := &Engine{Findings: DoctorFindings{Engine: eng}, Backend: be, Audit: au}

	fx, err := fe.Start(ctx, admin, Request{FindingID: "machine.engine:m1", ActionID: StartEngine})
	if err != nil {
		t.Fatal(err)
	}
	fe.Wait()
	if got, _ := fe.Get(fx.ID); got.State != Failed {
		t.Fatalf("still unhealthy, fix = %+v", got)
	}
	healthy = true
	fx, err = fe.Start(ctx, admin, Request{FindingID: "machine.engine:m1", ActionID: StartEngine})
	if err != nil {
		t.Fatal(err)
	}
	fe.Wait()
	if got, _ := fe.Get(fx.ID); got.State != Done {
		t.Fatalf("healthy now, fix = %+v", got)
	}
	// The stale finding is gone, so a second click is refused.
	if _, err := fe.Start(ctx, admin, Request{FindingID: "machine.engine:m1", ActionID: StartEngine}); !errors.Is(err, ErrNotLatest) {
		t.Fatalf("err = %v", err)
	}
}

func TestFindingOlderThanAnHourIsRefused(t *testing.T) {
	f := offline()
	f.CheckedAt = time.Now().Add(-61 * time.Minute)
	e, _, be, au := setup(f)
	_, err := e.Start(context.Background(), admin, Request{FindingID: "machine.online:m1", ActionID: ReconnectViaPeer})
	if !errors.Is(err, ErrStale) || StaleWords != "Run the check again; this finding is old." {
		t.Fatalf("err = %v", err)
	}
	if len(be.calls) != 0 || len(au.rows) != 0 {
		t.Fatalf("an old finding reached the backend: %v %v", be.calls, au.rows)
	}
}

func TestKindMismatchIsRefused(t *testing.T) {
	f := offline()
	f.Subject.Kind = "runner"
	e, _, be, _ := setup(f)
	if _, err := e.Start(context.Background(), admin, Request{FindingID: "machine.online:m1", ActionID: ReconnectViaPeer}); !errors.Is(err, ErrNotLatest) {
		t.Fatalf("err = %v", err)
	}
	if len(be.calls) != 0 {
		t.Fatalf("calls = %v", be.calls)
	}
}

type pastCancelAudit struct {
	fakeAudit
	ctxErr   error
	hasLimit bool
}

func (a *pastCancelAudit) Record(ctx context.Context, actor audit.Actor, action string, t audit.Target, d map[string]any) error {
	a.ctxErr = ctx.Err()
	_, a.hasLimit = ctx.Deadline()
	return a.fakeAudit.Record(ctx, actor, action, t, d)
}

func (a *pastCancelAudit) RecordRefused(ctx context.Context, actor audit.Actor, action string, t audit.Target, d map[string]any) error {
	a.ctxErr = ctx.Err()
	_, a.hasLimit = ctx.Deadline()
	return a.fakeAudit.RecordRefused(ctx, actor, action, t, d)
}

type slowBackend struct{ fakeBackend }

func (b *slowBackend) ReconnectViaPeer(ctx context.Context, _, _ string) error {
	<-ctx.Done()
	return ctx.Err()
}

func TestAuditIsWrittenAfterTimedOutFix(t *testing.T) {
	f := offline()
	f.CheckedAt = time.Now()
	fd := &fakeFindings{latest: map[string]doctor.Finding{doctor.FindingID(f.Check, f.Subject.ID): f}, after: f}
	au := &pastCancelAudit{}
	e := &Engine{Findings: fd, Backend: &slowBackend{}, Audit: au, ActionTimeout: func(string) time.Duration { return 20 * time.Millisecond }}
	fx, err := e.Start(context.Background(), admin, Request{FindingID: "machine.online:m1", ActionID: ReconnectViaPeer})
	if err != nil {
		t.Fatal(err)
	}
	e.Wait()
	if got, _ := e.Get(fx.ID); got.State != Failed {
		t.Fatalf("fix = %+v", got)
	}
	if len(au.rows) != 1 || au.ctxErr != nil || !au.hasLimit {
		t.Fatalf("rows %d, ctx err %v, deadline %v", len(au.rows), au.ctxErr, au.hasLimit)
	}
}

func TestActionTimeoutsMatchTheAgentWait(t *testing.T) {
	if fixTimeout(CleanDisk) < agentlink.CleanDiskTimeout || fixTimeout(ReconnectViaPeer) < agentlink.ReconnectTimeout || fixTimeout(StartEngine) < agentlink.StartEngineTimeout || fixTimeout(RestartRunnerServices) < agentlink.RestartRunnerServicesTimeout {
		t.Fatal("timeouts differ from agentlink")
	}
}

func TestFindingFromLatestRunIsFixedAndOldOneIsNot(t *testing.T) {
	reg := doctor.NewRegistry()
	reg.Register(doctor.NewCheck("machine.engine", doctor.GroupMachine, 1, false, func(_ context.Context, env doctor.Env) []doctor.Finding {
		if reported {
			return []doctor.Finding{{Subject: doctor.Subject{Kind: "machine", ID: "m1", Name: "GameRoomPC"}, Severity: doctor.Warn, Title: "Docker is not running", Fix: doctor.Fix{Text: "x"}}}
		}
		return nil
	}))
	store := doctor.NewMemStore()
	clock := time.Now()
	eng := &doctor.Engine{Registry: reg, Store: store, Env: func(context.Context) (doctor.Env, error) { return doctor.Env{}, nil },
		Now:      func() time.Time { return clock },
		Decorate: Decorator(func(string) bool { return true })}
	ctx := context.Background()
	reported = true
	if _, err := eng.Run(ctx, doctor.Scope{}, doctor.TriggerWeb, "t"); err != nil {
		t.Fatal(err)
	}
	fe := &Engine{Findings: DoctorFindings{Engine: eng}, Backend: &fakeBackend{}, Audit: &fakeAudit{}}
	if _, err := fe.Start(ctx, admin, Request{FindingID: "machine.engine:m1", ActionID: StartEngine}); err != nil {
		t.Fatalf("finding of the latest run: %v", err)
	}
	fe.Wait()
	// A later run covers the check and no longer reports the subject: the stored finding is old.
	reported = false
	clock = clock.Add(time.Minute)
	if _, err := eng.Run(ctx, doctor.Scope{}, doctor.TriggerWeb, "t"); err != nil {
		t.Fatal(err)
	}
	if _, err := fe.Start(ctx, admin, Request{FindingID: "machine.engine:m1", ActionID: StartEngine}); !errors.Is(err, ErrStale) {
		t.Fatalf("err = %v", err)
	}
}

var reported bool

// coveredBackend notes whether the engine told the service the fix's one audit row is the engine's (D201).
type coveredBackend struct {
	*fakeBackend
	covered bool
}

func (b *coveredBackend) ReconnectViaPeer(ctx context.Context, _, _ string) error {
	b.covered = audit.Covered(ctx)
	return nil
}

func TestBackendRunsCoveredSoTheServiceSkipsItsRow(t *testing.T) {
	e, _, _, au := setup(offline())
	cb := &coveredBackend{fakeBackend: &fakeBackend{}}
	e.Backend = cb
	if _, err := e.Start(context.Background(), admin, Request{FindingID: "machine.online:m1", ActionID: ReconnectViaPeer}); err != nil {
		t.Fatal(err)
	}
	e.Wait()
	if !cb.covered {
		t.Fatal("the backend did not run with the audit row marked as the engine's")
	}
	if len(au.rows) != 1 {
		t.Fatalf("want exactly one audit row for the fix, got %+v", au.rows)
	}
	if audit.Covered(context.Background()) {
		t.Fatal("a plain context must not be covered")
	}
}

// blockingBackend holds a start-engine call until release is closed.
type blockingBackend struct {
	*fakeBackend
	entered chan struct{}
	release chan struct{}
	once    sync.Once
}

func (b *blockingBackend) StartEngine(ctx context.Context, a, id string) error {
	b.once.Do(func() { close(b.entered) })
	<-b.release
	return b.fakeBackend.StartEngine(ctx, a, id)
}

// Guard 4: a second fix on a machine that has one running is refused with ErrBusy, costs no rate budget and
// leaves no audit row; a fix on another machine, and the same machine after the first ended, start.
func TestOneRunningFixPerMachine(t *testing.T) {
	f := doctor.Finding{Check: "machine.engine", Subject: doctor.Subject{Kind: "machine", ID: "m1", Name: "Mac mini"},
		Severity: doctor.Fail, Title: "no engine", Action: &doctor.Action{ID: StartEngine, Label: "Start Docker"}, CheckedAt: time.Now()}
	fd := &fakeFindings{latest: map[string]doctor.Finding{"machine.engine:m1": f}, after: f}
	bb := &blockingBackend{fakeBackend: &fakeBackend{}, entered: make(chan struct{}), release: make(chan struct{})}
	au := &fakeAudit{}
	e := &Engine{Findings: fd, Backend: bb, Audit: au, PerSubject: 2}
	ctx := context.Background()

	if _, err := e.Start(ctx, admin, Request{FindingID: "machine.engine:m1", ActionID: StartEngine}); err != nil {
		t.Fatal(err)
	}
	<-bb.entered
	for i := 0; i < 3; i++ { // more refusals than the rate budget: busy must not eat the budget
		if _, err := e.Start(ctx, admin, Request{FindingID: "machine.engine:m1", ActionID: StartEngine}); !errors.Is(err, ErrBusy) {
			t.Fatalf("second fix on the same machine: %v", err)
		}
	}
	close(bb.release)
	e.Wait()
	if _, err := e.Start(ctx, admin, Request{FindingID: "machine.engine:m1", ActionID: StartEngine}); err != nil {
		t.Fatalf("after the first ended: %v", err)
	}
	e.Wait()
	if len(au.rows) != 2 {
		t.Fatalf("one audit row per fix that ran, got %d", len(au.rows))
	}
}

func webhookFinding() doctor.Finding {
	return doctor.Finding{Check: "github.webhook", Subject: doctor.Subject{Kind: "controller", ID: "controller", Name: "Controller"},
		Severity: doctor.Warn, Title: "No webhook delivery arrived in 24 hours while jobs are open",
		Action: &doctor.Action{ID: SendTestWebhook, Label: "Send a test delivery"}}
}

// P10 (Q-D4): the test delivery runs, is audited once, and does not re-check (GitHub's list does not change).
func TestSendTestWebhookRunsAuditsAndDoesNotRecheck(t *testing.T) {
	e, fd, be, au := setup(webhookFinding())
	fx, err := e.Start(context.Background(), admin, Request{FindingID: "github.webhook:controller", ActionID: SendTestWebhook})
	if err != nil || fx.Message != "Sending a test delivery to GitHub's webhook address" {
		t.Fatalf("start = %+v, %v", fx, err)
	}
	e.Wait()
	got, _ := e.Get(fx.ID)
	if got.State != Done || fd.rechecks != 0 || len(be.calls) != 1 || be.calls[0] != "webhook" {
		t.Fatalf("fix = %+v rechecks %d calls %v", got, fd.rechecks, be.calls)
	}
	if len(au.rows) != 1 || au.rows[0].action != ActionAuditWebhook || au.rows[0].refused {
		t.Fatalf("audit = %+v", au.rows)
	}
	if !audit.HasTemplate(ActionAuditWebhook) {
		t.Fatal("no sentence")
	}
}

func TestSendTestWebhookFailureSaysWhyAndIsRefusedInAudit(t *testing.T) {
	e, _, be, au := setup(webhookFinding())
	be.err = errors.New("https://x answered 404")
	fx, _ := e.Start(context.Background(), admin, Request{FindingID: "github.webhook:controller", ActionID: SendTestWebhook})
	e.Wait()
	got, _ := e.Get(fx.ID)
	if got.State != Failed || !strings.Contains(got.Message, "answered 404") || len(au.rows) != 1 || !au.rows[0].refused {
		t.Fatalf("fix = %+v audit %+v", got, au.rows)
	}
}

func TestWebhookFindingGetsButtonAndSteps(t *testing.T) {
	f := webhookFinding()
	f.Action = nil
	got := Decorator(func(string) bool { return true })(f)
	if got.Action == nil || got.Action.ID != SendTestWebhook || got.Action.Label != "Send a test delivery" || len(got.Manual) != 3 {
		t.Fatalf("with a button: %+v", got)
	}
	if none := Decorator(func(string) bool { return false })(f); none.Action != nil || len(none.Manual) != 3 {
		t.Fatalf("no button: %+v", none)
	}
}

// P10 (Q-D2): a backend that says no for one machine leaves that finding without a button, steps first.
func TestDecoratorForPerFindingNoButton(t *testing.T) {
	d := DecoratorFor(func(action string, f doctor.Finding) bool { return f.Subject.ID != "win" })
	mk := func(id string) doctor.Finding {
		return doctor.Finding{Check: "machine.engine", Subject: doctor.Subject{Kind: "machine", ID: id, Name: id}, Severity: doctor.Warn}
	}
	if g := d(mk("win")); g.Action != nil || len(g.Manual) != 3 || g.Manual[0].OS != "windows" {
		t.Fatalf("windows: %+v", g)
	}
	if g := d(mk("mac")); g.Action == nil || g.Action.ID != StartEngine {
		t.Fatalf("mac: %+v", g)
	}
}

// P10: machine.disk steps by hand are the prototype's words, one entry per system.
func TestDiskManualFollowsPrototype(t *testing.T) {
	m := manualDisk()
	if len(m) != 3 {
		t.Fatalf("manual = %+v", m)
	}
	for _, s := range m {
		if len(s.Commands) != 1 || s.Commands[0] != "docker system prune -af --filter until=168h" ||
			!strings.Contains(s.Steps[0], "caches older than 7 days, stopped containers and unused images") {
			t.Errorf("%s: %+v", s.OS, s)
		}
	}
	if !strings.Contains(m[0].Steps[0], "PowerShell") || !strings.Contains(m[1].Steps[0], "Terminal") {
		t.Errorf("per-system place missing: %+v", m)
	}
}

// P10 (Q-D9): the audit row carries the machine's name and a clean summary, so the sentence names it.
func TestFixAuditSentenceNamesTheMachine(t *testing.T) {
	f := offline()
	e, _, _, au := setup(f)
	_, _ = e.Start(context.Background(), admin, Request{FindingID: "machine.online:m1", ActionID: ReconnectViaPeer})
	e.Wait()
	d := au.rows[0].details
	if d["subject"] != "Mac mini" || d["summary"] != d["note"] {
		t.Fatalf("details = %v", d)
	}
	raw, _ := json.Marshal(d)
	got := audit.Sentence(audit.WordsInput{Actor: "luis-mc", Action: ActionAuditReconnect, TargetType: "machine", TargetID: "m1", DetailJSON: string(raw)})
	if !strings.HasPrefix(got, "luis-mc reconnected Mac mini from the Doctor: ") || strings.Contains(got, "finding_id") {
		t.Fatalf("sentence = %q", got)
	}
}

// CRSP838: a finding of the runner-services fix that is old is read again by one run of its check; the fix goes on
// with what the check finds now, and a finding the check no longer reports needs no fix.
func TestRestartRunnerServicesReadsAnOldFindingAgain(t *testing.T) {
	stuck := true
	reg := doctor.NewRegistry()
	reg.Register(doctor.NewCheck("machine.runner.oldlimit", doctor.GroupMachine, 1, false, func(context.Context, doctor.Env) []doctor.Finding {
		if !stuck {
			return nil
		}
		return []doctor.Finding{{Check: "machine.runner.oldlimit", Subject: doctor.Subject{Kind: "machine", ID: "m1", Name: "PC"},
			Severity: doctor.Fail, Title: "t", Fix: doctor.Fix{Text: "x"}}}
	}))
	clock := time.Now()
	store := doctor.NewMemStore()
	eng := &doctor.Engine{Registry: reg, Store: store, Env: func(context.Context) (doctor.Env, error) { return doctor.Env{}, nil },
		Now: func() time.Time { return clock }, Decorate: Decorator(func(string) bool { return true })}
	ctx := context.Background()
	if _, err := eng.Run(ctx, doctor.Scope{}, doctor.TriggerWeb, "t"); err != nil {
		t.Fatal(err)
	}
	clock = clock.Add(2 * time.Hour) // the finding is now over an hour old
	be, au := &fakeBackend{}, &fakeAudit{}
	fe := &Engine{Findings: DoctorFindings{Engine: eng}, Backend: be, Audit: au, Now: func() time.Time { return clock }}
	if _, err := fe.Start(ctx, admin, Request{FindingID: "machine.runner.oldlimit:m1", ActionID: RestartRunnerServices}); err != nil {
		t.Fatalf("an old finding of this fix must be read again: %v", err)
	}
	fe.Wait()
	if len(be.calls) == 0 {
		t.Fatal("the fix did not reach the backend")
	}
	// A backend note of a fix that worked is part of the message the person reads.
	stuck = true
	clock = clock.Add(2 * time.Hour)
	if _, err := eng.Run(ctx, doctor.Scope{}, doctor.TriggerWeb, "t"); err != nil {
		t.Fatal(err)
	}
	clock = clock.Add(time.Minute)
	fe.Backend = noteBackend{fakeBackend: be, fixed: func() { stuck = false }}
	fx, err := fe.Start(ctx, admin, Request{FindingID: "machine.runner.oldlimit:m1", ActionID: RestartRunnerServices})
	if err != nil {
		t.Fatal(err)
	}
	fe.Wait()
	if got, _ := fe.Get(fx.ID); got.State != Done || !strings.Contains(got.Message, "2 runner services started again.") {
		t.Fatalf("fix = %+v", got)
	}
	fe.Backend = be
	stuck = true
	if _, err := eng.Run(ctx, doctor.Scope{}, doctor.TriggerWeb, "t"); err != nil {
		t.Fatal(err)
	}
	clock = clock.Add(2 * time.Hour)
	// Other fixes keep refusing an old finding.
	if _, err := fe.Start(ctx, admin, Request{FindingID: "machine.runner.oldlimit:m1", ActionID: StartEngine}); err == nil {
		t.Fatal("wrong action must be refused")
	}
	// The check no longer reports it: nothing to fix, and the old row is dropped.
	stuck = false
	clock = clock.Add(2 * time.Hour)
	if _, err := fe.Start(ctx, admin, Request{FindingID: "machine.runner.oldlimit:m1", ActionID: RestartRunnerServices}); !errors.Is(err, ErrNotLatest) {
		t.Fatalf("err = %v", err)
	}
}

// noteBackend does the runner-services fix with a note, and the machine is fine after it.
type noteBackend struct {
	*fakeBackend
	fixed func()
}

func (b noteBackend) RestartRunnerServices(context.Context, string, string) error {
	b.fixed()
	return DoneNote{Text: "2 runner services started again."}
}

// CRSP909: a backend that never looks at its context must not hold the machine for ever: the fix fails at its
// deadline, the machine is free again, and a refused start names the fix that holds it and since when.
func TestHungFixFreesTheMachineAtItsDeadline(t *testing.T) {
	f := doctor.Finding{Check: "machine.engine", Subject: doctor.Subject{Kind: "machine", ID: "m1", Name: "GameRoomPC"},
		Severity: doctor.Fail, Title: "no engine", Action: &doctor.Action{ID: StartEngine, Label: "Start Docker"}, CheckedAt: time.Now()}
	fd := &fakeFindings{latest: map[string]doctor.Finding{"machine.engine:m1": f}, after: f}
	bb := &blockingBackend{fakeBackend: &fakeBackend{}, entered: make(chan struct{}), release: make(chan struct{})}
	defer close(bb.release)
	e := &Engine{Findings: fd, Backend: bb, Audit: &fakeAudit{}, PerSubject: 10,
		ActionTimeout: func(string) time.Duration { return 50 * time.Millisecond }}
	ctx := context.Background()

	fx, err := e.Start(ctx, admin, Request{FindingID: "machine.engine:m1", ActionID: StartEngine})
	if err != nil {
		t.Fatal(err)
	}
	<-bb.entered
	_, err = e.Start(ctx, admin, Request{FindingID: "machine.engine:m1", ActionID: StartEngine})
	var be *BusyError
	if !errors.As(err, &be) || !errors.Is(err, ErrBusy) {
		t.Fatalf("second fix while the first runs: %v", err)
	}
	for _, want := range []string{"GameRoomPC", "Start Docker", "just now"} {
		if !strings.Contains(err.Error(), want) {
			t.Fatalf("the refusal must name %q: %q", want, err.Error())
		}
	}
	e.Wait() // the hung call ends at the deadline, not when the backend returns
	got, _ := e.Get(fx.ID)
	if got.State != Failed || !strings.Contains(got.Message, "did not finish") {
		t.Fatalf("a hung fix fails at its deadline: %+v", got)
	}
	e.mu.Lock()
	held := len(e.running)
	e.mu.Unlock()
	if held != 0 {
		t.Fatalf("the machine stays held after the fix failed: %d", held)
	}
}

// CRSP909: a hold past its time is stale and a later fix takes it over; the old fix's release leaves the new hold.
func TestStaleHoldIsTakenOver(t *testing.T) {
	now := time.Now()
	e := &Engine{Now: func() time.Time { return now }}
	if _, ok := e.claim("m1", "a", StartEngine, time.Minute); !ok {
		t.Fatal("first claim")
	}
	if h, ok := e.claim("m1", "b", CleanDisk, time.Minute); ok || h.Action != StartEngine {
		t.Fatalf("held inside its time: %+v %v", h, ok)
	}
	now = now.Add(2 * time.Minute)
	if _, ok := e.claim("m1", "b", CleanDisk, time.Minute); !ok {
		t.Fatal("a stale hold is taken over")
	}
	e.release("m1", "a")
	if h, ok := e.claim("m1", "c", StartEngine, time.Minute); ok || h.Token != "b" {
		t.Fatalf("a late release of the old fix must not free the new hold: %+v %v", h, ok)
	}
}
