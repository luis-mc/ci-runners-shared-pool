package load

import "time"

// Result is the outcome of a command the probe ran.
type Result struct {
	Code int
	Out  string
	// TimedOut is set when the program started and was stopped at the time limit: it exists but is silent
	// (CRSP829). The call is then not ok, and a caller must not take that for "not installed".
	TimedOut bool
	// Waiting is set with TimedOut when no program was started at all because an earlier wsl.exe is still running
	// or backs off (CRSP857).
	Waiting bool
	// LaunchFailed is set when the program was found but could not start (not "not found").
	LaunchFailed bool
}

// Absent is true when ok is false and the program neither started nor timed out: it is not there.
// A fake probe that answers ok=false with a zero Result is absent.
func (r Result) Absent(ok bool) bool { return !ok && !r.TimedOut && !r.LaunchFailed }

// LimitProbe is a Probe that can run a command with a time limit of its own (a fix runs up to 60 s,
// a probe 10 s).
type LimitProbe interface {
	RunLimit(argv []string, limit time.Duration) (Result, bool)
}

// RunLimit runs argv with limit when the probe can; a probe that cannot (a fake) runs it with Run.
func RunLimit(p Probe, argv []string, limit time.Duration) (Result, bool) {
	if lp, ok := p.(LimitProbe); ok {
		return lp.RunLimit(argv, limit)
	}
	return p.Run(argv)
}

// Probe is every OS call the measurement makes. Production uses OSProbe; tests
// feed fixed output.
type Probe interface {
	// GOOS is "linux", "windows" or "darwin".
	GOOS() string
	// ReadFile reads a small text file (/proc/meminfo, cgroup files).
	ReadFile(path string) (string, error)
	// Exists reports whether a path exists.
	Exists(path string) bool
	// Run runs argv and returns its result. ok is false when it cannot run at
	// all (not installed); a non-zero exit is ok with Code != 0.
	Run(argv []string) (res Result, ok bool)
	// NumCPU is the logical CPU count.
	NumCPU() int
	// WinMemory is GlobalMemoryStatusEx: use % and total bytes (Windows only).
	WinMemory() (pct float64, totalBytes int64, err error)
	// WinTimes is GetSystemTimes as busy and total counters (Windows only).
	WinTimes() (Counters, error)
	// Now is the clock.
	Now() time.Time
}
