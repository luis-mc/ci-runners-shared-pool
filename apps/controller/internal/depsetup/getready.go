package depsetup

import (
	"context"
	"fmt"
	"strings"
	"sync"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/machines"
)

// Get ready of a joined machine (LOOK431, port T5; D706, D769, D801): what the
// machine needs to run jobs (Docker; on Windows WSL 2 and Docker), installed by
// the dependency setup jobs of this package. A setup is one record over those
// jobs with the phases of the console's Add a machine. The join of a machine
// starts its Get ready by itself (machines.JoinSetups), so it goes on with no
// page open; Restart now restarts the machine (D706) and the job goes on after
// it by itself (OnAgentConnected).

// SetupCreate is a Get ready request (API MachineSetupCreate).
type SetupCreate struct {
	MachineID, Name, OS string
	// Containers is true for Linux jobs in fresh containers (default true).
	Containers *bool
	// InstallDocker is false when the person does not want Docker (default true).
	InstallDocker *bool
	// Proxmox is "container" or "vm" for a Proxmox guest (D801).
	Proxmox string
}

// MachineSetup is a Get ready as the API shows it.
type MachineSetup struct {
	ID, MachineID, MachineName, Phase string
	Items                             []SetupItem
	ElapsedS                          int
	Output                            []string
	BytesDone, BytesTotal             int64
}

// SetupItem is one thing Get ready installs or checks.
type SetupItem struct {
	ID, Name, State, From, Version string
	Steps                          []SetupStep
	Failure                        *SetupFailure
}

// SetupStep is one step of an item.
type SetupStep struct {
	Name, State, Detail string
	Seconds             int
}

// SetupFailure names the failed step and what to do.
type SetupFailure struct {
	Step, Reason string
	Setting      bool
}

// Item states (API MachineSetupItem.state).
const (
	ItemReady        = "ready"
	ItemMissing      = "missing"
	ItemInstalling   = "installing"
	ItemNeedsRestart = "needs_restart"
	ItemFailed       = "failed"
)

// Setup actions (API MachineSetupAction).
const (
	ActInstall    = "install"
	ActRestartNow = "restart_now"
	ActLater      = "later"
	ActSkip       = "skip"
	ActRetry      = "retry"
)

// The Proxmox settings a guest needs (D801), as the prototype words them.
const (
	proxmoxVMStep     = "Look at the processor"
	proxmoxVMReason   = "Set the VM's processor type to host in Proxmox (Hardware > Processors), restart the VM, then press Check again."
	proxmoxVMItemName = "Windows can run virtual machines here"
)

type setupRec struct {
	id, machineID, name, os string
	runnerOS, choiceID      string
	jobID                   string
	items                   []Item
	ready, later, skipped   bool
	proxmox                 string
	problem, problemStep    string
	setting                 bool
	created                 time.Time
}

type getReadyBox struct {
	mu     sync.Mutex
	byID   map[string]*setupRec
	newest map[string]string // machine id -> setup id
}

// joinHooks is what the machines service offers Get ready: tracking a join and
// finding a machine by name.
type joinHooks interface {
	SetJoinSetups(js machines.JoinSetups)
	TrackJoin(machineID, via string)
	List(ctx context.Context) ([]machines.View, error)
}

// wireJoins registers the service with the machines service it reads machines from.
func (s *Service) wireJoins() {
	a, ok := s.o.Machines.(machinesAdapter)
	if !ok {
		return
	}
	if h, ok := a.g.(joinHooks); ok {
		s.joins = h
		h.SetJoinSetups(s)
	}
}

// resolve finds the machine of a request: by id, else by name.
func (s *Service) resolve(ctx context.Context, in SetupCreate) (MachineInfo, error) {
	if in.MachineID != "" {
		return s.o.Machines.Machine(ctx, in.MachineID)
	}
	if s.joins != nil {
		vs, err := s.joins.List(ctx)
		if err != nil {
			return MachineInfo{}, err
		}
		for _, v := range vs {
			if strings.EqualFold(v.Machine.Name, strings.TrimSpace(in.Name)) {
				return s.o.Machines.Machine(ctx, v.Machine.ID)
			}
		}
	}
	return MachineInfo{}, fmt.Errorf("%w: %s has not joined the pool yet", machines.ErrNotFound, in.Name)
}

func runnerFor(machineOS string, containers bool) string {
	switch {
	case machineOS == RunnerMacOS:
		return RunnerMacOS
	case machineOS == RunnerWindows && !containers:
		return RunnerWindows
	}
	return RunnerLinux
}

// CreateSetup makes the Get ready of a machine and reads what it needs. It
// installs nothing: Install (or the join's own start) does.
func (s *Service) CreateSetup(ctx context.Context, in SetupCreate) (MachineSetup, error) {
	if in.Proxmox != "" && in.Proxmox != "container" && in.Proxmox != "vm" {
		return MachineSetup{}, invalid("proxmox must be container or vm")
	}
	m, err := s.resolve(ctx, in)
	if err != nil {
		return MachineSetup{}, err
	}
	containers := in.Containers == nil || *in.Containers
	r := &setupRec{id: "su_" + strings.TrimPrefix(s.o.NewID(), "dep_"), machineID: m.ID, name: m.Name, os: m.OS,
		runnerOS: runnerFor(m.OS, containers), proxmox: in.Proxmox, created: s.now()}
	if in.InstallDocker != nil && !*in.InstallDocker || m.OS == RunnerMacOS {
		r.ready = true
	} else {
		s.look(ctx, r)
	}
	s.gr.mu.Lock()
	if s.gr.byID == nil {
		s.gr.byID, s.gr.newest = map[string]*setupRec{}, map[string]string{}
	}
	s.gr.byID[r.id] = r
	s.gr.newest[r.machineID] = r.id
	s.gr.mu.Unlock()
	if s.joins != nil {
		s.joins.TrackJoin(r.machineID, "setup")
	}
	return s.setupNow(ctx, r), nil
}

// look asks the machine what it needs and keeps the offer's recommended choice.
func (s *Service) look(ctx context.Context, r *setupRec) {
	r.problem, r.problemStep, r.setting, r.items, r.choiceID = "", "", false, nil, ""
	chk, err := s.Check(ctx, r.machineID, r.runnerOS, "ephemeral")
	if err != nil {
		r.problem, r.problemStep = strings.TrimPrefix(err.Error(), machines.ErrConflict.Error()+": "), "Look at the machine"
		return
	}
	if r.proxmox == "vm" && chk.VirtualizationOff {
		r.problem, r.problemStep, r.setting = proxmoxVMReason, proxmoxVMStep, true
		return
	}
	if chk.Ready {
		r.ready = true
		return
	}
	for _, it := range chk.Items {
		if it.State != StateOK {
			r.items = append(r.items, it)
		}
	}
	for _, c := range chk.Choices {
		if chk.ChoiceBlock(c.ID) == "" && (r.choiceID == "" || c.Recommended) {
			r.choiceID = c.ID
		}
	}
	if b := chk.BlockedReason; b != "" {
		r.problem, r.problemStep = b, "Look at the machine"
	}
}

func (s *Service) setupByID(id string) (*setupRec, bool) {
	s.gr.mu.Lock()
	defer s.gr.mu.Unlock()
	r, ok := s.gr.byID[id]
	return r, ok
}

// GetSetup reads one Get ready.
func (s *Service) GetSetup(ctx context.Context, id string) (MachineSetup, error) {
	r, ok := s.setupByID(id)
	if !ok {
		return MachineSetup{}, machines.ErrNotFound
	}
	return s.setupNow(ctx, r), nil
}

// ActOnSetup runs an action of a Get ready: install, restart_now, later, skip or retry.
func (s *Service) ActOnSetup(ctx context.Context, actor, id, action string) (MachineSetup, error) {
	r, ok := s.setupByID(id)
	if !ok {
		return MachineSetup{}, machines.ErrNotFound
	}
	switch action {
	case ActInstall:
		if err := s.install(ctx, actor, r); err != nil {
			return MachineSetup{}, err
		}
	case ActRetry:
		s.gr.mu.Lock()
		r.jobID, r.later, r.skipped = "", false, false
		s.gr.mu.Unlock()
		s.look(ctx, r)
		if r.problem == "" && !r.ready {
			if err := s.install(ctx, actor, r); err != nil {
				return MachineSetup{}, err
			}
		}
	case ActRestartNow:
		if r.jobID == "" {
			return MachineSetup{}, conflict("%s is not waiting for a restart", r.name)
		}
		if _, err := s.RestartHost(ctx, actor, r.machineID, r.jobID, true); err != nil {
			return MachineSetup{}, err
		}
	case ActLater:
		s.gr.mu.Lock()
		r.later = true
		s.gr.mu.Unlock()
	case ActSkip:
		s.gr.mu.Lock()
		r.skipped = true
		s.gr.mu.Unlock()
	default:
		return MachineSetup{}, invalid("the action must be install, restart_now, later, skip or retry")
	}
	return s.setupNow(ctx, r), nil
}

// install starts the dependency job of the recommended choice. The person
// consented when they joined the machine or pressed Install (D706).
func (s *Service) install(ctx context.Context, actor string, r *setupRec) error {
	if r.ready || r.problem != "" {
		return nil
	}
	if r.choiceID == "" {
		return conflict("crsp found no way to install what %s needs", r.name)
	}
	j, err := s.Start(ctx, StartRequest{MachineID: r.machineID, Actor: actor, RunnerOS: r.runnerOS, RunnerKind: "ephemeral", ChoiceID: r.choiceID, Confirmed: true})
	if err != nil {
		return err
	}
	s.gr.mu.Lock()
	r.jobID = j.ID
	s.gr.mu.Unlock()
	return nil
}

// setupNow computes the setup's phase from its record and its job.
func (s *Service) setupNow(ctx context.Context, r *setupRec) MachineSetup {
	s.gr.mu.Lock()
	rec := *r
	rec.items = append([]Item(nil), r.items...)
	s.gr.mu.Unlock()
	out := MachineSetup{ID: rec.id, MachineID: rec.machineID, MachineName: rec.name, ElapsedS: int(s.now().Sub(rec.created) / time.Second)}
	items := func(state string) []SetupItem {
		xs := make([]SetupItem, 0, len(rec.items))
		for _, it := range rec.items {
			xs = append(xs, SetupItem{ID: it.ID, Name: it.Name, State: state, Version: it.Version, From: it.Why})
		}
		return xs
	}
	switch {
	case rec.skipped:
		out.Phase, out.Items = machines.SetupSkipped, items(ItemMissing)
		return out
	case rec.problem != "":
		name := "What " + rec.name + " needs"
		if rec.setting {
			name = proxmoxVMItemName
		}
		out.Phase = machines.SetupFailed
		out.Items = append(items(ItemMissing), SetupItem{ID: "look", Name: name, State: ItemFailed,
			Steps:   []SetupStep{{Name: rec.problemStep, State: "failed"}},
			Failure: &SetupFailure{Step: rec.problemStep, Reason: rec.problem, Setting: rec.setting}})
		return out
	case rec.ready:
		out.Phase, out.Items = machines.SetupReady, items(ItemReady)
		return out
	case rec.jobID == "":
		out.Phase, out.Items = machines.SetupAsking, items(ItemMissing)
		return out
	}
	j, ok, err := s.o.Repo.Get(ctx, rec.machineID, rec.jobID)
	if err != nil || !ok {
		out.Phase, out.Items = machines.SetupInstalling, items(ItemInstalling)
		return out
	}
	for _, ev := range j.Log {
		if ev.Line != "" {
			out.Output = append(out.Output, ev.Line)
		}
	}
	if n := len(out.Output); n > 12 {
		out.Output = out.Output[n-12:]
	}
	if l := j.Last; l != nil && l.Total > 0 {
		out.BytesDone, out.BytesTotal = l.Bytes, l.Total
	}
	switch j.State {
	case JobDone:
		out.Phase, out.Items = machines.SetupReady, items(ItemReady)
	case JobPausedRestart:
		out.Items = items(ItemNeedsRestart)
		switch {
		case j.RestartSent:
			out.Phase = machines.SetupRestarting
		case rec.later:
			out.Phase = machines.SetupLater
		default:
			out.Phase = machines.SetupNeedsRestart
		}
	case JobFailed, JobStopped:
		step := "Install"
		if j.Last != nil && j.Last.Phase != "" {
			step = j.Last.Phase
		}
		reason := j.Error
		if reason == "" {
			reason = "The install stopped before it finished. Try again."
		}
		out.Phase = machines.SetupFailed
		out.Items = items(ItemFailed)
		if len(out.Items) > 0 {
			out.Items[0].Failure = &SetupFailure{Step: step, Reason: reason}
		} else {
			out.Items = []SetupItem{{ID: "install", Name: "Install", State: ItemFailed, Failure: &SetupFailure{Step: step, Reason: reason}}}
		}
	case JobUndoing, JobUndone:
		out.Phase, out.Items = machines.SetupSkipped, items(ItemMissing)
	default:
		out.Phase, out.Items = machines.SetupInstalling, items(ItemInstalling)
	}
	return out
}

// NewestSetup reads the newest Get ready of a machine (machines.JoinSetups).
// It never reads the machine itself: the machines API calls it while it builds
// the machine's view.
func (s *Service) NewestSetup(ctx context.Context, machineID string) (machines.SetupStatus, bool) {
	s.gr.mu.Lock()
	r, ok := s.gr.byID[s.gr.newest[machineID]]
	s.gr.mu.Unlock()
	if !ok {
		return machines.SetupStatus{}, false
	}
	now := s.setupNow(ctx, r)
	st := machines.SetupStatus{ID: now.ID, Phase: now.Phase}
	for _, it := range now.Items {
		if it.Failure != nil {
			st.Setting, st.Problem = it.Failure.Setting, it.Failure.Reason
			break
		}
	}
	return st, true
}

// StartJoinSetup makes and starts the Get ready of a machine that just joined
// (machines.JoinSetups): the join goes on with no page open (D807).
func (s *Service) StartJoinSetup(ctx context.Context, machineID string) (machines.SetupStatus, error) {
	ms, err := s.CreateSetup(ctx, SetupCreate{MachineID: machineID})
	if err != nil {
		return machines.SetupStatus{}, err
	}
	if ms.Phase == machines.SetupAsking {
		if ms, err = s.ActOnSetup(ctx, "controller", ms.ID, ActInstall); err != nil {
			return machines.SetupStatus{}, err
		}
	}
	return machines.SetupStatus{ID: ms.ID, Phase: ms.Phase}, nil
}
