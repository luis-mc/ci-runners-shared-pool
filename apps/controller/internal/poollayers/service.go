package poollayers

import (
	"context"
	"errors"
	"fmt"
	"slices"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/audit"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/needs"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runners"
)

// Step is one step of adding a layer to a machine's persistent Linux pool,
// run by the machine's agent in the pool (images/persistent):
//   - state: layer-state.sh, read only;
//   - add: add-layer.sh, the packages unpacked into /deps for Version;
//   - check: check-layer.sh, the launch check of Version;
//   - runner: layer-runner.sh, Runner gets the env line of Version and a
//     restart marker the pool's supervisor acts on only while it has no job.
type Step struct {
	Action, Layer, Version, Runner string
	Packages                       []string
	Timeout                        time.Duration
}

// StepResult is how a step went: the script's exit code and output. A step
// that ran and failed is no error; an error means no answer came.
type StepResult struct {
	OK       bool
	ExitCode int
	Output   string
	Message  string
}

// Steps runs one step on a machine (the agent link in the wiring).
type Steps interface {
	RunStep(ctx context.Context, machineID string, s Step) (StepResult, error)
}

// ImageLayers is the layer choice of each machine's Linux image (the Images
// tab, settings.Service).
type ImageLayers interface {
	GetImageLayers(ctx context.Context, machineID, os string) ([]string, error)
	SetImageLayers(ctx context.Context, actor audit.Actor, machineID, os string, layers []string) ([]string, error)
}

// Rebuilder starts the rebuild with drain of a machine's Linux image (runners
// R5.35) and says whether the image the pool runs has a layer. Nil in the
// wiring until the controller has a rebuild path: the layer then stays turned
// on for the image and is built in at the next image build.
type Rebuilder interface {
	StartRebuild(ctx context.Context, actor audit.Actor, machineID string) error
	Built(ctx context.Context, machineID, imageLayerID string) (bool, error)
}

// Build is the newest image build of a machine, as the layer states need it
// (CRSP629): Failed says it ended in failure and Why is the reason.
type Build struct {
	needs.LayerBuild
	Running bool
	Failed  bool
	Why     string
}

// Steps' timeouts.
const (
	addTimeout   = 30 * time.Minute
	shortTimeout = 2 * time.Minute
)

// imageOS is the image the layers are chosen for.
const imageOS = "linux"

// ImageLayerID is the Images tab id of a layer (the browsers layer is
// "playwright" there).
func ImageLayerID(layer string) string {
	if id := NormalLayerID(layer); id != runners.LayerBrowsers {
		return id
	}
	return "playwright"
}

// Service implements Adder (CRSP522, runners R5.32).
type Service struct {
	Steps   Steps
	Images  ImageLayers
	Rebuild Rebuilder
	// Builds reads the newest image build of a machine; nil when the wiring
	// has none (CRSP629).
	Builds func(ctx context.Context, machineID string) (*Build, error)
	// Packages of the browsers layer; nil means BrowserPackages.
	Packages []string
	// Poll is how often a runner's restart is looked at; 0 means 10 seconds.
	Poll time.Duration
	// Wait waits d or until ctx ends; nil means a timer. Tests pass their own.
	Wait func(ctx context.Context, d time.Duration) error
	// Base is the context of the work that goes on after Add returns; nil
	// means context.Background().
	Base context.Context //nolint:containedctx // the life of the background adds
	Log  func(msg string, kv ...any)

	mu   sync.Mutex
	runs map[string]*filesRun // machine id -> the add in flight
}

var _ Adder = (*Service)(nil)

// filesRun is one add of the browsers files on one machine.
type filesRun struct {
	state, reason    string
	version          string
	restarted, total int
	done             chan struct{}
}

// Add implements Adder.
func (s *Service) Add(ctx context.Context, actor audit.Actor, layer string, machineIDs []string) (Status, error) {
	r := RouteOf(layer)
	if r.Route == needs.RouteImage {
		return s.addImage(ctx, actor, r, machineIDs)
	}
	if len(machineIDs) == 0 {
		return Status{}, errors.New("no machine has a Linux pool")
	}
	s.mu.Lock()
	if s.runs == nil {
		s.runs = map[string]*filesRun{}
	}
	for _, m := range machineIDs {
		if _, busy := s.runs[m]; busy {
			continue
		}
		run := &filesRun{state: needs.LayerAdding, reason: "adding the files", done: make(chan struct{})}
		s.runs[m] = run
		go s.addFiles(m, r.Layer, run)
	}
	s.mu.Unlock()
	return Status{Layer: r.Layer, Route: r.Route, State: needs.LayerAdding, Reason: "adding the files"}, nil
}

func (s *Service) base() context.Context {
	if s.Base != nil {
		return s.Base
	}
	return context.Background()
}

func (s *Service) wait(ctx context.Context) error {
	d := s.Poll
	if d <= 0 {
		d = 10 * time.Second
	}
	if s.Wait != nil {
		return s.Wait(ctx, d)
	}
	t := time.NewTimer(d)
	defer t.Stop()
	select {
	case <-t.C:
		return nil
	case <-ctx.Done():
		return ctx.Err()
	}
}

func (s *Service) log(msg string, kv ...any) {
	if s.Log != nil {
		s.Log(msg, kv...)
	}
}

func (s *Service) set(run *filesRun, f func(r *filesRun)) {
	s.mu.Lock()
	defer s.mu.Unlock()
	f(run)
}

// addFiles is the files route on one machine: the files, then each runner
// that needs the new environment, one at a time, then the launch check.
func (s *Service) addFiles(machineID, layer string, run *filesRun) {
	ctx := s.base()
	end := func(state, reason string) {
		s.mu.Lock()
		run.state, run.reason = state, reason
		delete(s.runs, machineID)
		s.mu.Unlock()
		close(run.done)
		s.log("pool layer", "machine", machineID, "layer", layer, "state", state, "reason", reason)
	}
	st, err := s.readState(ctx, machineID, layer)
	if err != nil {
		end(needs.LayerCheckFailed, err.Error())
		return
	}
	// never lower: a higher version the pool has stays (runners R5.44)
	version, _, err := runners.NeverLower(st.highestDone(), runners.PlaywrightPin)
	if err != nil {
		end(needs.LayerCheckFailed, err.Error())
		return
	}
	s.set(run, func(r *filesRun) { r.version = version })
	if !slices.Contains(st.done, version) {
		pk := s.Packages
		if pk == nil {
			pk = BrowserPackages
		}
		res, err := s.Steps.RunStep(ctx, machineID, Step{Action: "add", Layer: layer, Version: version, Packages: pk, Timeout: addTimeout})
		if err != nil || !res.OK {
			end(needs.LayerCheckFailed, "the files could not be added: "+failText(res, err))
			return
		}
	}
	// every runner of the container, whatever its pool group, except the ones
	// stopped on purpose: they read the env file when they start
	names := make([]string, 0, len(st.runners))
	for _, r := range st.runners {
		if !r.stopped {
			names = append(names, r.name)
		}
	}
	sort.Strings(names)
	s.set(run, func(r *filesRun) { r.total = len(names) })
	// first give every runner the layer's env and its marker, so one busy or
	// dead runner never keeps the others from being marked; then wait
	pending, err := s.markRunners(ctx, machineID, layer, version, names)
	if err != nil {
		end(needs.LayerCheckFailed, err.Error())
		return
	}
	if err := s.waitRestarts(ctx, machineID, layer, run, names, pending); err != nil {
		end(needs.LayerCheckFailed, err.Error())
		return
	}
	s.set(run, func(r *filesRun) {
		r.restarted, r.state, r.reason = len(names), needs.LayerChecking, "checking that the browsers can start"
	})
	res, err := s.Steps.RunStep(ctx, machineID, Step{Action: "check", Layer: layer, Version: version, Timeout: shortTimeout})
	if err != nil || (!res.OK && res.ExitCode != 1) {
		end(needs.LayerCheckFailed, "the launch check did not run: "+failText(res, err))
		return
	}
	state, reason := checkOutcome(parseChecks(res.Output))
	end(state, reason)
}

// markRunners gives each runner the layer's environment and a restart marker
// and answers the runners whose marker was written (the others had the layer).
func (s *Service) markRunners(ctx context.Context, machineID, layer, version string, names []string) (map[string]bool, error) {
	pending := map[string]bool{}
	for _, n := range names {
		res, err := s.Steps.RunStep(ctx, machineID, Step{Action: "runner", Layer: layer, Version: version, Runner: n, Timeout: shortTimeout})
		if err != nil || !res.OK {
			return nil, fmt.Errorf("runner %s could not get the layer: %s", n, failText(res, err))
		}
		if strings.TrimSpace(res.Output) != "already" {
			pending[n] = true
		}
	}
	return pending, nil
}

// waitRestarts waits until every marked runner started again with the layer.
// The pool's supervisor ends a runner only while it has no job, so a busy
// runner makes this wait. A runner that is not running needs no wait: its env
// file has the layer and its next start reads it (the supervisor drops the
// marker), as one that was stopped or deleted meanwhile.
func (s *Service) waitRestarts(ctx context.Context, machineID, layer string, run *filesRun, names []string, pending map[string]bool) error {
	for {
		left := len(pending)
		s.set(run, func(r *filesRun) {
			r.restarted = len(names) - left
			r.reason = fmt.Sprintf("%d of %d runners run with the layer; the others start again after their job", len(names)-left, len(names))
		})
		if left == 0 {
			return nil
		}
		if err := s.wait(ctx); err != nil {
			return err
		}
		st, err := s.readState(ctx, machineID, layer)
		if err != nil {
			s.log("pool layer: state not read", "machine", machineID, "err", err)
			continue
		}
		for n := range pending {
			r, ok := st.runner(n)
			if !ok || r.stopped || !r.up || !r.restart {
				delete(pending, n)
			}
		}
	}
}

func failText(res StepResult, err error) string {
	if err != nil {
		return err.Error()
	}
	lines := strings.Split(strings.TrimSpace(res.Output), "\n")
	if t := strings.TrimSpace(lines[len(lines)-1]); t != "" {
		return t
	}
	if res.Message != "" {
		return res.Message
	}
	return "exit code " + strconv.Itoa(res.ExitCode)
}

// poolState is what layer-state.sh says.
type poolState struct {
	done, adding []string
	checks       map[string][]checkLine // version -> lines
	runners      []poolRunner
}

type poolRunner struct {
	name                       string
	up, busy, restart, stopped bool
	versions                   []string
}

type checkLine struct{ runner, result, text string }

func (p poolState) highestDone() string {
	best := ""
	for _, v := range p.done {
		if best == "" {
			best = v
			continue
		}
		if w, held, err := runners.NeverLower(best, v); err == nil && !held {
			best = w
		}
	}
	return best
}

func (p poolState) runner(name string) (poolRunner, bool) {
	for _, r := range p.runners {
		if r.name == name {
			return r, true
		}
	}
	return poolRunner{}, false
}

func (s *Service) readState(ctx context.Context, machineID, layer string) (poolState, error) {
	res, err := s.Steps.RunStep(ctx, machineID, Step{Action: "state", Layer: layer, Timeout: shortTimeout})
	if err != nil || !res.OK {
		return poolState{}, fmt.Errorf("the pool's state could not be read: %s", failText(res, err))
	}
	return parseState(res.Output), nil
}

// parseState reads layer-state.sh's lines; a line it does not know is skipped.
func parseState(out string) poolState {
	p := poolState{checks: map[string][]checkLine{}}
	for _, l := range strings.Split(out, "\n") {
		f := strings.Split(strings.TrimSpace(l), "|")
		switch {
		case len(f) == 3 && f[0] == "version":
			if f[2] == "done" {
				p.done = append(p.done, f[1])
			} else {
				p.adding = append(p.adding, f[1])
			}
		case len(f) >= 5 && f[0] == "check":
			p.checks[f[1]] = append(p.checks[f[1]], checkLine{runner: f[2], result: f[3], text: strings.Join(f[4:], "|")})
		case (len(f) == 6 || len(f) == 7) && f[0] == "runner":
			p.runners = append(p.runners, poolRunner{name: f[1], up: f[2] == "1", busy: f[3] == "1", restart: f[4] == "1",
				versions: strings.Fields(f[5]), stopped: len(f) == 7 && f[6] == "1"})
		}
	}
	return p
}

// parseChecks reads check-layer.sh's lines: NAME|ok|, NAME|fail|LIBS, NAME|skip|WHY.
func parseChecks(out string) []checkLine {
	var cs []checkLine
	for _, l := range strings.Split(out, "\n") {
		f := strings.SplitN(strings.TrimSpace(l), "|", 3)
		if len(f) == 3 {
			cs = append(cs, checkLine{runner: f[0], result: f[1], text: f[2]})
		}
	}
	return cs
}

// checkOutcome is the state a launch check leaves: a failure fails the layer;
// a pool where no runner downloaded a browser yet is on, and says that the
// check could not run (the libraries are in place; the next add checks again).
func checkOutcome(cs []checkLine) (state, reason string) {
	ok := 0
	for _, c := range cs {
		switch c.result {
		case "fail":
			return needs.LayerCheckFailed, "runner " + c.runner + " cannot start Chromium: missing " + c.text
		case "ok":
			ok++
		}
	}
	if ok == 0 {
		return needs.LayerOn, "no runner has downloaded a browser yet, so the launch check could not run"
	}
	return needs.LayerOn, ""
}

// rank orders the states of several machines: the one that needs the owner
// most wins.
var rank = map[string]int{needs.LayerCheckFailed: 5, needs.LayerAdding: 4, needs.LayerChecking: 3, needs.LayerWaitsIdle: 2, needs.LayerOff: 1, needs.LayerOn: 0}

// Status implements Adder.
func (s *Service) Status(ctx context.Context, layer string, machineIDs []string) (Status, error) {
	r := RouteOf(layer)
	out := Status{Layer: r.Layer, Route: r.Route, State: needs.LayerOff}
	if len(machineIDs) == 0 {
		return out, nil
	}
	first := true
	for _, m := range machineIDs {
		var one Status
		var err error
		if r.Route == needs.RouteImage {
			one, err = s.imageStatus(ctx, r, m)
		} else {
			one, err = s.filesStatus(ctx, r, m)
		}
		if err != nil {
			return Status{}, err
		}
		if one.Build != nil && (out.Build == nil || one.Build.Step > out.Build.Step) {
			out.Build = one.Build
		}
		out.RunnersRestarted += one.RunnersRestarted
		out.RunnersTotal += one.RunnersTotal
		if out.PlaywrightVersion == "" {
			out.PlaywrightVersion = one.PlaywrightVersion
		}
		if first || rank[one.State] > rank[out.State] || (one.State == out.State && out.Reason == "") {
			out.State, out.Reason = one.State, one.Reason
		}
		first = false
	}
	return out, nil
}

// missing names the runners of the container that are not stopped on purpose
// and lack the line of version v (a layer is per machine, so every group's
// runner counts, IMG10).
func (p poolState) missing(v string) []string {
	var out []string
	for _, r := range p.runners {
		if !r.stopped && !slices.Contains(r.versions, v) {
			out = append(out, r.name)
		}
	}
	sort.Strings(out)
	return out
}

// Repair gives every runner of the machine's pool container the layer lines it
// lacks, with no click (IMG10, runners R5.32): a runner added or registered
// again after the layer came, or one a start of crsp finds without it. Each
// runner is restarted by the pool's supervisor while it has no job. It answers
// the runners it repaired. A machine with no finished layer, or one an add is
// running on, is left alone.
func (s *Service) Repair(ctx context.Context, machineID, layer string) ([]string, error) {
	s.mu.Lock()
	_, busy := s.runs[machineID]
	s.mu.Unlock()
	if busy {
		return nil, nil
	}
	st, err := s.readState(ctx, machineID, layer)
	if err != nil {
		return nil, err
	}
	v := st.highestDone()
	if v == "" {
		return nil, nil
	}
	names := st.missing(v)
	if len(names) == 0 {
		return nil, nil
	}
	if _, err := s.markRunners(ctx, machineID, layer, v, names); err != nil {
		return nil, err
	}
	s.log("pool layer repaired", "machine", machineID, "layer", layer, "version", v, "runners", names)
	return names, nil
}

// RepairAll repairs the browsers layer on each machine; the first error is
// returned after every machine was tried.
func (s *Service) RepairAll(ctx context.Context, machineIDs []string) error {
	var first error
	for _, m := range machineIDs {
		if _, err := s.Repair(ctx, m, runners.LayerBrowsers); err != nil && first == nil {
			first = err
		}
	}
	return first
}

func (s *Service) filesStatus(ctx context.Context, r Route, machineID string) (Status, error) {
	s.mu.Lock()
	run := s.runs[machineID]
	var inFlight Status
	if run != nil {
		inFlight = Status{State: run.state, Reason: run.reason, PlaywrightVersion: run.version,
			RunnersRestarted: run.restarted, RunnersTotal: run.total}
	}
	s.mu.Unlock()
	if run != nil {
		return inFlight, nil
	}
	st, err := s.readState(ctx, machineID, r.Layer)
	if err != nil {
		return Status{}, err
	}
	v := st.highestDone()
	if v == "" {
		if len(st.adding) > 0 {
			return Status{State: needs.LayerOff, Reason: "an add did not finish; add the layer again"}, nil
		}
		return Status{State: needs.LayerOff}, nil
	}
	// a runner without the layer is repaired now, with no click (IMG10)
	if len(st.missing(v)) > 0 {
		if _, err := s.Repair(ctx, machineID, r.Layer); err != nil {
			s.log("pool layer: repair failed", "machine", machineID, "err", err)
		}
	}
	out := Status{PlaywrightVersion: v}
	for _, pr := range st.runners {
		if pr.stopped {
			continue // stopped on purpose: it reads the env file when it starts
		}
		out.RunnersTotal++
		// a runner that is not running has the line and starts with it
		if slices.Contains(pr.versions, v) && (!pr.restart || !pr.up) {
			out.RunnersRestarted++
		}
	}
	cs := st.checks[v]
	if len(cs) == 0 {
		out.State, out.Reason = needs.LayerChecking, "the launch check has not run yet"
	} else {
		out.State, out.Reason = checkOutcome(cs)
	}
	// ready only when every runner of the pool has it (IMG10): a runner that
	// lacks it or waits for its restart can take the repository's jobs and
	// fail them, so the layer is still being added
	if out.State == needs.LayerOn && out.RunnersRestarted < out.RunnersTotal {
		out.State = needs.LayerAdding
		out.Reason = fmt.Sprintf("%d of %d runners run with the layer; the others start again after their job", out.RunnersRestarted, out.RunnersTotal)
	}
	return out, nil
}

// addImage is the image route: the layer is turned on for each machine's
// image and the rebuild with drain starts. No runner is restarted here.
func (s *Service) addImage(ctx context.Context, actor audit.Actor, r Route, machineIDs []string) (Status, error) {
	if s.Images == nil {
		return Status{}, errors.New("the image layer choice is not available")
	}
	id := ImageLayerID(r.Layer)
	for _, m := range machineIDs {
		have, err := s.Images.GetImageLayers(ctx, m, imageOS)
		if err != nil {
			return Status{}, err
		}
		if !slices.Contains(have, id) {
			if _, err := s.Images.SetImageLayers(ctx, actor, m, imageOS, append(slices.Clone(have), id)); err != nil {
				return Status{}, err
			}
		}
		if s.Rebuild != nil {
			if err := s.Rebuild.StartRebuild(ctx, actor, m); err != nil {
				return Status{}, err
			}
		}
	}
	return s.Status(ctx, r.Layer, machineIDs)
}

func (s *Service) imageStatus(ctx context.Context, r Route, machineID string) (Status, error) {
	if s.Images == nil {
		return Status{State: needs.LayerOff}, nil
	}
	id := ImageLayerID(r.Layer)
	have, err := s.Images.GetImageLayers(ctx, machineID, imageOS)
	if err != nil {
		return Status{}, err
	}
	if !slices.Contains(have, id) {
		return Status{State: needs.LayerOff}, nil
	}
	if s.Rebuild == nil {
		return Status{State: needs.LayerAdding, Reason: "turned on for the image; it is built in at the next image build"}, nil
	}
	built, err := s.Rebuild.Built(ctx, machineID, id)
	if err != nil {
		return Status{}, err
	}
	if built {
		return Status{State: needs.LayerOn}, nil
	}
	st := Status{State: needs.LayerAdding, Reason: "the image is rebuilt with the layer; the pool moves to it once no job runs"}
	if s.Builds != nil {
		if b, err := s.Builds(ctx, machineID); err == nil && b != nil {
			switch {
			case b.Failed:
				// A build that failed is a real problem with its reason and Retry.
				return Status{State: needs.LayerCheckFailed, Reason: b.Why}, nil
			case b.Running:
				lb := b.LayerBuild
				st.Build = &lb
			}
		}
	}
	return st, nil
}

// Idle implements Adder: no runner of the machines' pools has a job.
func (s *Service) Idle(ctx context.Context, machineIDs []string) (bool, error) {
	for _, m := range machineIDs {
		st, err := s.readState(ctx, m, runners.LayerBrowsers)
		if err != nil {
			return false, err
		}
		for _, r := range st.runners {
			if r.busy {
				return false, nil
			}
		}
	}
	return true, nil
}
