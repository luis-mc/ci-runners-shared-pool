// Console port contract (LOOK438, port T7): the Review of Turn on: placement, ready, KVM, interim machine, spare (D781, D807, D808).
// LOOK433 (port T7) builds it: the placement reads the machines through the contract (Machine join_state, kvm), never
// a join's internals, and routing.Place decides where each group of jobs runs. Nil Options.TurnOn answers 501.

package api

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"sort"
	"strings"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api/gen"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/repos"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/routing"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runners"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/scheduler"
)

// turnOnMachines reads the pool's machines as the machines API answers them, with join_state and kvm.
func (s *server) turnOnMachines(ctx context.Context) ([]gen.Machine, error) {
	if s.machinesOff() {
		return nil, nil
	}
	vs, err := s.opts.Machines.List(ctx)
	if err != nil {
		return nil, err
	}
	now := time.Now()
	desktops := map[string]bool{}
	if s.opts.TurnOn != nil {
		if desktops, err = s.opts.TurnOn.Desktops(ctx); err != nil {
			return nil, err
		}
	}
	out := make([]gen.Machine, 0, len(vs))
	for _, v := range vs {
		m := machineToAPI(v, now)
		if desktops[m.Id] {
			on := true
			m.Desktop = &on
		}
		out = append(out, m)
	}
	return out, nil
}

// machineReady is the machine's join_state ready; a machine that joined before join_state existed reads ready.
func machineReady(m gen.Machine) bool {
	return m.JoinState == nil || *m.JoinState == gen.MachineJoinStateReady
}

// keptRunnersByMachine counts each machine's runners of its own system (not Linux containers on a Windows machine).
func (s *server) keptRunnersByMachine(ctx context.Context, ms []gen.Machine) map[string]int {
	out := map[string]int{}
	if s.opts.Runners == nil {
		return out
	}
	vs, err := s.opts.Runners.ListView(ctx, runners.Filter{})
	if err != nil {
		return out
	}
	osOf := map[string]string{}
	for _, m := range ms {
		osOf[m.Id] = string(m.Os)
	}
	for _, v := range vs {
		if v.OS != "linux" && v.OS == osOf[v.MachineID] {
			out[v.MachineID]++
		}
	}
	return out
}

// placeMachines turns the machines API answer into the placement's view of the pool.
func placeMachines(ms []gen.Machine, kept map[string]int, containers map[string]bool) []routing.PlaceMachine {
	out := make([]routing.PlaceMachine, 0, len(ms))
	for _, m := range ms {
		var cpus, gb float64
		if m.Facts != nil {
			if m.Facts.Cores != nil {
				cpus = float64(*m.Facts.Cores)
			}
			if m.Facts.MemoryBytes != nil {
				gb = float64(*m.Facts.MemoryBytes) / (1 << 30)
			}
		}
		budget := routing.Size{CPUs: cpus * float64(m.Settings.BudgetCpuPct) / 100, GB: gb * float64(m.Settings.BudgetMemoryPct) / 100}
		if m.Settings.PoolCpus != nil {
			budget.CPUs = float64(*m.Settings.PoolCpus)
		}
		if m.Settings.PoolMemoryGib != nil {
			budget.GB = *m.Settings.PoolMemoryGib
		}
		on, set := containers[m.Id]
		linux := m.Os == gen.OSLinux || (m.Os == gen.OSWindows && m.ContainerOs != nil && *m.ContainerOs == gen.OSLinux)
		out = append(out, routing.PlaceMachine{
			ID: m.Id, Name: m.Name, OS: string(m.Os), Ready: machineReady(m),
			Desktop:         m.IsController || (m.Desktop != nil && *m.Desktop), // This PC or a PC the owner marked (D781, LOOK443)
			KVM:             m.Kvm != nil && *m.Kvm,
			LinuxContainers: linux && (!set || on),
			Whole:           routing.Size{CPUs: cpus, GB: gb}, Budget: budget,
			Slots: m.Settings.JobSlots, KeptRunners: kept[m.Id],
		})
	}
	return out
}

// placeNeeds turns a repository's job needs into the placement's job groups. Database and layer needs are about a
// service or a layer, not a runner, and are left out.
func placeNeeds(rep repos.NeedsReport) []routing.PlaceNeed {
	var out []routing.PlaceNeed
	for _, r := range rep.Results {
		n := r.Need
		if n.Database != "" || n.Layer != "" || len(n.Jobs) == 0 {
			continue
		}
		p := routing.PlaceNeed{OS: n.OS, Size: n.Size, KVM: routing.HasKVMLabel(n.Labels), Jobs: len(n.Jobs), Unresolved: n.Unresolved}
		if n.Hosted && len(n.Labels) > 0 {
			p.Hosted = n.Labels[0]
		}
		if p.OS == "" && p.Hosted == "" && p.Unresolved == "" {
			p.Unresolved = strings.Join(n.Labels, ", ")
		}
		out = append(out, p)
	}
	return out
}

// placeRepository computes the placement of one repository from its needs and the machines in the pool now.
func (s *server) placeRepository(ctx context.Context, r repos.Repository) (routing.Placement, error) {
	a := s.ghArea()
	rep, err := a.Repos.NeedsAsOn(ctx, r.ID, true)
	if err != nil {
		return routing.Placement{}, err
	}
	ms, err := s.turnOnMachines(ctx)
	if err != nil {
		return routing.Placement{}, err
	}
	containers, err := s.opts.TurnOn.LinuxContainers(ctx)
	if err != nil {
		return routing.Placement{}, err
	}
	pool := placeMachines(ms, s.keptRunnersByMachine(ctx, ms), containers)
	return routing.Place(placeNeeds(rep), pool, r.Visibility == "public"), nil
}

func ref(m *routing.MachineRef) *gen.MachineRef {
	if m == nil {
		return nil
	}
	return &gen.MachineRef{Id: m.ID, Name: m.Name}
}

func some[T comparable](v T) *T {
	var zero T
	if v == zero {
		return nil
	}
	return &v
}

// reviewItem is one Review line as the contract names it.
func reviewItem(it routing.ReviewItem) gen.PoolReviewItem {
	out := gen.PoolReviewItem{Id: it.ID, Kind: gen.PoolReviewItemKind(it.Kind), Jobs: it.Jobs,
		Machine: ref(it.Machine), InterimMachine: ref(it.Interim), Kvm: some(it.KVM), NeedsKvm: some(it.NeedsKVM),
		Size: some(it.Size), Label: some(it.Label), What: some(it.What)}
	if it.OS != "" {
		os := gen.OS(it.OS)
		out.Os = &os
	}
	if it.NotReady {
		f := false
		out.Ready = &f
	}
	if it.Kind == routing.KindKeptReady {
		n := it.New
		out.New = &n
	}
	if it.Kind == routing.KindLinux {
		up := it.UpTo
		out.UpTo = &up
		sizes := make([]struct {
			Jobs int    `json:"jobs"`
			Size string `json:"size"`
		}, 0, len(it.Sizes))
		for _, z := range it.Sizes {
			sizes = append(sizes, struct {
				Jobs int    `json:"jobs"`
				Size string `json:"size"`
			}{Jobs: z.Jobs, Size: z.Size})
		}
		out.Sizes = &sizes
	}
	if it.Largest != nil {
		out.Largest = &struct {
			Cpus    float32 `json:"cpus"`
			Gb      float32 `json:"gb"`
			Machine string  `json:"machine"`
		}{Cpus: float32(it.Largest.CPUs), Gb: float32(it.Largest.GB), Machine: it.Largest.Machine}
	}
	return out
}

// poolReview is the Review of one repository the caller may see.
func (s *server) poolReview(ctx context.Context, id int64) (gen.PoolReview, error) {
	v, err := s.ghArea().Repos.Get(ctx, s.principal(ctx), id)
	if err != nil {
		return gen.PoolReview{}, err
	}
	p, err := s.placeRepository(ctx, v.Repository)
	if err != nil {
		return gen.PoolReview{}, err
	}
	c, err := s.opts.TurnOn.Choices(ctx, id)
	if err != nil {
		return gen.PoolReview{}, err
	}
	out := gen.PoolReview{RepositoryId: id, FullName: v.FullName, Visibility: v.Visibility,
		Items:   make([]gen.PoolReviewItem, 0, len(p.Items)),
		Choices: gen.PoolReviewChoices{Ticked: &c.Ticked, Machine: &c.Machine, Hosted: &c.Hosted}}
	kvm := false
	for _, it := range p.Items {
		out.Items = append(out.Items, reviewItem(it))
		kvm = kvm || it.KVM || it.NeedsKVM
	}
	spare := make([]gen.MachineRef, 0, len(p.Spare))
	for _, m := range p.Spare {
		spare = append(spare, gen.MachineRef{Id: m.ID, Name: m.Name})
	}
	out.Spare = &gen.PoolReviewSpare{Machines: spare}
	facts := []string{}
	if kvm {
		facts = append(facts, "KVM")
	}
	out.Facts = &facts
	return out, nil
}

// GetRepositoryPoolReview implements GET /api/v1/repositories/{repositoryId}/pool-review (D90, D781, D807, D808).
func (s *server) GetRepositoryPoolReview(ctx context.Context, r gen.GetRepositoryPoolReviewRequestObject) (gen.GetRepositoryPoolReviewResponseObject, error) {
	if s.opts.TurnOn == nil || s.ghArea() == nil || s.ghArea().Repos == nil {
		return gen.GetRepositoryPoolReviewdefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
	}
	out, err := s.poolReview(ctx, r.RepositoryId)
	if err != nil {
		code, body := turnOnFail(err)
		return gen.GetRepositoryPoolReviewdefaultJSONResponse{StatusCode: code, Body: body}, nil
	}
	return gen.GetRepositoryPoolReview200JSONResponse(out), nil
}

// PutRepositoryPoolReviewChoices implements PUT /api/v1/repositories/{repositoryId}/pool-review/choices (D90): the
// choices are merged into those kept so far, and the answer is the Review now.
func (s *server) PutRepositoryPoolReviewChoices(ctx context.Context, r gen.PutRepositoryPoolReviewChoicesRequestObject) (gen.PutRepositoryPoolReviewChoicesResponseObject, error) {
	if s.opts.TurnOn == nil || s.ghArea() == nil || s.ghArea().Repos == nil {
		return gen.PutRepositoryPoolReviewChoicesdefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
	}
	fail := func(err error) (gen.PutRepositoryPoolReviewChoicesResponseObject, error) {
		code, body := turnOnFail(err)
		return gen.PutRepositoryPoolReviewChoicesdefaultJSONResponse{StatusCode: code, Body: body}, nil
	}
	if _, err := s.ghArea().Repos.Get(ctx, s.principal(ctx), r.RepositoryId); err != nil {
		return fail(err)
	}
	var in runners.ReviewChoices
	if b := r.Body; b != nil {
		if b.Ticked != nil {
			in.Ticked = *b.Ticked
		}
		if b.Machine != nil {
			in.Machine = *b.Machine
		}
		if b.Hosted != nil {
			in.Hosted = *b.Hosted
		}
	}
	if _, err := s.opts.TurnOn.MergeChoices(ctx, r.RepositoryId, in, s.principal(ctx).Login); err != nil {
		return fail(err)
	}
	out, err := s.poolReview(ctx, r.RepositoryId)
	if err != nil {
		return fail(err)
	}
	return gen.PutRepositoryPoolReviewChoices200JSONResponse(out), nil
}

// turnOnPlacer gives the repositories service the runners Turn on sets up (repos.TurnOnPlacer, LOOK433).
type turnOnPlacer struct{ s *server }

// NewRunners is the machines of the repository's kept_ready lines that have no runner yet.
func (t turnOnPlacer) NewRunners(ctx context.Context, r repos.Repository) ([]repos.TurnOnRunner, error) {
	p, err := t.s.placeRepository(ctx, r)
	if err != nil {
		return nil, err
	}
	var out []repos.TurnOnRunner
	for _, it := range p.Items {
		if it.Kind == routing.KindKeptReady && it.New && it.Machine != nil {
			out = append(out, repos.TurnOnRunner{MachineID: it.Machine.ID, MachineName: it.Machine.Name, OS: it.OS})
		}
	}
	return out, nil
}

// PlanRunners records the machine and makes its runners now when it is Ready already.
// It also keeps the interim machine of the repository's line (D808), so the jobs that run there move to this machine
// when it is Ready (movePlannedJobs).
func (t turnOnPlacer) PlanRunners(ctx context.Context, r repos.Repository, machineID, by string) error {
	if err := t.s.opts.TurnOn.Plan(ctx, machineID, by); err != nil {
		return err
	}
	if p, err := t.s.placeRepository(ctx, r); err != nil {
		t.s.opts.Logger.Warn("turn on: interim machine not kept", "machine", machineID, "err", err)
	} else {
		for _, it := range p.Items {
			if it.Kind == routing.KindKeptReady && it.Machine != nil && it.Machine.ID == machineID && it.Interim != nil {
				if err := t.s.opts.TurnOn.SetInterim(ctx, machineID, it.Interim.ID, r.FullName, by); err != nil {
					return err
				}
			}
		}
	}
	if _, err := t.s.syncPlannedRunners(ctx); err != nil {
		// The machine stays planned: the loop makes its runners on its next pass.
		t.s.opts.Logger.Warn("turn on: runners not made yet", "machine", machineID, "err", err)
	}
	return nil
}

// wireTurnOn gives the repositories service the placement of Turn on (LOOK433).
func (s *server) wireTurnOn() {
	if s.opts.TurnOn != nil && s.ghArea() != nil && s.ghArea().Repos != nil {
		s.ghArea().Repos.SetTurnOn(turnOnPlacer{s: s})
	}
}

// syncPlannedRunners makes the runners of each planned machine that is Ready and has none yet (R3-4, D807).
func (s *server) syncPlannedRunners(ctx context.Context) ([]string, error) {
	if s.opts.TurnOn == nil || s.opts.Runners == nil {
		return nil, nil
	}
	ms, err := s.turnOnMachines(ctx)
	if err != nil {
		return nil, err
	}
	kept := s.keptRunnersByMachine(ctx, ms)
	pm := make([]runners.PlannedMachine, 0, len(ms))
	for _, m := range ms {
		pm = append(pm, runners.PlannedMachine{ID: m.Id, OS: string(m.Os), Ready: machineReady(m), HasRunner: kept[m.Id] > 0})
	}
	return s.opts.TurnOn.SyncPlanned(ctx, pm, func(ctx context.Context, id string, r runners.PlannedRunner) error {
		plan, err := s.opts.Runners.PlanAdd(ctx, runners.AddRequest{OS: r.OS, Kind: r.Kind, MachineID: id, Count: r.Count}, "crsp")
		if err != nil {
			return err
		}
		ids := make([]string, 0, len(plan.Steps))
		for _, st := range plan.Steps {
			ids = append(ids, st.ID)
		}
		_, err = s.opts.Runners.StartApply(ctx, plan.ID, ids, "crsp")
		return err
	})
}

// JobMover is the part of the scheduler that moves jobs from an interim machine to their planned one (D808). The
// slot queue of the controller is one.
type JobMover interface {
	Status(ctx context.Context, machineID string) (scheduler.Status, error)
	MoveToPlanned(ctx context.Context, from, to string, jobs []scheduler.JobRef) ([]scheduler.Move, error)
}

// movePlannedJobs moves the jobs of the repositories of Turn on from their interim machine to the planned machine
// once it is Ready (D808): the jobs the interim machine holds slots for are placed on the planned machine; one it
// has no free slot for is put back on the interim machine, and the next pass tries again. The interim machine is
// forgotten when nothing is left to move. It returns the number of jobs moved.
func (s *server) movePlannedJobs(ctx context.Context) (int, error) {
	mv, ok := s.opts.Slots.(JobMover)
	if !ok || s.opts.TurnOn == nil {
		return 0, nil
	}
	interims, err := s.opts.TurnOn.Interims(ctx)
	if err != nil || len(interims) == 0 {
		return 0, err
	}
	ms, err := s.turnOnMachines(ctx)
	if err != nil {
		return 0, err
	}
	ready := map[string]bool{}
	for _, m := range ms {
		ready[m.Id] = machineReady(m)
	}
	planned := make([]string, 0, len(interims))
	for id := range interims {
		planned = append(planned, id)
	}
	sort.Strings(planned)
	moved := 0
	var first error
	for _, to := range planned {
		if !ready[to] {
			continue
		}
		in := interims[to]
		st, err := mv.Status(ctx, in.Machine)
		if err != nil {
			first = errors.Join(first, err)
			continue
		}
		mine := map[string]bool{}
		for _, r := range in.Repositories {
			mine[r] = true
		}
		seen := map[scheduler.JobRef]bool{}
		var jobs []scheduler.JobRef
		for _, h := range st.Slots {
			if h.Kind == scheduler.SlotCI && mine[h.Job.Repository] && !seen[h.Job] {
				seen[h.Job] = true
				jobs = append(jobs, h.Job)
			}
		}
		done, err := mv.MoveToPlanned(ctx, in.Machine, to, jobs)
		moved += len(done)
		if err != nil {
			// The planned machine is full or still joining: the jobs stay on the interim machine; try again next pass.
			first = errors.Join(first, fmt.Errorf("turn on: jobs of machine %s to %s: %w", in.Machine, to, err))
			continue
		}
		if err := s.opts.TurnOn.ClearInterim(ctx, to, "crsp"); err != nil {
			first = errors.Join(first, err)
		}
	}
	return moved, first
}

// RunPlannedRunners makes the planned runners of Turn on the moment their machine is Ready, until ctx ends. The
// controller runs it beside the API; it reads the machines as the API answers them.
func RunPlannedRunners(ctx context.Context, opts Options) {
	if opts.Logger == nil {
		opts.Logger = slog.Default()
	}
	s := &server{opts: opts}
	t := time.NewTicker(runners.PlannedSyncEvery)
	defer t.Stop()
	for {
		if made, err := s.syncPlannedRunners(ctx); err != nil {
			opts.Logger.Warn("turn on: planned runners", "err", err)
		} else if len(made) > 0 {
			opts.Logger.Info("turn on: runners made on Ready machines", "machines", made)
		}
		if n, err := s.movePlannedJobs(ctx); err != nil {
			opts.Logger.Warn("turn on: jobs to the planned machine", "err", err)
		} else if n > 0 {
			opts.Logger.Info("turn on: jobs moved to Ready planned machines", "jobs", n)
		}
		select {
		case <-ctx.Done():
			return
		case <-t.C:
		}
	}
}
