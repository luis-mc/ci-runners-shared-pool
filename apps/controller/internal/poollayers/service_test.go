package poollayers

import (
	"context"
	"errors"
	"fmt"
	"slices"
	"sort"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/audit"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/needs"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runners"
)

// fakeRunner is one runner of the fake pool.
type fakeRunner struct {
	versions []string
	restart  bool
	// down is a runner that is not running; stopped one stopped on purpose.
	down, stopped bool
	// busyPolls is how many more state reads see it busy (a job in flight).
	busyPolls int
}

// fakePool is a machine's pool as the scripts would leave it: the supervisor
// restarts a runner with a marker on the next state read when it has no job.
type fakePool struct {
	mu      sync.Mutex
	done    []string
	runners map[string]*fakeRunner
	check   string
	log     []string
	failAdd bool
	checked string
}

func (p *fakePool) RunStep(_ context.Context, _ string, s Step) (StepResult, error) {
	p.mu.Lock()
	defer p.mu.Unlock()
	switch s.Action {
	case "state":
		p.log = append(p.log, "state")
		var b strings.Builder
		for _, v := range p.done {
			fmt.Fprintf(&b, "version|%s|done\n", v)
			if v == p.checked {
				for _, l := range strings.Split(strings.TrimSpace(p.check), "\n") {
					fmt.Fprintf(&b, "check|%s|%s\n", v, l)
				}
			}
		}
		names := make([]string, 0, len(p.runners))
		for n := range p.runners {
			names = append(names, n)
		}
		sort.Strings(names)
		for _, n := range names {
			r := p.runners[n]
			busy := r.busyPolls > 0
			if busy {
				r.busyPolls--
			} else if r.restart && !r.down {
				r.restart = false
				p.log = append(p.log, "restarted "+n)
			}
			fmt.Fprintf(&b, "runner|%s|%s|%s|%s|%s|%s\n", n, bit(!r.down && !r.stopped), bit(busy), bit(r.restart), strings.Join(r.versions, " "), bit(r.stopped))
		}
		return StepResult{OK: true, Output: b.String()}, nil
	case "add":
		p.log = append(p.log, "add "+s.Version+" "+s.Packages[0])
		if p.failAdd {
			return StepResult{ExitCode: 1, Output: "the packages could not be downloaded\n"}, nil
		}
		p.done = append(p.done, s.Version)
		return StepResult{OK: true, Output: "done " + s.Version + "\n"}, nil
	case "runner":
		r := p.runners[s.Runner]
		if slices.Contains(r.versions, s.Version) {
			p.log = append(p.log, "already "+s.Runner)
			return StepResult{OK: true, Output: "already\n"}, nil
		}
		r.versions, r.restart = []string{s.Version}, true
		p.log = append(p.log, "env "+s.Runner)
		return StepResult{OK: true, Output: "restart\n"}, nil
	case "check":
		p.log = append(p.log, "check "+s.Version)
		p.checked = s.Version // check-layer.sh keeps its lines in the layer's check file
		code := 0
		if strings.Contains(p.check, "|fail|") {
			code = 1
		}
		return StepResult{OK: code == 0, ExitCode: code, Output: p.check}, nil
	}
	return StepResult{}, errors.New("unknown step")
}

func bit(b bool) string {
	if b {
		return "1"
	}
	return "0"
}

func (p *fakePool) steps() []string {
	p.mu.Lock()
	defer p.mu.Unlock()
	var out []string
	for _, l := range p.log {
		if l != "state" {
			out = append(out, l)
		}
	}
	return out
}

func newService(p *fakePool) *Service {
	return &Service{Steps: p, Wait: func(ctx context.Context, _ time.Duration) error { return ctx.Err() }}
}

// finish waits for the background add of a machine (bounded; no sleep).
func finish(t *testing.T, s *Service, m string) {
	t.Helper()
	s.mu.Lock()
	run := s.runs[m]
	s.mu.Unlock()
	if run == nil {
		return
	}
	select {
	case <-run.done:
	case <-time.After(5 * time.Second):
		t.Fatal("the add did not end")
	}
}

var owner = audit.Actor{Login: "owner"}

// Route files: the files at the pin, then each runner one at a time in name
// order, a busy runner waited for, then the launch check; nothing else.
func TestAddFilesRestartsRunnersOneAtATimeAfterTheirJob(t *testing.T) {
	p := &fakePool{runners: map[string]*fakeRunner{
		"r2": {}, "r1": {busyPolls: 3}, "r3": {}}, check: "r1|ok|\nr2|skip|no browser downloaded yet\n"}
	s := newService(p)
	st, err := s.Add(context.Background(), owner, "playwright", []string{"m1"})
	if err != nil || st.State != needs.LayerAdding || st.Route != needs.RouteFiles || st.Layer != "browsers" {
		t.Fatalf("add: %+v %v", st, err)
	}
	finish(t, s, "m1")
	want := []string{"add " + runners.PlaywrightPin + " libasound2t64",
		"env r1", "env r2", "env r3", "restarted r2", "restarted r3", "restarted r1", "check " + runners.PlaywrightPin}
	if got := p.steps(); !slices.Equal(got, want) {
		t.Fatalf("steps\n got %q\nwant %q", got, want)
	}
	// r1 was busy for three reads: its restart waited for them
	if n := strings.Count(strings.Join(p.log[:slices.Index(p.log, "restarted r1")], ","), "state"); n < 4 {
		t.Fatalf("r1 restarted after %d reads; it was busy for 3", n)
	}
	got, err := s.Status(context.Background(), "browsers", []string{"m1"})
	if err != nil || got.State != needs.LayerOn || got.RunnersRestarted != 3 || got.RunnersTotal != 3 || got.PlaywrightVersion != runners.PlaywrightPin {
		t.Fatalf("status: %+v %v", got, err)
	}
}

// A runner with the line already is not restarted, and a second add of a
// version the pool has adds no files.
func TestAddFilesTouchesOnlyRunnersThatNeedIt(t *testing.T) {
	p := &fakePool{done: []string{runners.PlaywrightPin}, runners: map[string]*fakeRunner{
		"r1": {versions: []string{runners.PlaywrightPin}}, "r2": {}}, check: "r1|ok|\n"}
	s := newService(p)
	if _, err := s.Add(context.Background(), owner, "browsers", []string{"m1"}); err != nil {
		t.Fatal(err)
	}
	finish(t, s, "m1")
	want := []string{"already r1", "env r2", "restarted r2", "check " + runners.PlaywrightPin}
	if got := p.steps(); !slices.Equal(got, want) {
		t.Fatalf("steps %q", got)
	}
}

// A higher Playwright the pool has stays: the add never lowers it.
func TestAddFilesNeverLowersPlaywright(t *testing.T) {
	p := &fakePool{done: []string{"1.2.0", "9.9.0"}, runners: map[string]*fakeRunner{"r1": {}}, check: "r1|ok|\n"}
	s := newService(p)
	if _, err := s.Add(context.Background(), owner, "browsers", []string{"m1"}); err != nil {
		t.Fatal(err)
	}
	finish(t, s, "m1")
	if got := p.steps(); !slices.Equal(got, []string{"env r1", "restarted r1", "check 9.9.0"}) {
		t.Fatalf("steps %q", got)
	}
}

func TestAddFilesFailuresAreCheckFailedWithTheReason(t *testing.T) {
	p := &fakePool{failAdd: true, runners: map[string]*fakeRunner{"r1": {}}}
	s := newService(p)
	if _, err := s.Add(context.Background(), owner, "browsers", []string{"m1"}); err != nil {
		t.Fatal(err)
	}
	finish(t, s, "m1")
	if got := p.steps(); len(got) != 1 {
		t.Fatalf("a runner was touched after a failed add: %q", got)
	}
	p.failAdd, p.check = false, "r1|fail|libnss3.so libgbm.so.1\n"
	if _, err := s.Add(context.Background(), owner, "browsers", []string{"m1"}); err != nil {
		t.Fatal(err)
	}
	finish(t, s, "m1")
	st, err := s.Status(context.Background(), "browsers", []string{"m1"})
	if err != nil || st.State != needs.LayerCheckFailed || !strings.Contains(st.Reason, "libnss3.so libgbm.so.1") {
		t.Fatalf("status: %+v %v", st, err)
	}
}

// Status from the pool's markers: off before an add; on with the reason when no
// browser could be checked; counts of runners that run with the layer.
func TestStatusFromThePoolsMarkers(t *testing.T) {
	cases := []struct {
		name, out, state, reason string
		restarted, total         int
	}{
		{"off", "runner|r1|1|0|0|\n", needs.LayerOff, "", 0, 1},
		{"half", "version|1.65.1|done\ncheck|1.65.1|r1|ok|\nrunner|r1|1|0|0|1.65.1\nrunner|r2|1|1|1|1.65.1\n", needs.LayerAdding, "1 of 2 runners", 1, 2},
		{"skip", "version|1.65.1|done\ncheck|1.65.1|r1|skip|no browser downloaded yet\nrunner|r1|1|0|0|1.65.1\n", needs.LayerOn, "no runner has downloaded a browser yet", 1, 1},
		{"unchecked", "version|1.65.1|done\nrunner|r1|1|0|0|1.65.1\n", needs.LayerChecking, "has not run", 1, 1},
	}
	for _, c := range cases {
		s := &Service{Steps: stepsFunc(func(Step) StepResult { return StepResult{OK: true, Output: c.out} })}
		st, err := s.Status(context.Background(), "browsers", []string{"m1"})
		if err != nil || st.State != c.state || !strings.Contains(st.Reason, c.reason) {
			t.Errorf("%s: %+v %v", c.name, st, err)
		}
		if c.state != needs.LayerOff && (st.RunnersRestarted != c.restarted || st.RunnersTotal != c.total) {
			t.Errorf("%s: counts %+v", c.name, st)
		}
	}
}

type stepsFunc func(Step) StepResult

func (f stepsFunc) RunStep(_ context.Context, _ string, s Step) (StepResult, error) { return f(s), nil }

func TestIdleIsFalseWhileARunnerHasAJob(t *testing.T) {
	out := "runner|r1|1|0|0|\n"
	s := &Service{Steps: stepsFunc(func(Step) StepResult { return StepResult{OK: true, Output: out} })}
	if idle, err := s.Idle(context.Background(), []string{"m1", "m2"}); err != nil || !idle {
		t.Fatalf("idle: %v %v", idle, err)
	}
	out = "runner|r1|1|0|0|\nrunner|r2|1|1|0|\n"
	if idle, err := s.Idle(context.Background(), []string{"m1"}); err != nil || idle {
		t.Fatalf("busy: %v %v", idle, err)
	}
	fail := &Service{Steps: stepsFunc(func(Step) StepResult { return StepResult{ExitCode: -1, Message: "no pool"} })}
	if _, err := fail.Idle(context.Background(), []string{"m1"}); err == nil {
		t.Fatal("an unread pool is idle")
	}
}

type fakeImages struct {
	layers   map[string][]string
	rebuilds []string
	built    bool
}

func (f *fakeImages) GetImageLayers(_ context.Context, m, os string) ([]string, error) {
	return f.layers[m+":"+os], nil
}

func (f *fakeImages) SetImageLayers(_ context.Context, _ audit.Actor, m, os string, l []string) ([]string, error) {
	sort.Strings(l)
	f.layers[m+":"+os] = l
	return l, nil
}

func (f *fakeImages) StartRebuild(_ context.Context, _ audit.Actor, m string) error {
	f.rebuilds = append(f.rebuilds, m)
	return nil
}

func (f *fakeImages) Built(context.Context, string, string) (bool, error) { return f.built, nil }

// Route image: the layer is turned on for the image and the rebuild starts; no
// pool step runs, so no runner restarts.
func TestAddImageTurnsTheLayerOnAndStartsTheRebuild(t *testing.T) {
	img := &fakeImages{layers: map[string][]string{"m1:linux": {"kvm"}}}
	steps := stepsFunc(func(s Step) StepResult { panic("a pool step ran for an image layer: " + s.Action) })
	s := &Service{Steps: steps, Images: img, Rebuild: img}
	st, err := s.Add(context.Background(), owner, "llvm", []string{"m1", "m2"})
	if err != nil || st.State != needs.LayerAdding || st.Route != needs.RouteImage {
		t.Fatalf("add: %+v %v", st, err)
	}
	if !slices.Equal(img.layers["m1:linux"], []string{"kvm", "llvm"}) || !slices.Equal(img.layers["m2:linux"], []string{"llvm"}) {
		t.Fatalf("layers %v", img.layers)
	}
	if !slices.Equal(img.rebuilds, []string{"m1", "m2"}) {
		t.Fatalf("rebuilds %v", img.rebuilds)
	}
	img.built = true
	if st, _ := s.Status(context.Background(), "llvm", []string{"m1", "m2"}); st.State != needs.LayerOn {
		t.Fatalf("built: %+v", st)
	}
	if st, _ := s.Status(context.Background(), "kvm", []string{"m2"}); st.State != needs.LayerOff {
		t.Fatalf("other layer: %+v", st)
	}
	// without a rebuild path the layer stays turned on and says when it comes
	s.Rebuild = nil
	if st, _ := s.Status(context.Background(), "llvm", []string{"m1"}); st.State != needs.LayerAdding || !strings.Contains(st.Reason, "next image build") {
		t.Fatalf("no rebuild: %+v", st)
	}
}

func TestImageLayerIDOfBrowsersIsPlaywright(t *testing.T) {
	if ImageLayerID("browsers") != "playwright" || ImageLayerID("playwright") != "playwright" || ImageLayerID("llvm") != "llvm" {
		t.Fatal("image ids")
	}
}

// Every runner of the container is marked, whatever its pool group, before
// the first is waited for: a busy runner of one group never keeps the runners
// of the other groups from getting the layer.
func TestAddFilesMarksEveryGroupBeforeWaiting(t *testing.T) {
	p := &fakePool{runners: map[string]*fakeRunner{
		"gameroompc-pool-1-1": {busyPolls: 50}, "gameroompc-pool-2-1": {}, "gameroompc-pool-4-1": {}},
		check: "gameroompc-pool-1-1|ok|\n"}
	s := newService(p)
	if _, err := s.Add(context.Background(), owner, "browsers", []string{"m1"}); err != nil {
		t.Fatal(err)
	}
	finish(t, s, "m1")
	steps := p.steps()
	want := []string{"env gameroompc-pool-1-1", "env gameroompc-pool-2-1", "env gameroompc-pool-4-1"}
	if !slices.Equal(steps[1:4], want) {
		t.Fatalf("steps %q", steps)
	}
	for _, n := range []string{"gameroompc-pool-1-1", "gameroompc-pool-2-1", "gameroompc-pool-4-1"} {
		if !slices.Equal(p.runners[n].versions, []string{runners.PlaywrightPin}) || p.runners[n].restart {
			t.Fatalf("%s: %+v", n, p.runners[n])
		}
	}
}

// A runner that is not running gets the line and no wait: its next start
// reads the env file. A stopped runner is not counted at all.
func TestAddFilesDoesNotWaitForADeadRunner(t *testing.T) {
	p := &fakePool{runners: map[string]*fakeRunner{
		"r1": {}, "r2": {down: true}, "r3": {stopped: true}}, check: "r1|ok|\n"}
	s := newService(p)
	if _, err := s.Add(context.Background(), owner, "browsers", []string{"m1"}); err != nil {
		t.Fatal(err)
	}
	finish(t, s, "m1") // would time out when it waited for r2
	if slices.Contains(p.steps(), "env r3") {
		t.Fatalf("a stopped runner was marked: %q", p.steps())
	}
	got, err := s.Status(context.Background(), "browsers", []string{"m1"})
	if err != nil || got.State != needs.LayerOn || got.RunnersRestarted != 2 || got.RunnersTotal != 2 {
		t.Fatalf("status: %+v %v", got, err)
	}
}

// The progress reaches N of N when the runners that are down or stopped are
// counted by what they will do, and not before for a runner still marked.
func TestStatusProgressCompletes(t *testing.T) {
	v := runners.PlaywrightPin
	head := "version|" + v + "|done\ncheck|" + v + "|r1|ok|\n"
	cases := []struct {
		name, out        string
		restarted, total int
	}{
		{"waiting", head + "runner|r1|1|0|0|" + v + "|0\nrunner|r2|1|1|1|" + v + "|0\n", 1, 2},
		{"dead runner with marker", head + "runner|r1|1|0|0|" + v + "|0\nrunner|r2|0|0|1|" + v + "|0\n", 2, 2},
		{"stopped runner", head + "runner|r1|1|0|0|" + v + "|0\nrunner|r2|0|0|0||1\n", 1, 1},
	}
	for _, c := range cases {
		s := &Service{Steps: stepsFunc(func(Step) StepResult { return StepResult{OK: true, Output: c.out} })}
		st, err := s.Status(context.Background(), "browsers", []string{"m1"})
		if err != nil || st.RunnersRestarted != c.restarted || st.RunnersTotal != c.total {
			t.Errorf("%s: %+v %v", c.name, st, err)
		}
		if c.restarted < c.total && st.State != needs.LayerAdding {
			t.Errorf("%s: ready while a runner waits: %+v", c.name, st)
		}
		if c.restarted == c.total && (st.State != needs.LayerOn || st.Reason != "") {
			t.Errorf("%s: not ready: %+v", c.name, st)
		}
	}
}

// IMG10: pool-1 runners have the layer, pool-2 and pool-4 runners (added or
// registered again later, their env file empty) do not. Repair writes the layer
// to every one of them with no click, and each is restarted when idle.
func staleGroups() *fakePool {
	v := runners.PlaywrightPin
	return &fakePool{done: []string{v}, check: "gameroompc-pool-1-1|ok|\n", checked: v, runners: map[string]*fakeRunner{
		"gameroompc-pool-1-1": {versions: []string{v}}, "gameroompc-pool-2-1": {}, "gameroompc-pool-4-1": {busyPolls: 1},
		"gameroompc-pool-4-2": {stopped: true}}}
}

func TestRepairGivesEveryGroupTheLayer(t *testing.T) {
	p := staleGroups()
	s := newService(p)
	got, err := s.Repair(context.Background(), "m1", "browsers")
	want := []string{"gameroompc-pool-2-1", "gameroompc-pool-4-1"}
	if err != nil || !slices.Equal(got, want) {
		t.Fatalf("repaired %v %v", got, err)
	}
	if st := p.steps(); !slices.Equal(st, []string{"env gameroompc-pool-2-1", "env gameroompc-pool-4-1"}) {
		t.Fatalf("steps %q", st)
	}
	// nothing is left to repair, the stopped runner stays alone
	if again, err := s.Repair(context.Background(), "m1", "browsers"); err != nil || len(again) != 0 {
		t.Fatalf("second repair %v %v", again, err)
	}
}

func TestRepairWithoutAFinishedLayerDoesNothing(t *testing.T) {
	p := &fakePool{runners: map[string]*fakeRunner{"r1": {}}}
	if got, err := newService(p).Repair(context.Background(), "m1", "browsers"); err != nil || len(got) != 0 || len(p.steps()) != 0 {
		t.Fatalf("%v %v %q", got, err, p.steps())
	}
}

// The launch check is not ready while a runner of another group lacks the
// layer; reading it repairs the runner, and it is ready once all have it.
func TestStatusIsNotReadyUntilEveryRunnerHasTheLayer(t *testing.T) {
	p := staleGroups()
	s := newService(p)
	st, err := s.Status(context.Background(), "browsers", []string{"m1"})
	if err != nil || st.State != needs.LayerAdding || st.RunnersRestarted != 1 || st.RunnersTotal != 3 {
		t.Fatalf("first read: %+v %v", st, err)
	}
	if len(p.steps()) != 2 {
		t.Fatalf("the read did not repair: %q", p.steps())
	}
	for i := 0; i < 3; i++ { // the supervisor restarts the idle ones on state reads
		st, err = s.Status(context.Background(), "browsers", []string{"m1"})
	}
	if err != nil || st.State != needs.LayerOn || st.RunnersRestarted != 3 || st.RunnersTotal != 3 {
		t.Fatalf("after repair: %+v %v", st, err)
	}
}

func TestRepairAllTriesEveryMachine(t *testing.T) {
	p := staleGroups()
	if err := newService(p).RepairAll(context.Background(), []string{"m1", "m2"}); err != nil {
		t.Fatal(err)
	}
}

// CRSP629: while the image builds the layer shows the build's progress; a
// failed build is a failed state with its reason (the page offers Try again).
func TestImageStatusShowsBuildProgressAndFailure(t *testing.T) {
	img := &fakeImages{layers: map[string][]string{"m1:linux": {"llvm"}}}
	var b *Build
	s := &Service{Steps: stepsFunc(func(Step) StepResult { panic("no pool step") }), Images: img, Rebuild: img,
		Builds: func(context.Context, string) (*Build, error) { return b, nil }}
	b = &Build{LayerBuild: needs.LayerBuild{Step: 2, StepsTotal: 5, TypicalSeconds: 600}, Running: true}
	st, _ := s.Status(context.Background(), "llvm", []string{"m1"})
	if st.State != needs.LayerAdding || st.Build == nil || st.Build.Step != 2 || st.Build.StepsTotal != 5 {
		t.Fatalf("running: %+v", st)
	}
	b = &Build{Failed: true, Why: "no space left"}
	st, _ = s.Status(context.Background(), "llvm", []string{"m1"})
	if st.State != needs.LayerCheckFailed || st.Reason != "no space left" {
		t.Fatalf("failed: %+v", st)
	}
}
