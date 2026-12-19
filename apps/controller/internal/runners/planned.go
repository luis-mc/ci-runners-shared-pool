package runners

// LOOK433 (console port T7; D781, D807, R3-4): the runners Turn on plans on a Windows or macOS machine. Apply records
// the machine; its runners are made the moment the machine is Ready (a machine still joining gets them later, with no
// second Turn on). crsp sizes them itself: a Windows machine keeps one runner on the machine; a Mac runs its jobs in
// fresh Tart VMs, two at a time.

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"sort"
	"sync"
	"time"
)

// PlannedRunner is what Turn on makes on a machine of one system.
type PlannedRunner struct {
	OS    string
	Kind  string // persistent (Windows, native) or ephemeral (macOS, a fresh Tart VM per job)
	Count int
}

// PlannedFor is the runners of a planned machine: Windows one native persistent runner, macOS two fresh Tart VMs.
// Other systems get none (their jobs run in fresh containers, D87).
func PlannedFor(os string) (PlannedRunner, bool) {
	switch os {
	case "windows":
		return PlannedRunner{OS: "windows", Kind: "persistent", Count: 1}, true
	case "macos":
		return PlannedRunner{OS: "macos", Kind: "ephemeral", Count: 2}, true
	}
	return PlannedRunner{}, false
}

// PlannedMachine is a planned machine as the sync sees it, read from the machines API (Machine join_state).
type PlannedMachine struct {
	ID, OS string
	Ready  bool
	// HasRunner says the machine has a runner of its own system already (not a Linux container).
	HasRunner bool
}

// DueRunners is the runners to make now: one entry per planned machine that is Ready and has none yet.
func DueRunners(planned []string, machines []PlannedMachine) map[string]PlannedRunner {
	want := map[string]bool{}
	for _, id := range planned {
		want[id] = true
	}
	out := map[string]PlannedRunner{}
	for _, m := range machines {
		if !want[m.ID] || !m.Ready || m.HasRunner {
			continue
		}
		if r, ok := PlannedFor(m.OS); ok {
			out[m.ID] = r
		}
	}
	return out
}

// KeptRunnerSettings is when persistent runners are recycled (D95, D782).
type KeptRunnerSettings struct {
	RecycleJobs int `json:"recycle_jobs"`
	RecycleDays int `json:"recycle_days"`
}

// DefaultKeptRunnerSettings recycles a persistent runner after 100 jobs or 7 days.
var DefaultKeptRunnerSettings = KeptRunnerSettings{RecycleJobs: 100, RecycleDays: 7}

// SettingsRows is the part of the store Turn on keeps its state in: settings rows of JSON by key. The wiring gives it
// over the store's settings table.
type SettingsRows interface {
	Setting(ctx context.Context, key string) (value string, ok bool, err error)
	SetSetting(ctx context.Context, key, value, by string) error
}

// Settings rows of Turn on.
const (
	keyPlanned         = "turn_on.planned_runners"
	keyKept            = "turn_on.kept_runners"
	keyLinuxContainers = "turn_on.linux_containers"
	keyReviewChoices   = "turn_on.review_choices"
	keyDesktop         = "turn_on.desktop_machines"
	keyInterims        = "turn_on.interim_machines"
)

// ReviewChoices is the Review's ticks and picked machines of one repository (D90).
type ReviewChoices struct {
	Ticked  map[string]bool   `json:"ticked"`
	Machine map[string]string `json:"machine"`
	Hosted  map[string]bool   `json:"hosted"`
}

// TurnOnState keeps what Turn on remembers: the planned machines, the recycle setting, the Linux containers switch
// of each machine and the Review's choices. Rows is nil in a test: it then keeps them in memory.
type TurnOnState struct {
	Rows SettingsRows
	mu   sync.Mutex
	mem  map[string]string
	// started is when a machine's runners were last asked for, so a loop does not ask again while the add runs.
	started map[string]time.Time
}

// plannedRetry is how long a started make is left to show its runner before it is asked for again.
const plannedRetry = 10 * time.Minute

func (s *TurnOnState) read(ctx context.Context, key string, v any) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	raw, ok := s.mem[key]
	if s.Rows != nil {
		var err error
		if raw, ok, err = s.Rows.Setting(ctx, key); err != nil {
			return err
		}
	}
	if !ok {
		return nil
	}
	if err := json.Unmarshal([]byte(raw), v); err != nil {
		return fmt.Errorf("turn on: setting %s: %w", key, err)
	}
	return nil
}

func (s *TurnOnState) write(ctx context.Context, key, by string, v any) error {
	b, err := json.Marshal(v)
	if err != nil {
		return err
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.Rows == nil {
		if s.mem == nil {
			s.mem = map[string]string{}
		}
		s.mem[key] = string(b)
		return nil
	}
	return s.Rows.SetSetting(ctx, key, string(b), by)
}

// Planned is the machines whose runners Turn on planned, sorted.
func (s *TurnOnState) Planned(ctx context.Context) ([]string, error) {
	var ids []string
	err := s.read(ctx, keyPlanned, &ids)
	return ids, err
}

// Plan records a machine whose runners are made when it is Ready. Planning it twice keeps one entry.
func (s *TurnOnState) Plan(ctx context.Context, machineID, by string) error {
	ids, err := s.Planned(ctx)
	if err != nil {
		return err
	}
	for _, id := range ids {
		if id == machineID {
			return nil
		}
	}
	ids = append(ids, machineID)
	sort.Strings(ids)
	return s.write(ctx, keyPlanned, by, ids)
}

// KeptRunners is the recycle setting; unset fields take the default.
func (s *TurnOnState) KeptRunners(ctx context.Context) (KeptRunnerSettings, error) {
	v := DefaultKeptRunnerSettings
	err := s.read(ctx, keyKept, &v)
	return v, err
}

// ErrBadRecycle refuses a recycle setting under 1.
var ErrBadRecycle = errors.New("recycle_jobs and recycle_days must be 1 or more")

// SetKeptRunners changes the fields given; nil keeps the value.
func (s *TurnOnState) SetKeptRunners(ctx context.Context, jobs, days *int, by string) (KeptRunnerSettings, error) {
	v, err := s.KeptRunners(ctx)
	if err != nil {
		return v, err
	}
	if (jobs != nil && *jobs < 1) || (days != nil && *days < 1) {
		return v, ErrBadRecycle
	}
	if jobs != nil {
		v.RecycleJobs = *jobs
	}
	if days != nil {
		v.RecycleDays = *days
	}
	return v, s.write(ctx, keyKept, by, v)
}

// LinuxContainers is each machine's switch; a machine not in the map is on (D91).
func (s *TurnOnState) LinuxContainers(ctx context.Context) (map[string]bool, error) {
	v := map[string]bool{}
	err := s.read(ctx, keyLinuxContainers, &v)
	return v, err
}

// SetLinuxContainers stores one machine's switch.
func (s *TurnOnState) SetLinuxContainers(ctx context.Context, machineID string, on bool, by string) error {
	v, err := s.LinuxContainers(ctx)
	if err != nil {
		return err
	}
	v[machineID] = on
	return s.write(ctx, keyLinuxContainers, by, v)
}

// Desktops is the machines the owner marked as a PC a person also works at (LOOK443); a machine not in the map is not.
func (s *TurnOnState) Desktops(ctx context.Context) (map[string]bool, error) {
	v := map[string]bool{}
	err := s.read(ctx, keyDesktop, &v)
	return v, err
}

// SetDesktop marks or unmarks one machine as a desktop PC.
func (s *TurnOnState) SetDesktop(ctx context.Context, machineID string, on bool, by string) error {
	v, err := s.Desktops(ctx)
	if err != nil {
		return err
	}
	if on {
		v[machineID] = true
	} else {
		delete(v, machineID)
	}
	return s.write(ctx, keyDesktop, by, v)
}

// Choices is a repository's kept Review choices; never nil maps.
func (s *TurnOnState) Choices(ctx context.Context, repoID int64) (ReviewChoices, error) {
	all := map[string]ReviewChoices{}
	err := s.read(ctx, keyReviewChoices, &all)
	c := all[fmt.Sprint(repoID)]
	if c.Ticked == nil {
		c.Ticked = map[string]bool{}
	}
	if c.Machine == nil {
		c.Machine = map[string]string{}
	}
	if c.Hosted == nil {
		c.Hosted = map[string]bool{}
	}
	return c, err
}

// MergeChoices merges the given choices into those kept so far and returns the result.
func (s *TurnOnState) MergeChoices(ctx context.Context, repoID int64, in ReviewChoices, by string) (ReviewChoices, error) {
	all := map[string]ReviewChoices{}
	if err := s.read(ctx, keyReviewChoices, &all); err != nil {
		return ReviewChoices{}, err
	}
	c, err := s.Choices(ctx, repoID)
	if err != nil {
		return c, err
	}
	for k, v := range in.Ticked {
		c.Ticked[k] = v
	}
	for k, v := range in.Machine {
		c.Machine[k] = v
	}
	for k, v := range in.Hosted {
		c.Hosted[k] = v
	}
	all[fmt.Sprint(repoID)] = c
	return c, s.write(ctx, keyReviewChoices, by, all)
}

// Interim is the Ready machine that runs the jobs of some repositories until their planned machine is Ready (D808),
// kept when the Turn on plan is applied.
type Interim struct {
	Machine      string   `json:"machine"`
	Repositories []string `json:"repositories"`
}

// Interims is the interim machine of each planned machine, by the planned machine's id.
func (s *TurnOnState) Interims(ctx context.Context) (map[string]Interim, error) {
	v := map[string]Interim{}
	err := s.read(ctx, keyInterims, &v)
	return v, err
}

// SetInterim records that the jobs of a repository run on interim until planned is Ready. A planned machine has one
// interim machine: a later one replaces it and keeps the repositories.
func (s *TurnOnState) SetInterim(ctx context.Context, planned, interim, repository, by string) error {
	all, err := s.Interims(ctx)
	if err != nil {
		return err
	}
	cur := all[planned]
	cur.Machine = interim
	have := false
	for _, r := range cur.Repositories {
		have = have || r == repository
	}
	if !have {
		cur.Repositories = append(cur.Repositories, repository)
		sort.Strings(cur.Repositories)
	}
	all[planned] = cur
	return s.write(ctx, keyInterims, by, all)
}

// ClearInterim forgets the interim machine of a planned machine, once its jobs have moved.
func (s *TurnOnState) ClearInterim(ctx context.Context, planned, by string) error {
	all, err := s.Interims(ctx)
	if err != nil {
		return err
	}
	if _, ok := all[planned]; !ok {
		return nil
	}
	delete(all, planned)
	return s.write(ctx, keyInterims, by, all)
}

// RunnerMaker makes the planned runners of one machine (the wiring plans and applies an add through the runners
// service).
type RunnerMaker func(ctx context.Context, machineID string, r PlannedRunner) error

// SyncPlanned makes the runners of each planned machine that is Ready and has none yet. It is safe to call at any time
// and from a loop; a machine whose make fails is tried again on the next call.
func (s *TurnOnState) SyncPlanned(ctx context.Context, machines []PlannedMachine, mk RunnerMaker) ([]string, error) {
	planned, err := s.Planned(ctx)
	if err != nil || len(planned) == 0 {
		return nil, err
	}
	due := DueRunners(planned, machines)
	ids := make([]string, 0, len(due))
	for id := range due {
		ids = append(ids, id)
	}
	sort.Strings(ids)
	var made []string
	var first error
	now := time.Now()
	for _, id := range ids {
		s.mu.Lock()
		at, busy := s.started[id]
		s.mu.Unlock()
		if busy && now.Sub(at) < plannedRetry {
			continue
		}
		if err := mk(ctx, id, due[id]); err != nil {
			if first == nil {
				first = fmt.Errorf("turn on: runners of machine %s: %w", id, err)
			}
			continue
		}
		s.mu.Lock()
		if s.started == nil {
			s.started = map[string]time.Time{}
		}
		s.started[id] = now
		s.mu.Unlock()
		made = append(made, id)
	}
	return made, first
}

// PlannedSyncEvery is how often the controller looks for a planned machine that turned Ready.
const PlannedSyncEvery = 5 * time.Second
