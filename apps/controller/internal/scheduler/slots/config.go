package slots

import (
	"fmt"
	"os"
	"path"
	"sort"
	"strconv"
	"strings"
)

// OnTimeout values of R5.20.
const (
	OnTimeoutFail = "fail"
	OnTimeoutRun  = "run"
)

// JobTimeoutMin is the longest timeout-minutes crsp asks a job to carry
// (doctor workflow.timeout, guideline 60). GitHub's timeout-minutes is a safety
// net only: crsp's own job and run timers end a job first (scheduling R5.99).
const JobTimeoutMin = 60

// MaxHoldMin is the longest the job-started hook may hold a job: 2 minutes. A
// longer setting is cut to it when the hook reads it (R5.75).
const MaxHoldMin = 2

// Settings are the scheduling settings of one machine (R5.1).
type Settings struct {
	BudgetMemoryPct int
	BudgetCPUPct    int
	JobSlots        int
	LightSlots      int
	HeavySlots      int // 0 means no heavy limit
	SlotMaxAgeMin   int
	GateMaxWaitMin  int
	GatePollSec     int
	OnTimeout       string
	LightJobs       []string
	HeavyJobs       []string
	// Classes is the table of job classes and their weights (R5.69). It is
	// not a stored setting: every machine starts from DefaultClasses.
	Classes []JobClass
	// Sizes are the job sizes the scan, the measuring and the overrides gave
	// (R5.80 to R5.88), in precedence order: the first entry that matches a job
	// wins. Not a stored setting: the store fills it for every read.
	Sizes []JobSize
	// Admission is the pool admission of scheduling R5.90 to R5.94. The zero
	// value is off: the machine is admitted by unit weights (R5.69) as before.
	// Not a stored machine setting: the store fills it from the pool size of the
	// machine and the class settings.
	Admission Admission
}

// Defaults returns the dev-standards defaults (R5.1; machine_slots.py DEFAULT_CONFIG).
func Defaults() Settings {
	return Settings{
		BudgetMemoryPct: 85,
		BudgetCPUPct:    60,
		JobSlots:        2,
		LightSlots:      1,
		HeavySlots:      1,
		SlotMaxAgeMin:   120,
		GateMaxWaitMin:  MaxHoldMin,
		GatePollSec:     15,
		OnTimeout:       OnTimeoutFail,
		LightJobs:       []string{"smoke", "prune", "prune-*", "cleanup", "remove-train", "decide", "delete-*", "runners"},
		HeavyJobs:       []string{},
		Classes:         DefaultClasses(),
	}
}

// Keys are the setting names Write accepts (R5.3).
var Keys = []string{
	"budget_memory_pct", "budget_cpu_pct", "job_slots", "light_slots", "heavy_slots",
	"slot_max_age_minutes", "gate_max_wait_minutes", "gate_poll_seconds", "gate_on_timeout",
	"light_jobs", "heavy_jobs",
}

// retiredKeys are settings an old config may still carry; they are accepted
// and ignored (OPS125, D734: the pool keeps no warm runners).
var retiredKeys = []string{"warm_runners"}

// Reservation settings (scheduling R5.93) are global, not per machine: the
// keys of the settings table.
const (
	SettingReservePasses  = "reserve_after_passes"
	SettingReserveMinutes = "reserve_after_minutes"
	SettingSizeClasses    = "runner_size_classes"
)

// CheckKeys refuses an unknown key and names it (R5.3).
func CheckKeys(raw map[string]any) error {
	var unknown []string
	for k := range raw {
		if !contains(Keys, k) && !contains(retiredKeys, k) {
			unknown = append(unknown, k)
		}
	}
	if len(unknown) == 0 {
		return nil
	}
	sort.Strings(unknown)
	return fmt.Errorf("unknown setting %s", strings.Join(unknown, ", "))
}

func contains(l []string, s string) bool {
	for _, x := range l {
		if x == s {
			return true
		}
	}
	return false
}

// Budget is a load budget in percent.
type Budget struct{ MemoryPct, CPUPct int }

// Limits is the budget in force for a job: a repository may lower the machine's
// budget, never raise it; a value outside 1 to 100 is ignored (R5.4; load.py limits).
func Limits(machine Budget, repoMemoryPct, repoCPUPct int) Budget {
	out := machine
	if repoMemoryPct >= 1 && repoMemoryPct <= 100 && repoMemoryPct < out.MemoryPct {
		out.MemoryPct = repoMemoryPct
	}
	if repoCPUPct >= 1 && repoCPUPct <= 100 && repoCPUPct < out.CPUPct {
		out.CPUPct = repoCPUPct
	}
	return out
}

// GateSettings are the values the hook waits by (R5.5).
type GateSettings struct {
	MaxWaitMin int
	PollSec    int
	OnTimeout  string
}

// ResolveGate resolves gate settings: a flag, then the environment, then the
// machine settings, first found wins (R5.5; runner_load_gate.py settings). A
// flag value of -1 (or an empty string, for text) means "not given". A poll
// below 0 counts as 0; an unknown on-timeout counts as fail.
func ResolveGate(flagMaxWait, flagPoll int, flagOnTimeout string, getenv func(string) string, machine Settings) GateSettings {
	out := GateSettings{MaxWaitMin: machine.GateMaxWaitMin, PollSec: machine.GatePollSec, OnTimeout: machine.OnTimeout}
	if v, ok := envInt(getenv, "CRSP_GATE_MAX_WAIT_MIN"); ok {
		out.MaxWaitMin = v
	}
	if v, ok := envInt(getenv, "CRSP_GATE_POLL_SEC"); ok {
		out.PollSec = v
	}
	if v := strings.TrimSpace(getenv("CRSP_GATE_ON_TIMEOUT")); v != "" {
		out.OnTimeout = v
	}
	if flagMaxWait >= 0 {
		out.MaxWaitMin = flagMaxWait
	}
	if flagPoll >= 0 {
		out.PollSec = flagPoll
	}
	if flagOnTimeout != "" {
		out.OnTimeout = flagOnTimeout
	}
	if out.PollSec < 0 {
		out.PollSec = 0
	}
	if out.MaxWaitMin < 0 {
		out.MaxWaitMin = 0
	}
	if out.MaxWaitMin > MaxHoldMin {
		out.MaxWaitMin = MaxHoldMin
	}
	if out.OnTimeout != OnTimeoutRun {
		out.OnTimeout = OnTimeoutFail
	}
	return out
}

func envInt(getenv func(string) string, name string) (int, bool) {
	v := strings.TrimSpace(getenv(name))
	if v == "" {
		return 0, false
	}
	n, err := strconv.Atoi(v)
	if err != nil {
		return 0, false
	}
	return n, true
}

// Getenv is os.Getenv, for ResolveGate callers.
var Getenv = os.Getenv

// matchGlob reports whether name matches pattern as an exact or glob match.
func matchGlob(pattern, name string) bool {
	ok, err := path.Match(pattern, name)
	return err == nil && ok
}
