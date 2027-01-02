// Package runnerjob keeps each runner service process in its own named Windows
// Job Object and finds the ones stuck in an old job (CRSP832).
//
// After an update, a runner service can end up inside a Job Object that an older
// process made, with a CPU or time limit that is not crsp's. The runner then runs
// 20 to 100 times slower until the PC restarts. A process cannot leave a job, so
// the only ways out are to start the service again, or to never be in a foreign
// job at all. This package does the part that does not need Windows: the name of
// the job, the verdict for one process, and the pass over the services with a
// log line once per problem, not once per pass. The Windows calls are in
// sys_windows.go behind a build tag; the pass takes them through Sys.
package runnerjob

import (
	"regexp"
	"strconv"
	"strings"
	"sync"
)

// Prefix starts the name of every job object crsp makes for a runner service.
const Prefix = "crsp-runner-"

var unsafeName = regexp.MustCompile(`[^A-Za-z0-9._-]+`)

// JobName is the name of the Job Object of a runner service. It is stable, so
// the job of a service that started again is the same object.
func JobName(service string) string {
	s := strings.Trim(unsafeName.ReplaceAllString(service, "-"), "-")
	if s == "" {
		s = "service"
	}
	return Prefix + s
}

// Verdict says where a process stands.
type Verdict int

// The verdicts.
const (
	// Free: the process is in no job. It is put in its own.
	Free Verdict = iota
	// Own: the process is in its own named job. Nothing to do.
	Own
	// Foreign: the process is in a job that is not its own, an old limit.
	Foreign
)

func (v Verdict) String() string {
	switch v {
	case Free:
		return "free"
	case Own:
		return "own"
	default:
		return "foreign"
	}
}

// Classify is the verdict for a process: inAnyJob is whether it is in any job,
// inOwnJob whether it is in the job named for its service.
func Classify(inAnyJob, inOwnJob bool) Verdict {
	switch {
	case inOwnJob:
		return Own
	case inAnyJob:
		return Foreign
	default:
		return Free
	}
}

// Limit is what a foreign job limits (CRSP868). A job with no CPU limit and no time
// limit does not slow the runner, so the process in it is not stuck.
type Limit struct {
	// Known is false when the job could not be read: the pass then cannot say the
	// job is harmless and keeps the service stuck.
	Known bool
	// CPUPct is the hard CPU limit in percent of all cores, 1 to 99; 0 when the job
	// has none (a limit of 100 is none).
	CPUPct int
	// Time is true when the job has a process or job time limit.
	Time bool
	// Locked is true when the job allows no breakaway (neither BREAKAWAY_OK nor SILENT_BREAKAWAY_OK):
	// a process in it may not be able to start a job of its own, and git fails with error 50 (OPS149).
	Locked bool
}

// Limited says the job has a CPU limit below 100 or a time limit.
func (l Limit) Limited() bool { return l.CPUPct > 0 && l.CPUPct < 100 || l.Time }

// Harmful says a process in the job is stuck: the job slows it (Limited) or locks it so a child cannot
// start a job of its own (Locked, OPS149).
func (l Limit) Harmful() bool { return l.Limited() || l.Locked }

// Sys is what the pass needs from the OS.
type Sys interface {
	// ServicePID is the process id of a running service, 0 when it does not run.
	ServicePID(service string) (uint32, error)
	// InJobs says whether the process is in any job, and in the job named name.
	InJobs(pid uint32, name string) (anyJob, ownJob bool, err error)
	// Assign puts the process in the job named name, making the job when needed.
	Assign(name string, pid uint32) error
	// ForeignLimit reads the CPU and time limit of the job the process stands in.
	ForeignLimit(pid uint32) (Limit, error)
}

// Service is one runner service the pass looks at.
type Service struct {
	Name    string
	Running bool
}

// Result is what a pass saw of one service.
type Result struct {
	Service string
	// PID is the process id of the service when the pass read it, 0 when it did not.
	PID     uint32
	Verdict Verdict
	// Stuck is true when the process is still inside a job that is not its own
	// after the pass and that job limits CPU or time, or allows no breakaway (OPS149),
	// or cannot be read: only a start again gets it out. A foreign job with no limit
	// that allows breakaway is not stuck (CRSP868).
	Stuck bool
	// Limit is what the foreign job limits; the zero value when the process is in
	// no foreign job.
	Limit Limit
	// Err is the reason the pass could not read or assign, "" when it could.
	Err string
}

// Keeper runs the pass and remembers what it said, so the same failure is logged
// once and a log line comes again only after the service was seen well.
type Keeper struct {
	Sys Sys
	// Log gets one line per new problem and one when it clears. Nil is silent.
	Log func(msg string)

	mu     sync.Mutex
	logged map[string]string
}

// Pass looks at every running service: a process in no job goes into its own
// named job; a process in a foreign job is tried once the same way (a system that
// nests jobs accepts it) and, when it is still in the foreign job, comes back as
// Stuck. A service that does not run is skipped.
func (k *Keeper) Pass(services []Service) []Result {
	var out []Result
	for _, s := range services {
		if !s.Running {
			k.clear(s.Name)
			continue
		}
		out = append(out, k.one(s.Name))
	}
	return out
}

func (k *Keeper) one(service string) Result {
	r := Result{Service: service}
	pid, err := k.Sys.ServicePID(service)
	if err != nil || pid == 0 {
		if err != nil {
			r.Err = err.Error()
			k.note(service, "pid", "could not read the process of "+service+": "+r.Err)
		}
		return r
	}
	r.PID = pid
	name := JobName(service)
	anyJob, ownJob, err := k.Sys.InJobs(pid, name)
	if err != nil {
		r.Err = err.Error()
		k.note(service, "read", "could not read the job of "+service+": "+r.Err)
		return r
	}
	r.Verdict = Classify(anyJob, ownJob)
	switch r.Verdict {
	case Own:
		k.clear(service)
	case Free:
		if aerr := k.Sys.Assign(name, pid); aerr != nil {
			r.Err = aerr.Error()
			k.note(service, "assign", "could not put "+service+" in its own job: "+r.Err)
		} else {
			k.clear(service)
		}
	case Foreign:
		// A nested job is accepted only when the old job allows it. Whatever it says,
		// the old limit still holds.
		if aerr := k.Sys.Assign(name, pid); aerr != nil {
			r.Err = aerr.Error()
		}
		lim, lerr := k.Sys.ForeignLimit(pid)
		if lerr != nil {
			lim = Limit{} // unknown: cannot be called harmless, so the service stays stuck
		}
		r.Limit = lim
		r.Stuck = !lim.Known || lim.Harmful()
		if r.Stuck {
			k.note(service, "stuck", service+" is in an old job limit"+lim.describe()+"; start it again to leave it")
		} else {
			k.clear(service)
		}
	}
	return r
}

// note logs msg once per (service, kind) until the service is seen well.
func (k *Keeper) note(service, kind, msg string) {
	k.mu.Lock()
	if k.logged == nil {
		k.logged = map[string]string{}
	}
	same := k.logged[service] == kind
	k.logged[service] = kind
	k.mu.Unlock()
	if !same && k.Log != nil {
		k.Log(msg)
	}
}

func (k *Keeper) clear(service string) {
	k.mu.Lock()
	delete(k.logged, service)
	k.mu.Unlock()
}

// describe is the limit in words, " (CPU 25%, time limit)", "" when nothing is limited or known.
func (l Limit) describe() string {
	var p []string
	if l.CPUPct > 0 && l.CPUPct < 100 {
		p = append(p, "CPU "+strconv.Itoa(l.CPUPct)+"%")
	}
	if l.Time {
		p = append(p, "time limit")
	}
	if l.Locked {
		p = append(p, "no breakaway")
	}
	if len(p) == 0 {
		return ""
	}
	return " (" + strings.Join(p, ", ") + ")"
}
