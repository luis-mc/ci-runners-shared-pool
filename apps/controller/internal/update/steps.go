package update

import "time"

// Step keys, in the order an update runs them (CRSP423). A restart has the last three
// and wait_for_jobs.
const (
	StepDownload    = "download"
	StepVerify      = "verify"
	StepWaitForJobs = "wait_for_jobs"
	StepInstall     = "install"
	StepRestart     = "restart"
	StepSelfTest    = "self_test"
)

// Step states.
const (
	StepDone    = "done"
	StepRunning = "running"
	StepTodo    = "todo"
	StepFailed  = "failed"
)

// What a running step waits on.
const (
	WaitJobs      = "jobs"
	WaitInstaller = "installer"
	WaitMachine   = "machine"
)

// Step is one named step of an update or restart, built from the live stage file and the
// drain, never from a guess. A step that has begun says since when; one that ended says when.
type Step struct {
	Key   string
	State string
	// Began and Ended are zero while the step has not begun, or has not ended.
	Began, Ended time.Time
	// BytesDone and BytesTotal are the download (BytesTotal 0: size unknown).
	BytesDone, BytesTotal int64
	// Percent is the installer's rough progress (install only); -1 when none.
	Percent int
	// WaitingOn is what a running step waits for (WaitJobs, WaitInstaller, WaitMachine), and
	// WaitingName names it: the other installer's name, empty otherwise. Jobs names the running
	// jobs while the step waits for them.
	WaitingOn   string
	WaitingName string
	Jobs        []Job
}

var stageStep = map[string]string{
	StageDownloading:      StepDownload,
	StageVerifying:        StepVerify,
	StageWaitingForJobs:   StepWaitForJobs,
	StageWaitingInstaller: StepInstall,
	StageInstalling:       StepInstall,
	StageRestarting:       StepRestart,
}

func stepOrder(kind Kind) []string {
	if kind == KindRestart {
		return []string{StepWaitForJobs, StepRestart, StepSelfTest}
	}
	return []string{StepDownload, StepVerify, StepWaitForJobs, StepInstall, StepRestart, StepSelfTest}
}

// BuildSteps lists the steps of the update or restart the status describes, each with its real
// state; nil when no stage file says one ran. The restarted service marks the self-test: it is
// the step from the new process start until the helper or the log settles the outcome.
func BuildSteps(st Status) []Step {
	sg := st.Stage
	if sg == nil {
		return nil
	}
	kind := KindUpdate
	if st.Attempt != nil && st.Attempt.Kind != "" {
		kind = st.Attempt.Kind
	}
	order := stepOrder(kind)
	// current is the index of the step the stage is at; a failed stage is at the step that failed.
	name := sg.Name
	if name == StageFailed {
		name = sg.FailedAt
	}
	cur := len(order) // done: everything is behind
	failed := sg.Name == StageFailed
	if sg.Name != StageDone {
		key, known := stageStep[name]
		if !known {
			key = order[0]
		}
		cur = indexOf(order, key)
		if cur < 0 {
			cur = 0
		}
		if key == StepRestart && !st.ServiceStarted.IsZero() && sg.Began != nil {
			if rb, ok := sg.Began[StageRestarting]; ok && st.ServiceStarted.After(rb) {
				cur = indexOf(order, StepSelfTest)
			}
		}
	}
	began := func(key string) time.Time {
		switch key {
		case StepSelfTest:
			if rb, ok := sg.Began[StageRestarting]; ok && st.ServiceStarted.After(rb) {
				return st.ServiceStarted
			}
			return time.Time{}
		case StepInstall:
			if t, ok := sg.Began[StageWaitingInstaller]; ok {
				if i, ok := sg.Began[StageInstalling]; ok && i.Before(t) {
					return i
				}
				return t
			}
			return sg.Began[StageInstalling]
		}
		for n, k := range stageStep {
			if k == key {
				if t, ok := sg.Began[n]; ok {
					return t
				}
			}
		}
		return time.Time{}
	}
	out := make([]Step, 0, len(order))
	for i, key := range order {
		s := Step{Key: key, State: StepTodo, Percent: -1, Began: began(key)}
		switch {
		case i < cur:
			s.State = StepDone
			if i+1 < len(order) {
				s.Ended = began(order[i+1])
			}
			if i+1 >= len(order) || (cur == len(order) && i == len(order)-1) {
				s.Ended = sg.At
			}
		case i == cur && failed:
			s.State, s.Ended = StepFailed, sg.At
		case i == cur:
			s.State = StepRunning
			fillRunning(&s, st, sg)
		}
		if s.State == StepDone && s.Began.IsZero() && !s.Ended.IsZero() {
			s.Began = s.Ended // a step that left no start time took no time we know of
		}
		if s.State == StepTodo {
			s.Began = time.Time{}
		}
		out = append(out, s)
	}
	return out
}

func fillRunning(s *Step, st Status, sg *Stage) {
	switch s.Key {
	case StepDownload:
		s.BytesDone, s.BytesTotal = sg.BytesDone, sg.BytesTotal
	case StepWaitForJobs:
		s.Jobs = st.RunningJobs
		if len(st.RunningJobs) > 0 {
			s.WaitingOn = WaitJobs
		}
		if !st.NoAnswerSince.IsZero() {
			s.WaitingOn = WaitMachine
		}
	case StepInstall:
		if sg.Name == StageWaitingInstaller {
			s.WaitingOn, s.WaitingName = WaitInstaller, sg.WaitingFor
		} else if sg.Percent >= 0 {
			s.Percent = sg.Percent
		}
	}
}

func indexOf(a []string, k string) int {
	for i, v := range a {
		if v == k {
			return i
		}
	}
	return -1
}
