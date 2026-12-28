package main

import (
	"context"
	"io"
	"log/slog"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/demand"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/github"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/machines"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/repos"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runners"
)

// ruleStore keeps runner records in memory for the rule tests.
type ruleStore struct {
	mu sync.Mutex
	rs map[string]runners.Record
}

func (s *ruleStore) InsertRunner(_ context.Context, r runners.Record) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.rs[r.ID] = r
	return nil
}
func (s *ruleStore) GetRunner(_ context.Context, id string) (runners.Record, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	r, ok := s.rs[id]
	if !ok {
		return r, runners.ErrNotFound
	}
	return r, nil
}
func (s *ruleStore) ListRunners(_ context.Context, f runners.Filter) ([]runners.Record, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	var out []runners.Record
	for _, r := range s.rs {
		if (f.MachineID == "" || r.MachineID == f.MachineID) && (f.State == "" || string(r.State) == f.State) {
			out = append(out, r)
		}
	}
	return out, nil
}
func (s *ruleStore) update(id string, fn func(*runners.Record)) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	r, ok := s.rs[id]
	if !ok {
		return runners.ErrNotFound
	}
	fn(&r)
	s.rs[id] = r
	return nil
}
func (s *ruleStore) SetRunnerState(_ context.Context, id string, to runners.State, detail string) error {
	return s.update(id, func(r *runners.Record) { r.State = to; r.Reason = detail })
}
func (s *ruleStore) SetRunnerService(_ context.Context, id, svc, _ string) error {
	return s.update(id, func(r *runners.Record) { r.ServiceName = svc })
}
func (s *ruleStore) SetRunnerRegistration(_ context.Context, id string, gh int64, v string) error {
	return s.update(id, func(r *runners.Record) { r.GitHubRunnerID, r.RunnerVersion = gh, v })
}
func (s *ruleStore) DeleteRunner(_ context.Context, id string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	delete(s.rs, id)
	return nil
}
func (s *ruleStore) SetRunnerPool(context.Context, string, string) error             { return nil }
func (s *ruleStore) SetRunnerLabels(context.Context, string, []string) error         { return nil }
func (s *ruleStore) SetRunnerHygiene(context.Context, string, runners.Hygiene) error { return nil }
func (s *ruleStore) SavePlan(context.Context, runners.Plan) error                    { return nil }
func (s *ruleStore) GetPlan(context.Context, string) (runners.Plan, error) {
	return runners.Plan{}, runners.ErrNotFound
}

type ruleMachines struct{}

func (ruleMachines) GetMachine(_ context.Context, id string) (runners.Machine, error) {
	return runners.Machine{ID: id, Name: "crsp-nuc8-linux", OS: "linux", Arch: "x64", Online: true, JobSlots: 2}, nil
}

type ruleResolver struct{}

func (ruleResolver) Resolve(context.Context, runners.Scope) (runners.Target, error) {
	return runners.Target{Scope: github.RunnerScope{Owner: "alice", Repo: "demo"}, InstallationID: 1, URL: "https://github.com/alice/demo"}, nil
}

// ruleGitHub records the JIT registrations it made.
type ruleGitHub struct{ jit []github.JITRequest }

func (*ruleGitHub) CreateRegistrationToken(context.Context, int64, github.RunnerScope) (string, error) {
	return "", nil
}
func (*ruleGitHub) CreateRemoveToken(context.Context, int64, github.RunnerScope) (string, error) {
	return "", nil
}
func (*ruleGitHub) ListRunners(context.Context, int64, github.RunnerScope) ([]github.Runner, error) {
	return nil, nil
}
func (g *ruleGitHub) GenerateJITConfig(_ context.Context, _ int64, _ github.RunnerScope, in github.JITRequest) (github.JITConfig, error) {
	g.jit = append(g.jit, in)
	return github.NewJITConfig(4242, "jit-"+"config"), nil
}
func (*ruleGitHub) DeleteRunner(context.Context, int64, github.RunnerScope, int64) error { return nil }

// ruleAgent is the fake agent: it records each start.
type ruleAgent struct {
	added []backend.RunnerSpec
	fail  error
}

func (a *ruleAgent) AddRunner(_ context.Context, _ string, spec backend.RunnerSpec, _ backend.StartConfig) (backend.Handle, error) {
	if a.fail != nil {
		return backend.Handle{}, a.fail
	}
	a.added = append(a.added, spec)
	return backend.Handle{RunnerID: spec.ID, Ref: "svc-" + spec.Name}, nil
}
func (*ruleAgent) StopService(context.Context, string, string) error                 { return nil }
func (*ruleAgent) RemoveRunner(context.Context, string, runners.RemoveRequest) error { return nil }
func (*ruleAgent) CleanUp(context.Context, string, string) error                     { return nil }

type ruleAudit struct {
	mu      sync.Mutex
	entries []string
}

func (a *ruleAudit) Audit(_ context.Context, actor, action, machine, _, detail string) {
	a.mu.Lock()
	defer a.mu.Unlock()
	a.entries = append(a.entries, actor+"|"+action+"|"+machine+"|"+detail)
}
func (a *ruleAudit) has(action, part string) bool {
	a.mu.Lock()
	defer a.mu.Unlock()
	for _, e := range a.entries {
		if strings.Contains(e, "|"+action+"|") && strings.Contains(e, part) {
			return true
		}
	}
	return false
}

type ruleRig struct {
	loop  *demand.Loop
	env   demandEnv
	agent *ruleAgent
	gh    *ruleGitHub
	au    *ruleAudit
	view  *machines.View
	rule  map[string]bool
	store *ruleStore
}

// newRuleRig is crsp-nuc8-linux: Docker present and usable, the allow list left
// at its default (persistent only), pool crsp-home.
func newRuleRig(t *testing.T) *ruleRig {
	t.Helper()
	v := linuxView(false, true)
	v.Machine.Name = "crsp-nuc8-linux"
	rr := &ruleRig{view: &v, rule: map[string]bool{}, agent: &ruleAgent{}, gh: &ruleGitHub{}, au: &ruleAudit{}, store: &ruleStore{rs: map[string]runners.Record{}}}
	st := repos.NewMemStore()
	_ = st.UpsertRepository(context.Background(), repos.Repository{ID: 7, InstallationID: 1, FullName: "alice/demo", Owner: "alice", Name: "demo"})
	_ = st.SetRepositoryPool(context.Background(), 7, true, "t", time.Now())
	_ = st.UpsertPolicy(context.Background(), 7, repos.DefaultPolicy())
	rr.env = demandEnv{repos: st, blocked: &blockedHosts{},
		machines: viewSource{rr.view},
		rule:     func(context.Context) (map[string]bool, error) { return rr.rule, nil }}
	n := 0
	svc := &runners.Service{Store: rr.store, Machines: ruleMachines{}, Resolver: ruleResolver{}, GitHub: rr.gh, Agent: rr.agent, Audit: rr.au,
		PoolName: "crsp-home", NewID: func() string { n++; return string(rune('a' + n)) }, Now: time.Now}
	rr.loop = &demand.Loop{Env: rr.env, Runners: svc, PoolName: "crsp-home", Audit: rr.au,
		Logger: slog.New(slog.NewTextHandler(io.Discard, nil))}
	return rr
}

type viewSource struct{ v *machines.View }

func (s viewSource) List(context.Context) ([]machines.View, error) { return []machines.View{*s.v}, nil }

func ruleJob(id int64) github.Job {
	return github.Job{ID: id, Repository: "alice/demo", Status: "queued", Labels: []string{"self-hosted", "linux", "x64", "crsp-home"},
		CreatedAt: time.Date(2026, 12, 1, 9, 0, int(id), 0, time.UTC)}
}

// CRSP831: a Linux machine with Docker ready and the rule on (an entry, or none)
// makes a runner for a queued job, registers it by JIT, and the job is taken.
func TestRuleOnMakesARunnerForAQueuedJob(t *testing.T) {
	for name, rule := range map[string]map[string]bool{"no entry is on": {}, "explicit on": {"m1": true}} {
		t.Run(name, func(t *testing.T) {
			rr := newRuleRig(t)
			rr.rule = rule
			ctx := context.Background()
			rr.loop.Observe(ctx, ruleJob(1))
			rr.loop.Dispatch(ctx)
			if len(rr.agent.added) != 1 || len(rr.gh.jit) != 1 {
				t.Fatalf("agent started %d, registered %d, blocked %v reason %q events %v", len(rr.agent.added), len(rr.gh.jit), rr.env.Blocked(), rr.loop.Reason("m1"), rr.au.entries)
			}
			spec := rr.agent.added[0]
			if spec.Name != "crsp-job-1-1" || !contains(rr.gh.jit[0].Labels, "crsp-home") || !contains(rr.gh.jit[0].Labels, "self-hosted") {
				t.Fatalf("runner %q registered with %v", spec.Name, rr.gh.jit[0].Labels)
			}
			if !rr.au.has("runner.add", "crsp-job-1-1") {
				t.Fatalf("no Activity event for the runner: %v", rr.au.entries)
			}
			if rr.loop.Waiting() != 0 || rr.loop.Reason("m1") != "" {
				t.Fatalf("waiting %d reason %q", rr.loop.Waiting(), rr.loop.Reason("m1"))
			}
			// GitHub gives the job to that runner.
			taken := ruleJob(1)
			taken.Status, taken.RunnerName = "in_progress", spec.Name
			rr.loop.Observe(ctx, taken)
			rr.loop.Dispatch(ctx)
			if len(rr.agent.added) != 1 || rr.loop.Waiting() != 0 {
				t.Fatalf("a second runner was made: %d", len(rr.agent.added))
			}
			// Two job slots: a third job waits, with the reason.
			for _, id := range []int64{2, 3} {
				rr.loop.Observe(ctx, ruleJob(id))
			}
			rr.loop.Dispatch(ctx)
			if len(rr.agent.added) != 2 || rr.loop.Waiting() != 1 {
				t.Fatalf("started %d waiting %d", len(rr.agent.added), rr.loop.Waiting())
			}
			if !strings.Contains(rr.loop.Reason("m1"), "in use") {
				t.Fatalf("reason %q", rr.loop.Reason("m1"))
			}
		})
	}
}

// CRSP831: with the rule off nothing is made, and the reason is shown.
func TestRuleOffMakesNothingAndSaysWhy(t *testing.T) {
	rr := newRuleRig(t)
	rr.rule = map[string]bool{"m1": false}
	ctx := context.Background()
	rr.loop.Observe(ctx, ruleJob(1))
	rr.loop.Dispatch(ctx)
	if len(rr.agent.added) != 0 || len(rr.gh.jit) != 0 || rr.loop.Waiting() != 1 {
		t.Fatalf("started %d registered %d waiting %d", len(rr.agent.added), len(rr.gh.jit), rr.loop.Waiting())
	}
	why := rr.env.Blocked()["m1"]
	if !strings.Contains(why, "off") || rr.loop.Reason("m1") != why || !rr.au.has("runner.rule_waiting", "off") {
		t.Fatalf("reason %q loop %q events %v", why, rr.loop.Reason("m1"), rr.au.entries)
	}
}

// CRSP831: when the rule is on and a runner still cannot start, the exact reason
// is kept and one Activity event is written.
func TestRuleOnWithoutARunnerSaysWhy(t *testing.T) {
	for name, c := range map[string]struct {
		mod  func(*ruleRig)
		want string
	}{
		"no docker": {func(r *ruleRig) { r.view.Backends = r.view.Backends[:1] }, "Docker is not installed"},
		"not usable": {func(r *ruleRig) {
			r.view.Backends[1].Usable = false
			r.view.Backends[1].Reason = "the socket is closed"
		}, "the socket is closed"},
		"offline":     {func(r *ruleRig) { r.view.Machine.Online = false }, "offline"},
		"no slots":    {func(r *ruleRig) { r.view.Settings.JobSlots = 0 }, "no job slots"},
		"agent fails": {func(r *ruleRig) { r.agent.fail = io.ErrUnexpectedEOF }, "unexpected EOF"},
	} {
		t.Run(name, func(t *testing.T) {
			rr := newRuleRig(t)
			c.mod(rr)
			ctx := context.Background()
			rr.loop.Observe(ctx, ruleJob(1))
			rr.loop.Dispatch(ctx)
			rr.loop.Dispatch(ctx)
			var why string
			if why = rr.env.Blocked()["m1"]; why == "" {
				why = rr.loop.Reason("m1")
			}
			if !strings.Contains(why, c.want) || !rr.au.has("runner.rule_waiting", c.want) {
				t.Fatalf("reason %q, events %v", why, rr.au.entries)
			}
			if len(rr.agent.added) != 0 {
				t.Fatalf("a runner was made")
			}
		})
	}
}

// The label of a job that no container runner offers is the reason, on the machine.
func TestRuleOnLabelMismatchSaysWhy(t *testing.T) {
	rr := newRuleRig(t)
	j := ruleJob(1)
	j.Labels = append(j.Labels, "gpu")
	rr.loop.Observe(context.Background(), j)
	rr.loop.Dispatch(context.Background())
	if !strings.Contains(rr.loop.Reason("m1"), "label gpu is not offered") {
		t.Fatalf("reason %q", rr.loop.Reason("m1"))
	}
}
func contains(s []string, v string) bool {
	for _, x := range s {
		if x == v {
			return true
		}
	}
	return false
}
