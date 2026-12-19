// LOOK475 (D87, D91, D646, D718, D721, D768): GET /api/v1/machines/{machineId}/jobs-model, how a machine runs jobs now and what
// its CI budget holds. The page reads it for the Overview panes (In use now, Jobs) and for the share slider's jobs line.

package api

import (
	"context"
	"math"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api/gen"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/machines"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runnerfit"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runners"
)

const gibBytes = 1 << 30

// The job a system runs when nothing says more: the measured typical job of the console's share rule (2 CPUs, 4 GB).
const (
	measuredJobCPUs = 2
	measuredJobGB   = 4
)

// jobUse is one running or waiting job: its system and what it takes of the budget.
type jobUse struct {
	OS   string
	CPUs int
	GB   int
}

// keptOf is the persistent runners of one system on the machine.
type keptOf struct {
	Count int
	Size  string
}

// jobsModelInput is everything the model is worked out from, so the arithmetic is one pure function.
type jobsModelInput struct {
	MachineID    string
	OS           string
	Cores        int
	MemoryGB     float64
	BudgetCPUPct int
	BudgetMemPct int
	// Docker is whether a container engine answers; LinuxContainers whether Linux jobs may run in containers there (D91).
	Docker          bool
	LinuxContainers bool
	Kept            map[string]keptOf
	Saved           map[string]int
	Running         []jobUse
	WaitingJobs     int
	Measured        bool
	RecycleJobs     int
	RecycleDays     int
	WSL             *machines.WSLFacts
}

// shareUnit is the CPUs or GB of a share of the machine, at least 1 (the same rule as the console's shareModel).
func shareUnit(total float64, pct int) int {
	return max(1, int(math.Round(total*float64(pct)/100)))
}

// defaultLimits are the jobs at once of each system when none was saved: one slot per measured job, a third of them (at least one
// each) for the persistent systems. The same rule as the console's `limitsFor`, so the page and the controller agree.
func defaultLimits(systems []string, cpus, gb int) map[string]int {
	slots := max(1, min(cpus/measuredJobCPUs, gb/measuredJobGB))
	var kept []string
	hasLinux := false
	for _, s := range systems {
		if s == "linux" {
			hasLinux = true
		} else {
			kept = append(kept, s)
		}
	}
	out := map[string]int{}
	switch {
	case len(kept) == 0:
		out["linux"] = slots
	case !hasLinux:
		for _, s := range kept {
			out[s] = max(1, slots/len(kept))
		}
	default:
		each := max(1, slots/3/len(kept))
		for _, s := range kept {
			out[s] = each
		}
		out["linux"] = max(1, slots-each*len(kept))
	}
	return out
}

// buildJobsModel works the model out. Jobs of every system draw on the one budget; a limit only caps how many jobs of one system
// run together and reserves nothing (D718, D721).
func buildJobsModel(in jobsModelInput) gen.MachineJobsModel {
	cpus := shareUnit(float64(in.Cores), in.BudgetCPUPct)
	gb := shareUnit(in.MemoryGB, in.BudgetMemPct)
	if in.Cores == 0 {
		cpus = 0
	}
	if in.MemoryGB == 0 {
		gb = 0
	}
	// The systems the machine runs jobs for, Linux containers first.
	var systems []gen.JobsModelSystem
	containers := in.Docker && in.LinuxContainers
	kept := func(os string) *struct {
		Count int                         `json:"count"`
		Size  gen.JobsModelSystemKeptSize `json:"size"`
	} {
		k := in.Kept[os]
		size := k.Size
		if size == "" {
			size = string(runners.DefaultSize)
		}
		return &struct {
			Count int                         `json:"count"`
			Size  gen.JobsModelSystemKeptSize `json:"size"`
		}{Count: k.Count, Size: gen.JobsModelSystemKeptSize(size)}
	}
	if in.OS == "linux" {
		if containers {
			systems = append(systems, gen.JobsModelSystem{Os: gen.JobSystem("linux"), How: gen.JobsModelSystemHow("container")})
		} else {
			systems = append(systems, gen.JobsModelSystem{Os: gen.JobSystem("linux"), How: gen.JobsModelSystemHow("kept"), Kept: kept("linux"), NoDocker: ptr(!in.Docker)})
		}
	} else {
		if containers {
			systems = append(systems, gen.JobsModelSystem{Os: gen.JobSystem("linux"), How: gen.JobsModelSystemHow("container")})
		}
		systems = append(systems, gen.JobsModelSystem{Os: gen.JobSystem(in.OS), How: gen.JobsModelSystemHow("kept"), Kept: kept(in.OS)})
	}
	names := make([]string, 0, len(systems))
	for _, s := range systems {
		names = append(names, string(s.Os))
	}
	limits := defaultLimits(names, cpus, gb)
	for _, os := range names {
		if v, ok := in.Saved[os]; ok && v > 0 {
			limits[os] = v
		}
	}
	// What the running jobs use, by system.
	use := map[string]*gen.JobsModelUse{}
	usedC, usedG := 0, 0
	for _, j := range in.Running {
		u := use[j.OS]
		if u == nil {
			u = &gen.JobsModelUse{}
			use[j.OS] = u
		}
		u.Jobs++
		u.Cpus += j.CPUs
		u.Gb += j.GB
		usedC += j.CPUs
		usedG += j.GB
	}
	m := gen.MachineJobsModel{
		MachineId: in.MachineID, Systems: systems, Docker: in.Docker, LinuxContainers: in.LinuxContainers,
		Waiting: []gen.JobsModelWaiting{},
	}
	m.Budget.Cpus, m.Budget.MemoryGb = cpus, gb
	m.Budget.TotalCpus, m.Budget.TotalMemoryGb = in.Cores, int(math.Round(in.MemoryGB))
	m.Budget.Basis = gen.MachineJobsModelBudgetBasis("measuring")
	if in.Measured {
		m.Budget.Basis = gen.MachineJobsModelBudgetBasis("measured")
	}
	m.Limits = gen.JobLimits{}
	total := 0
	for _, os := range names {
		v := limits[os]
		total += v
		switch os {
		case "linux":
			m.Limits.Linux = ptr(v)
		case "windows":
			m.Limits.Windows = ptr(v)
		case "macos":
			m.Limits.Macos = ptr(v)
		}
	}
	m.Slots = total
	m.Now.Linux, m.Now.Windows, m.Now.Macos = use["linux"], use["windows"], use["macos"]
	m.Capacity.Cpus = gen.JobsModelUsed{Used: usedC, Free: max(0, cpus-usedC)}
	m.Capacity.MemoryGb = gen.JobsModelUsed{Used: usedG, Free: max(0, gb-usedG)}
	m.Recycle.Jobs, m.Recycle.Days = in.RecycleJobs, in.RecycleDays
	if in.WaitingJobs > 0 && len(names) > 0 {
		// A ticket does not say its system: it waits on the system that takes the container jobs, else the machine's own.
		os := names[0]
		m.Waiting = append(m.Waiting, gen.JobsModelWaiting{
			Os: gen.JobSystem(os), Jobs: in.WaitingJobs,
			Cpus: runnerSpec(runners.DefaultSize).CPUs, Gb: runnerSpec(runners.DefaultSize).MemoryGiB,
		})
	}
	if in.OS == "windows" && containers && in.WSL != nil && in.WSL.ConfigPresent {
		w := &struct {
			CapGb    *int `json:"cap_gb,omitempty"`
			PcUsesGb int  `json:"pc_uses_gb"`
			SpareGb  int  `json:"spare_gb"`
		}{}
		if in.WSL.MemoryBytes > 0 {
			w.CapGb = ptr(int(in.WSL.MemoryBytes / gibBytes))
		}
		w.PcUsesGb = usedG
		w.SpareGb = max(0, int(math.Round(in.MemoryGB))-usedG)
		m.Wsl = w
	}
	return m
}

func runnerSpec(c runners.SizeClass) runners.SizeSpec {
	sp, _ := c.Spec()
	return sp
}

// jobsModelFor gathers what the model needs from the services and builds it.
func (s *server) jobsModelFor(ctx context.Context, v machines.View) gen.MachineJobsModel {
	in := jobsModelInput{
		MachineID: v.Machine.ID, OS: v.Machine.OS, Cores: v.Machine.Facts.Cores,
		MemoryGB:     float64(v.Machine.Facts.MemoryBytes) / gibBytes,
		BudgetCPUPct: v.Settings.BudgetCPUPct, BudgetMemPct: v.Settings.BudgetMemoryPct,
		Docker: v.Engine.Usable, LinuxContainers: true, Saved: v.Settings.JobLimits,
		Kept: map[string]keptOf{}, RecycleJobs: 0, RecycleDays: 0,
	}
	if v.Machine.Facts.WSL.ConfigPresent {
		w := v.Machine.Facts.WSL
		in.WSL = &w
	}
	byName := map[string]runners.View{}
	if s.opts.Runners != nil {
		if list, err := s.opts.Runners.ListView(ctx, runners.Filter{MachineID: v.Machine.ID}); err == nil {
			for _, r := range list {
				byName[r.Name] = r
				if r.PoolRunnerID == "" && r.KeepsState() {
					k := in.Kept[r.OS]
					k.Count++
					if sizeRank(string(r.SizeClass)) >= sizeRank(k.Size) {
						k.Size = string(r.SizeClass)
					}
					in.Kept[r.OS] = k
				}
			}
		}
	}
	if fs, ok := s.opts.Runners.(RunnerFitService); ok && s.opts.Runners != nil {
		if a, err := fs.Fit(ctx, v.Machine.ID, v.Machine.OS, "persistent", ""); err == nil && a.Known && a.Basis == runnerfit.BasisMeasured {
			in.Measured = true
		}
	}
	for _, j := range v.RunningJobs {
		u := jobUse{OS: v.Machine.OS, CPUs: runnerSpec(runners.DefaultSize).CPUs, GB: runnerSpec(runners.DefaultSize).MemoryGiB}
		if r, ok := byName[j.RunnerName]; ok {
			if r.OS != "" {
				u.OS = r.OS
			}
			if sp, ok := r.SizeClass.Spec(); ok {
				u.CPUs, u.GB = sp.CPUs, sp.MemoryGiB
			}
		}
		in.Running = append(in.Running, u)
	}
	if s.opts.Slots != nil {
		if st, err := s.opts.Slots.Status(ctx, v.Machine.ID); err == nil {
			in.WaitingJobs = len(st.Tickets)
		}
	}
	if s.opts.TurnOn != nil {
		if k, err := s.opts.TurnOn.KeptRunners(ctx); err == nil {
			in.RecycleJobs, in.RecycleDays = k.RecycleJobs, k.RecycleDays
		}
		if lc, err := s.opts.TurnOn.LinuxContainers(ctx); err == nil {
			if on, set := lc[v.Machine.ID]; set {
				in.LinuxContainers = on
			}
		}
	}
	return buildJobsModel(in)
}

func sizeRank(c string) int {
	for n, o := range []string{"small", "medium", "large", "xl"} {
		if o == c {
			return n
		}
	}
	return -1
}

// GetMachineJobsModel implements GET /api/v1/machines/{machineId}/jobs-model (LOOK475).
func (s *server) GetMachineJobsModel(ctx context.Context, r gen.GetMachineJobsModelRequestObject) (gen.GetMachineJobsModelResponseObject, error) {
	if s.machinesOff() {
		return machinesUnavailable[gen.GetMachineJobsModeldefaultJSONResponse](), nil
	}
	v, err := s.opts.Machines.Get(ctx, r.MachineId)
	if err != nil {
		return fail[gen.GetMachineJobsModeldefaultJSONResponse](s, err), nil
	}
	return gen.GetMachineJobsModel200JSONResponse(s.jobsModelFor(ctx, v)), nil
}
