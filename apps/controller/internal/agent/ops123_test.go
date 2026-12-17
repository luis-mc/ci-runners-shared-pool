package agent

import (
	"context"
	"errors"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend/container"
	agentv1 "github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/gen/agent/v1"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/machines"
)

// poolBox is a pool container with one runner: its clean-up result file and
// the busy file of its job.
type poolBox struct {
	mu     sync.Mutex
	name   string
	reason string // the runner's crsp-clean.json
	busy   bool
	// after is what a clean-up leaves in the result file.
	after string
	ran   chan struct{}
}

func (p *poolBox) Clean(context.Context) ([]ContainerClean, error) {
	p.mu.Lock()
	defer p.mu.Unlock()
	return []ContainerClean{{Name: p.name, UncleanReason: p.reason}}, nil
}
func (p *poolBox) Apply(context.Context, string, bool, bool) error { return nil }
func (p *poolBox) CleanRunner(context.Context, string) error {
	p.mu.Lock()
	defer p.mu.Unlock()
	if p.busy {
		return container.ErrRunnerBusy
	}
	p.reason = p.after
	p.ran <- struct{}{}
	return nil
}

type sink struct {
	mu   sync.Mutex
	got  []*agentv1.RunnerCleanStatus
	seen chan *agentv1.RunnerCleanStatus
}

func newSink() *sink { return &sink{seen: make(chan *agentv1.RunnerCleanStatus, 16)} }

func (s *sink) out(m *agentv1.SessionRequest) error {
	for _, r := range m.GetRunnerClean().GetRunners() {
		s.mu.Lock()
		s.got = append(s.got, r)
		s.mu.Unlock()
		s.seen <- r
	}
	return nil
}

func poolLink(box *poolBox, s *sink, limit time.Duration) *link {
	cfg := Config{
		Caches:         FoundRunners{Container: box, Find: func(context.Context) ([]CacheRunner, error) { return nil, nil }},
		DrainPollEvery: time.Millisecond,
		CleanNowLimit:  limit,
		AutoCleanEvery: time.Hour,
	}
	cfg.Gate = NewGate(nil)
	cfg.defaults()
	return &link{cfg: cfg, out: s.out, facts: &agentv1.Facts{Os: "linux"}}
}

func waitReport(t *testing.T, s *sink, cleanedNow bool) *agentv1.RunnerCleanStatus {
	t.Helper()
	deadline := time.After(10 * time.Second)
	for {
		select {
		case r := <-s.seen:
			if r.GetRunnerName() == "pool-2" && r.GetCleanedNow() == cleanedNow {
				return r
			}
		case <-deadline:
			t.Fatal("no report")
		}
	}
}

// OPS123 (b): Clean up now on an idle pool runner runs its clean-up script and
// ends the controller's ask with the result. Before, the agent only wiped the
// dependency folder and never said it was done, so the ask ran out its time.
func TestContainerCleanNowRunsTheCleanUpAndEndsTheAsk(t *testing.T) {
	box := &poolBox{name: "pool-2", reason: "the clean-up of the last job left a process in place", ran: make(chan struct{}, 4)}
	s := newSink()
	l := poolLink(box, s, 0)
	l.applyHygiene(context.Background(), &agentv1.RunnerHygiene{RunnerName: "pool-2", KeepDependencies: true, CleanNow: true})
	r := waitReport(t, s, true)
	if r.GetUncleanReason() != "" {
		t.Fatalf("the runner is clean after the clean-up, the report says %q", r.GetUncleanReason())
	}
	select {
	case <-box.ran:
	default:
		t.Fatal("the clean-up script did not run")
	}
}

// OPS123 (b): a clean-up that leaves something in place ends the ask with that
// reason, not with the time limit.
func TestContainerCleanNowThatLeavesSomethingSaysWhat(t *testing.T) {
	box := &poolBox{name: "pool-2", reason: "old", after: "the clean-up of the last job left /tmp/x in place", ran: make(chan struct{}, 4)}
	s := newSink()
	l := poolLink(box, s, 0)
	l.applyHygiene(context.Background(), &agentv1.RunnerHygiene{RunnerName: "pool-2", KeepDependencies: true, CleanNow: true})
	if r := waitReport(t, s, true); !strings.Contains(r.GetUncleanReason(), "/tmp/x") {
		t.Fatalf("reason %q", r.GetUncleanReason())
	}
}

// OPS123 (b): a runner with a job is never cleaned under it, and the ask ends at
// the agent's limit with a plain reason that names the job.
func TestContainerCleanNowNamesTheJobThatBlocks(t *testing.T) {
	box := &poolBox{name: "pool-2", reason: "old", ran: make(chan struct{}, 4)}
	s := newSink()
	l := poolLink(box, s, 20*time.Millisecond)
	l.cfg.Gate.running["k"] = machines.JobRef{RunnerName: "pool-2", Repository: "a/b", Job: "unit 1/2"}
	l.applyHygiene(context.Background(), &agentv1.RunnerHygiene{RunnerName: "pool-2", KeepDependencies: true, CleanNow: true})
	r := waitReport(t, s, true)
	if !strings.Contains(r.GetUncleanReason(), "a job still runs on it (a/b unit 1/2)") {
		t.Fatalf("reason %q", r.GetUncleanReason())
	}
	if len(box.ran) != 0 {
		t.Fatal("the clean-up ran under a job")
	}
}

// OPS123 (b): a job the agent does not know (the runner's busy file) blocks too.
func TestContainerCleanNowRespectsTheBusyFile(t *testing.T) {
	box := &poolBox{name: "pool-2", reason: "old", busy: true, ran: make(chan struct{}, 4)}
	s := newSink()
	l := poolLink(box, s, 20*time.Millisecond)
	l.applyHygiene(context.Background(), &agentv1.RunnerHygiene{RunnerName: "pool-2", KeepDependencies: true, CleanNow: true})
	if r := waitReport(t, s, true); !strings.Contains(r.GetUncleanReason(), "a job still runs on it") {
		t.Fatalf("reason %q", r.GetUncleanReason())
	}
	if len(box.ran) != 0 {
		t.Fatal("the clean-up ran under a job")
	}
}

// OPS123 (b): a runner the pool container does not list ends the ask at once
// with that fact.
func TestContainerCleanNowOfAnUnknownRunnerSaysSo(t *testing.T) {
	box := &poolBox{name: "other", ran: make(chan struct{}, 4)}
	s := newSink()
	l := poolLink(box, s, 0)
	l.applyHygiene(context.Background(), &agentv1.RunnerHygiene{RunnerName: "pool-2", CleanNow: true})
	if r := waitReport(t, s, true); !strings.Contains(r.GetUncleanReason(), "does not list runner pool-2") {
		t.Fatalf("reason %q", r.GetUncleanReason())
	}
}

// OPS123 (a): a runner left not clean whose job is gone is cleaned by the
// agent's own round, with no click, and not again within the retry interval.
func TestContainerRunnerNotCleanIsCleanedWithoutAClick(t *testing.T) {
	box := &poolBox{name: "pool-2", reason: "the clean-up of the last job left a process in place", ran: make(chan struct{}, 4)}
	s := newSink()
	l := poolLink(box, s, 0)
	ans := &agentv1.RunnerHygiene{RunnerName: "pool-2", KeepDependencies: true}
	l.applyHygiene(context.Background(), ans)
	if r := waitReport(t, s, false); r.GetUncleanReason() != "" {
		t.Fatalf("the report after the clean-up says %q", r.GetUncleanReason())
	}
	<-box.ran // the one clean-up of the first answer
	box.mu.Lock()
	box.reason = "left again"
	box.mu.Unlock()
	l.applyHygiene(context.Background(), ans) // inside the retry interval: no second try, so nothing to wait for
	if len(box.ran) != 0 {
		t.Fatal("cleaned twice inside the retry interval")
	}
}

// OPS123 (a): the automatic clean-up never runs while a job runs on the runner.
func TestAutomaticCleanWaitsForTheJob(t *testing.T) {
	box := &poolBox{name: "pool-2", reason: "old", ran: make(chan struct{}, 4)}
	s := newSink()
	l := poolLink(box, s, 0)
	l.cfg.Gate.running["k"] = machines.JobRef{RunnerName: "pool-2"}
	l.applyHygiene(context.Background(), &agentv1.RunnerHygiene{RunnerName: "pool-2", KeepDependencies: true})
	// the try is a goroutine: wait until it released the runner
	deadline := time.After(10 * time.Second)
	for {
		l.hyg.mu.Lock()
		running := l.hyg.active["clean|pool-2"]
		l.hyg.mu.Unlock()
		if !running {
			break
		}
		select {
		case <-deadline:
			t.Fatal("the automatic clean-up never ended")
		case <-time.After(time.Millisecond):
		}
	}
	if len(box.ran) != 0 {
		t.Fatal("cleaned under a job")
	}
}

// poolDown is a pool container that is stopped: it lists no runner until the
// agent starts it (OPS126).
type poolDown struct {
	*poolBox
	started  bool
	startErr error
	gone     bool // the runner's folder is gone after the start (container recreated)
}

func (p *poolDown) Clean(ctx context.Context) ([]ContainerClean, error) {
	p.mu.Lock()
	up := p.started
	gone := p.gone
	p.mu.Unlock()
	if !up || gone {
		return nil, nil
	}
	return p.poolBox.Clean(ctx)
}

func (p *poolDown) StartPool(context.Context) error {
	p.mu.Lock()
	defer p.mu.Unlock()
	if p.startErr != nil {
		return p.startErr
	}
	p.started = true
	return nil
}

// OPS126: Clean up now on a runner whose pool container is stopped starts the
// pool and cleans the runner, instead of saying the pool "may be stopped".
func TestContainerCleanNowStartsAStoppedPoolAndCleans(t *testing.T) {
	box := &poolDown{poolBox: &poolBox{name: "pool-2", reason: "left a process", ran: make(chan struct{}, 4)}}
	s := newSink()
	l := poolLink(box.poolBox, s, 0)
	l.cfg.Caches = FoundRunners{Container: box, Find: func(context.Context) ([]CacheRunner, error) { return nil, nil }}
	l.applyHygiene(context.Background(), &agentv1.RunnerHygiene{RunnerName: "pool-2", KeepDependencies: true, CleanNow: true})
	if r := waitReport(t, s, true); r.GetUncleanReason() != "" {
		t.Fatalf("the runner is clean after the pool starts: %q", r.GetUncleanReason())
	}
	if !box.started {
		t.Fatal("the pool was not started")
	}
}

// OPS126: a pool that comes back without the runner's folder holds nothing to
// clean: the ask ends clean, so the runner is made again.
func TestContainerCleanNowOnAGoneRunnerEndsClean(t *testing.T) {
	box := &poolDown{poolBox: &poolBox{name: "pool-2", reason: "x", ran: make(chan struct{}, 4)}, gone: true}
	s := newSink()
	l := poolLink(box.poolBox, s, 0)
	l.cfg.Caches = FoundRunners{Container: box, Find: func(context.Context) ([]CacheRunner, error) { return nil, nil }}
	l.applyHygiene(context.Background(), &agentv1.RunnerHygiene{RunnerName: "pool-2", KeepDependencies: true, CleanNow: true})
	if r := waitReport(t, s, true); r.GetUncleanReason() != "" {
		t.Fatalf("reason %q", r.GetUncleanReason())
	}
}

// OPS126: a pool that cannot be started ends the ask with that cause.
func TestContainerCleanNowThatCannotStartThePoolSaysWhy(t *testing.T) {
	box := &poolDown{poolBox: &poolBox{name: "pool-2", ran: make(chan struct{}, 4)}, startErr: errors.New("docker: daemon not running")}
	s := newSink()
	l := poolLink(box.poolBox, s, 0)
	l.cfg.Caches = FoundRunners{Container: box, Find: func(context.Context) ([]CacheRunner, error) { return nil, nil }}
	l.applyHygiene(context.Background(), &agentv1.RunnerHygiene{RunnerName: "pool-2", KeepDependencies: true, CleanNow: true})
	if r := waitReport(t, s, true); !strings.Contains(r.GetUncleanReason(), "daemon not running") {
		t.Fatalf("reason %q", r.GetUncleanReason())
	}
}
