package doctor

import (
	"context"
	"errors"
	"sort"
	"strings"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api/gen"
)

// API converts a finding to the contract type.
func (f Finding) API() gen.DoctorFinding {
	out := gen.DoctorFinding{
		Check: f.Check, CheckedAt: f.CheckedAt, Milestone: f.Milestone, NeedsAdmin: f.NeedsAdmin,
		Severity: gen.Severity(f.Severity), Title: f.Title,
	}
	if name := CheckName(f.Check); name != "" {
		out.CheckName = &name
	}
	out.Subject.Kind, out.Subject.Id, out.Subject.Name = f.Subject.Kind, f.Subject.ID, f.Subject.Name
	if f.Subject.ID != "" {
		id := FindingID(f.Check, f.Subject.ID)
		out.FindingId = &id
	}
	if len(f.Manual) > 0 {
		ms := make([]gen.DoctorManualSteps, 0, len(f.Manual))
		for _, m := range f.Manual {
			ms = append(ms, gen.DoctorManualSteps{Os: gen.DoctorManualStepsOs(m.OS), Steps: append([]string{}, m.Steps...), Commands: append([]string{}, m.Commands...)})
		}
		out.Manual = &ms
	}
	if h := f.CapacityHint; h != nil && h.WaitingJobs > 0 {
		ch := &gen.DoctorCapacityHint{WaitingJobs: h.WaitingJobs}
		if h.Text != "" {
			t := h.Text
			ch.Text = &t
		}
		out.CapacityHint = ch
	}
	if m := f.Machine; m != nil && m.ID != "" {
		out.Machine = &struct {
			Id   string `json:"id"`
			Name string `json:"name"`
		}{Id: m.ID, Name: m.Name}
	}
	if f.Detail != "" {
		d := f.Detail
		out.Detail = &d
	}
	if f.Saw != "" {
		sw := f.Saw
		out.Saw = &sw
	}
	if len(f.Affects) > 0 {
		af := make([]gen.DoctorFindingAffect, 0, len(f.Affects))
		for _, a := range f.Affects {
			af = append(af, gen.DoctorFindingAffect{Kind: gen.DoctorFindingAffectKind(a.Kind), Id: a.ID, Name: a.Name})
		}
		out.Affects = &af
	}
	out.Fix.Text = f.Fix.Text
	if f.Fix.Command != "" {
		c := f.Fix.Command
		out.Fix.Command = &c
	}
	if f.Fix.Link != "" {
		l := f.Fix.Link
		out.Fix.Link = &l
	}
	if f.Fix.Button != "" {
		b := f.Fix.Button
		out.Fix.Button = &b
	}
	if f.Fix.What != "" {
		w := f.Fix.What
		out.Fix.What = &w
	}
	if f.Fix.Target != "" {
		t := f.Fix.Target
		out.Fix.Target = &t
	}
	if f.Fix.Admin {
		a := true
		out.Fix.Admin = &a
	}
	if len(f.Items) > 0 {
		items := make([]gen.RunnerLeftover, 0, len(f.Items))
		for _, it := range f.Items {
			x := gen.RunnerLeftover{Kind: gen.RunnerLeftoverKind(it.Kind), Name: it.Name, Why: it.Why}
			if it.Path != "" {
				p := it.Path
				x.Path = &p
			}
			if it.SizeBytes > 0 {
				n := it.SizeBytes
				x.SizeBytes = &n
			}
			if it.Account != "" {
				a := it.Account
				x.Account = &a
			}
			items = append(items, x)
		}
		out.Items = &items
	}
	if f.Action != nil {
		out.Action = &struct {
			Args        *gen.RegistrationActionArgs `json:"args,omitempty"`
			Id          gen.DoctorFindingActionId   `json:"id"`
			Label       string                      `json:"label"`
			Permissions *[]struct {
				Level string `json:"level"`
				Name  string `json:"name"`
			} `json:"permissions,omitempty"`
			Url *string `json:"url,omitempty"`
		}{Id: gen.DoctorFindingActionId(f.Action.ID), Label: f.Action.Label}
		if u := f.Action.URL; u != "" {
			out.Action.Url = &u
		}
		if len(f.Action.Permissions) > 0 {
			ps := make([]struct {
				Level string `json:"level"`
				Name  string `json:"name"`
			}, 0, len(f.Action.Permissions))
			for _, p := range f.Action.Permissions {
				ps = append(ps, struct {
					Level string `json:"level"`
					Name  string `json:"name"`
				}{Level: p.Level, Name: p.Name})
			}
			out.Action.Permissions = &ps
		}
		if a := f.Action.Args; a != nil {
			args := &gen.RegistrationActionArgs{}
			str := func(v string) *string {
				if v == "" {
					return nil
				}
				return &v
			}
			num := func(v int64) *int64 {
				if v == 0 {
					return nil
				}
				return &v
			}
			args.RunnerId, args.Name = str(a.RunnerID), str(a.Name)
			args.Owner, args.Repo, args.Organization = str(a.Owner), str(a.Repo), str(a.Organization)
			args.GithubRunnerId, args.InstallationId = num(a.GitHubRunnerID), num(a.InstallationID)
			out.Action.Args = args
		}
	}
	return out
}

// ScopeAPI converts a scope to the contract type; nil for an all-scope.
func (s Scope) ScopeAPI() *gen.DoctorScope {
	if s.IsAll() {
		return nil
	}
	out := &gen.DoctorScope{}
	if len(s.Machines) > 0 {
		m := append([]string(nil), s.Machines...)
		out.Machines = &m
	}
	if len(s.Repositories) > 0 {
		r := append([]int64(nil), s.Repositories...)
		out.Repositories = &r
	}
	if len(s.Checks) > 0 {
		c := append([]string(nil), s.Checks...)
		out.Checks = &c
	}
	return out
}

// ScopeFromAPI converts the request body.
func ScopeFromAPI(s *gen.DoctorScope) Scope {
	var out Scope
	if s == nil {
		return out
	}
	if s.Machines != nil {
		out.Machines = *s.Machines
	}
	if s.Repositories != nil {
		out.Repositories = *s.Repositories
	}
	if s.Checks != nil {
		out.Checks = *s.Checks
	}
	return out
}

// API converts a run to the contract type.
func (r Run) API() gen.DoctorRun {
	out := gen.DoctorRun{
		Id: r.ID, Trigger: gen.DoctorRunTrigger(r.Trigger), State: gen.DoctorRunState(r.State),
		Scope: r.Scope.ScopeAPI(), StartedAt: r.StartedAt, Counts: map[string]int{},
		Findings: make([]gen.DoctorFinding, 0, len(r.Findings)),
	}
	if !r.FinishedAt.IsZero() {
		t := r.FinishedAt
		out.FinishedAt = &t
	}
	if r.State != Running && r.Worst != "" {
		w := gen.Severity(r.Worst)
		out.Worst = &w
	}
	for s, n := range r.Counts {
		out.Counts[string(s)] = n
	}
	if len(r.Plan) > 0 {
		done := 0
		plan := make([]gen.DoctorPlanCheck, 0, len(r.Plan))
		for _, p := range r.Plan {
			if p.State == "done" {
				done++
			}
			item := gen.DoctorPlanCheck{Check: p.ID, Name: CheckName(p.ID), Area: string(GroupOf(p.ID)), State: gen.DoctorPlanCheckState(p.State)}
			if p.State == "running" {
				ms := int(p.RunningMS)
				item.RunningMs = &ms
			}
			plan = append(plan, item)
		}
		out.Progress = &struct {
			Done  int `json:"done"`
			Total int `json:"total"`
		}{Done: done, Total: len(r.Plan)}
		out.Checks = &plan
	}
	fs := append([]Finding(nil), r.Findings...)
	SortFindings(fs)
	for _, f := range fs {
		out.Findings = append(out.Findings, f.API())
	}
	return out
}

// ErrNotFound is returned for an unknown run.
var ErrNotFound = errors.New("doctor run not found")

// Service is the doctor as the API sees it. It implements the interface that
// internal/api declares.
type Service struct {
	Engine *Engine
	// Reprobe asks every connected agent in scope to read its machine again, before
	// the checks read state (CRSP828 a). Best effort: it never fails the run and
	// waits at most ReprobeWait. Nil asks none.
	Reprobe func(ctx context.Context)
}

// ReprobeWait is the longest a run waits for the agents to answer a re-probe.
var ReprobeWait = 3 * time.Second

// reprobe runs the Reprobe hook within ReprobeWait, so a silent agent never holds a run.
func (s *Service) reprobe(ctx context.Context) {
	if s.Reprobe == nil {
		return
	}
	rctx, cancel := context.WithTimeout(ctx, ReprobeWait)
	defer cancel()
	done := make(chan struct{})
	go func() {
		defer close(done)
		defer func() { _ = recover() }() // best effort: nothing here may fail a run
		s.Reprobe(rctx)
	}()
	select {
	case <-done:
	case <-rctx.Done():
	}
}

// Run starts a run (operation runDoctor); a run of the same scope that is
// still going is joined (R5.8).
func (s *Service) Run(ctx context.Context, scope *gen.DoctorScope, trigger, by string) (gen.DoctorRun, error) {
	sc := ScopeFromAPI(scope)
	s.reprobe(ctx)
	id, _, err := s.Engine.Start(ctx, sc, Trigger(trigger), by)
	if err != nil {
		return gen.DoctorRun{}, err
	}
	r, ok, err := s.Engine.View(ctx, id)
	if err != nil {
		return gen.DoctorRun{}, err
	}
	if !ok {
		return gen.DoctorRun{}, ErrNotFound
	}
	return r.API(), nil
}

// Cancel stops a run that is going (operation cancelDoctorRun) and returns it as it is now.
func (s *Service) Cancel(ctx context.Context, id string) (gen.DoctorRun, error) {
	if !s.Engine.Cancel(id) {
		// Not going any more: the run as it ended, or not found.
		return s.GetRun(ctx, id)
	}
	// Give the run a moment to end so the answer says cancelled.
	deadline := time.Now().Add(2 * time.Second)
	for time.Now().Before(deadline) {
		r, ok, err := s.Engine.View(ctx, id)
		if err != nil {
			return gen.DoctorRun{}, err
		}
		if ok && r.State != Running {
			return r.API(), nil
		}
		time.Sleep(25 * time.Millisecond)
	}
	return s.GetRun(ctx, id)
}

// CheckName is what a check checks, in words, made from its id: "runner.labels.expected" is "Runner labels expected".
// checkNames are the names the Checks tab shows (LOOK493, curated); a check id without one gets a name made from the id.
var checkNames = map[string]string{
	"cache.cap":                "Cache size within its cap",
	"cache.disk":               "Disk for the caches",
	"container.engine":         "Container engine answers",
	"container.image.current":  "Container image is current",
	"container.layer.tools":    "Image layers have their tools",
	"container.records":        "Container records match the engine",
	"container.toolcache":      "Tool cache is in place",
	"demand.quiet":             "Quiet while the pool changes",
	"github.app.installation":  "GitHub App is installed",
	"github.app.permissions":   "GitHub App has the permissions it needs",
	"github.webhook":           "GitHub webhook is delivering",
	"kvm.container":            "KVM reaches containers",
	"kvm.host":                 "KVM is available",
	"kvm.label":                "KVM label matches",
	"kvm.module":               "KVM module is loaded",
	"kvm.wslconfig":            "WSL config allows KVM",
	"listener.gate":            "Job gate accepts jobs",
	"machine.container.dns":    "Container DNS works",
	"machine.disk":             "Free disk",
	"machine.docker.compact":   "Docker disk is compact",
	"machine.engine":           "Container engine is running",
	"machine.floor.disk":       "Disk stays above its floor",
	"machine.git.mirror":       "Runner git uses the mirror",
	"machine.git.timing":       "Git is quick as the runner account",
	"machine.guard.disk":       "Disk guard is on",
	"machine.kernel.lockup":    "No kernel lockups",
	"machine.load.budget":      "Load within budget",
	"machine.load.fresh":       "Load figures are fresh",
	"machine.load.measured":    "Load can be measured",
	"machine.memory.high":      "Memory of the machine is not full",
	"machine.online":           "Machine is online",
	"machine.pool.memory":      "Memory for the pool",
	"machine.pool.supervisor":  "Pool supervisor is working",
	"machine.reset":            "Machine reset is clean",
	"machine.runner_leftovers": "No runner leftovers of an older install",
	"repo.coverage":            "Every runs-on line has a runner",
	"repo.ephemeral_capacity":  "Capacity for ephemeral runners",
	"repo.fallback":            "Fallback to GitHub-hosted is set",
	"repo.vars":                "Repository variables are set",
	"repo.vars.runner":         "A runner carries the labels of the variable",
	"repo.waiting":             "Jobs are not stuck waiting",
	"runner.cachewrite":        "Runner can write its cache",
	"runner.detected":          "Runners are found on the machine",
	"runner.hookrun":           "Runner hooks run",
	"runner.hooks":             "Runner hooks are installed",
	"runner.labels.generic":    "Runner labels are generic",
	"runner.light_leftover":    "No light runner leftovers",
	"runner.linux":             "Linux runner is ready",
	"runner.listener":          "Runner listener answers",
	"runner.logon":             "Runner service can sign in",
	"runner.orphan":            "No runner known only to GitHub",
	"runner.packages":          "Runner packages are present",
	"runner.pin_age":           "Runner version is recent",
	"runner.postgres_logins":   "Postgres logins work",
	"runner.registered":        "Runner is registered on GitHub",
	"runner.registrations":     "Registrations match the runners",
	"runner.service":           "Runner service runs",
	"runner.slots":             "Runner slots are free",
	"runner.symlink":           "Symlink right is set",
	"runner.toolcache":         "Runner tool cache",
	"runner.unclean":           "Runner folder is clean",
	"security.reach":           "Jobs cannot reach what they must not",
	"timers.mode":              "Timers run in the right mode",
	"vm.accel":                 "VM acceleration is on",
	"vm.basedisk":              "VM base disk is built",
	"vm.disk":                  "Disk for VM images",
	"vm.network":               "VM network works",
	"vm.packages":              "VM packages are present",
	"vm.seedtool":              "VM seed tool is present",
	"vm.tools":                 "VM tools are present",
	"workflow.generic":         "Workflow uses generic labels",
	"workflow.labels":          "A runner carries the workflow labels",
	"workflow.perjob":          "Each job has its runner",
	"workflow.unresolved":      "Workflow labels are resolved",
}

func CheckName(id string) string {
	if id == "" {
		return ""
	}
	if n, ok := checkNames[id]; ok {
		return n
	}
	words := strings.Fields(strings.NewReplacer(".", " ", "_", " ", "-", " ").Replace(id))
	if len(words) > 1 && len(words[0]) > 0 {
		// The group is the area column; the name starts after it.
		words = words[1:]
	}
	out := strings.Join(words, " ")
	if out == "" {
		return id
	}
	return strings.ToUpper(out[:1]) + out[1:]
}

// GetRun returns a run with its findings (operation getDoctorRun).
func (s *Service) GetRun(ctx context.Context, id string) (gen.DoctorRun, error) {
	r, ok, err := s.Engine.View(ctx, id)
	if err != nil {
		return gen.DoctorRun{}, err
	}
	if !ok {
		return gen.DoctorRun{}, ErrNotFound
	}
	return r.API(), nil
}

// Findings returns the latest finding per check and subject (operation listDoctorFindings).
func (s *Service) Findings(ctx context.Context, severity, group string) (gen.DoctorFindingList, error) {
	fs, last, err := s.Engine.Store.Latest(ctx, Severity(severity), Group(group))
	if err != nil {
		return gen.DoctorFindingList{}, err
	}
	fs = s.refreshLiveness(ctx, fs)
	out := gen.DoctorFindingList{Items: make([]gen.DoctorFinding, 0, len(fs))}
	for _, f := range fs {
		out.Items = append(out.Items, f.API())
	}
	if !last.IsZero() {
		t := last.Truncate(time.Millisecond)
		out.LastRunAt = &t
	}
	return out, nil
}

// SortedIDs returns the registered check IDs, for listings and tests.
func (r *Registry) SortedIDs() []string {
	ids := make([]string, 0, len(r.checks))
	for _, c := range r.checks {
		ids = append(ids, c.ID())
	}
	sort.Strings(ids)
	return ids
}

// IsNotFound says whether err means a doctor run does not exist.
func (s *Service) IsNotFound(err error) bool { return errors.Is(err, ErrNotFound) }

// OfflineAfter is how old an agent's last message may be for a machine to count as answering.
const OfflineAfter = 90 * time.Second

// refreshLiveness keeps a stored "offline" or "no heartbeat" finding from outliving the fact (CRSP828 c).
// After a controller restart a run may read the machines before their agents have connected again; when the
// agent then connects, the machine is online at once, and these two findings follow it without a new run.
// A machine that is not online keeps its finding.
func (s *Service) refreshLiveness(ctx context.Context, fs []Finding) []Finding {
	stale := false
	for _, f := range fs {
		if f.Subject.Kind == "machine" && f.Severity != OK && isLivenessFinding(f) {
			stale = true
			break
		}
	}
	if !stale || s.Engine == nil || s.Engine.Env == nil {
		return fs
	}
	env, err := s.Engine.Env(ctx)
	if err != nil || env.Fleet == nil {
		return fs
	}
	ms, err := env.Fleet.Machines(ctx)
	if err != nil {
		return fs
	}
	now := s.Engine.now()
	live := map[string]Machine{}
	for _, m := range ms {
		if m.Online && now.Sub(m.LastSeen) <= OfflineAfter {
			live[m.ID] = m
		}
	}
	out := make([]Finding, 0, len(fs))
	for _, f := range fs {
		m, ok := live[f.Subject.ID]
		if !ok || f.Subject.Kind != "machine" || f.Severity == OK || !isLivenessFinding(f) {
			out = append(out, f)
			continue
		}
		if f.Check == "machine.online" || f.Check == "machine.health.heartbeat" {
			title := m.Name + " is online"
			if f.Check == "machine.health.heartbeat" {
				title = "The agent on " + m.Name + " is answering"
			}
			out = append(out, Finding{Check: f.Check, Subject: f.Subject, Severity: OK, Title: title, Milestone: f.Milestone, CheckedAt: now})
		}
		// The skip of another check ("is offline, not checked") is dropped: that check runs again at the next run.
	}
	return out
}

func isLivenessFinding(f Finding) bool {
	return f.Check == "machine.online" || f.Check == "machine.health.heartbeat" || strings.HasSuffix(f.Title, " is offline")
}
