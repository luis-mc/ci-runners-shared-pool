package machines

import (
	"context"
	"errors"
	"strings"
	"sync"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/vmcheck"
)

// Background joins and the join state of a machine (LOOK431, port T5; D706,
// D707, D807). A machine added by a join link, an SSH sign-in or a Get ready or
// Check of the console is tracked: the controller moves its join on by itself,
// with no page open (agent joined -> Get ready -> Check -> ready), and the
// machines API shows where it is as join_state and needs. A machine that is not
// tracked (it joined before, or this controller run never added it) is ready.

// JoinState is where a machine's join is (API MachineJoinState).
type JoinState string

// Join states.
const (
	JoinJoining  JoinState = "joining"
	JoinNeedsYou JoinState = "needs_you"
	JoinReady    JoinState = "ready"
)

// Need kinds and actions (API MachineNeedKind and MachineNeedAction).
const (
	NeedCheckAgain     = "check_again"
	NeedProxmoxSetting = "proxmox_setting"
	NeedRestartNow     = "restart_now"
	NeedTryAgain       = "try_again"
)

// Need is one thing a needs_you machine waits for, with its button.
type Need struct {
	Kind, Text, Action string
	SetupID, CheckID   string
}

// JoinStatus is a machine's join_state and needs.
type JoinStatus struct {
	State JoinState
	// Doing says what is happening, for a joining machine.
	Doing string
	Needs []Need
}

// Get ready phases a JoinSetups reports (API MachineSetup.phase).
const (
	SetupAsking       = "asking"
	SetupInstalling   = "installing"
	SetupNeedsRestart = "needs_restart"
	SetupRestarting   = "restarting"
	SetupReady        = "ready"
	SetupLater        = "later"
	SetupSkipped      = "skipped"
	SetupFailed       = "failed"
)

// SetupStatus is the newest Get ready of a machine as the join needs it.
type SetupStatus struct {
	ID    string
	Phase string
	// Setting is true when the failure is a setting outside crsp (a Proxmox
	// option, D801); Problem says which, or what failed.
	Setting bool
	Problem string
}

// JoinSetups is Get ready (depsetup): it reads the newest setup of a machine
// and starts one for a machine that has joined.
type JoinSetups interface {
	NewestSetup(ctx context.Context, machineID string) (SetupStatus, bool)
	StartJoinSetup(ctx context.Context, machineID string) (SetupStatus, error)
}

// CheckJobRunner runs the real GitHub job of a check (port T8 wires it). Start
// dispatches it; Poll answers done once it passed, or an error once it failed.
type CheckJobRunner interface {
	Job() vmcheck.CheckJob
	Start(ctx context.Context, machineID string) error
	Poll(ctx context.Context, machineID string) (done bool, detail string, err error)
}

type portJoinBox struct {
	mu      sync.Mutex
	setups  JoinSetups
	jobs    CheckJobRunner
	checks  *vmcheck.Checks
	tracked map[string]string // machine id -> how it joined (link, ssh, setup, check)
	tried   map[string]bool   // machine ids whose Get ready the loop started
	codes   map[string]string // join code id -> how it will join, until it is used
	links   map[string]*joinLink
	scan    *bool
	done    bool
	loop    bool
	poll    time.Duration
}

// SetJoinSetups wires Get ready into the joins (depsetup does it when it is made).
func (s *Service) SetJoinSetups(js JoinSetups) {
	s.port.mu.Lock()
	defer s.port.mu.Unlock()
	s.port.setups = js
}

// SetCheckJobRunner wires the real job of a check (port T8).
func (s *Service) SetCheckJobRunner(r CheckJobRunner) {
	s.port.mu.Lock()
	defer s.port.mu.Unlock()
	s.port.jobs = r
}

// checksLocked returns the check runner, made on first use; s.port.mu is held.
func (s *Service) checksLocked() *vmcheck.Checks {
	if s.port.checks == nil {
		s.port.checks = vmcheck.NewChecks(s.checkProbes, 0, 0)
	}
	return s.port.checks
}

func (s *Service) joinChecks() *vmcheck.Checks {
	s.port.mu.Lock()
	defer s.port.mu.Unlock()
	return s.checksLocked()
}

// TrackJoin marks a machine as one whose join this controller moves on.
func (s *Service) TrackJoin(machineID, via string) {
	s.port.mu.Lock()
	if s.port.tracked == nil {
		s.port.tracked = map[string]string{}
	}
	if _, ok := s.port.tracked[machineID]; !ok {
		s.port.tracked[machineID] = via
	}
	s.port.mu.Unlock()
	s.ensureJoinLoop()
}

// trackCode marks a join code: the machine that uses it is tracked.
func (s *Service) trackCode(codeID, via string) {
	s.port.mu.Lock()
	if s.port.codes == nil {
		s.port.codes = map[string]string{}
	}
	s.port.codes[codeID] = via
	s.port.mu.Unlock()
	s.ensureJoinLoop()
}

func (s *Service) trackedVia(machineID string) (string, bool) {
	s.port.mu.Lock()
	defer s.port.mu.Unlock()
	via, ok := s.port.tracked[machineID]
	return via, ok
}

// JoinStatusOf answers a machine's join_state and needs from its join records.
func (s *Service) JoinStatusOf(ctx context.Context, m Machine) JoinStatus {
	if _, ok := s.trackedVia(m.ID); !ok {
		return JoinStatus{State: JoinReady}
	}
	if c, ok := s.joinChecks().Newest(m.ID); ok {
		switch c.State {
		case vmcheck.CheckPassed:
			return JoinStatus{State: JoinReady}
		case vmcheck.CheckFailed:
			return JoinStatus{State: JoinNeedsYou, Needs: []Need{{Kind: NeedCheckAgain, Action: NeedCheckAgain, CheckID: c.ID, Text: c.Problem}}}
		}
		return JoinStatus{State: JoinJoining, Doing: "Checking " + m.Name}
	}
	s.port.mu.Lock()
	js := s.port.setups
	s.port.mu.Unlock()
	if js != nil {
		if su, ok := js.NewestSetup(ctx, m.ID); ok {
			switch su.Phase {
			case SetupFailed:
				if su.Setting {
					return JoinStatus{State: JoinNeedsYou, Needs: []Need{{Kind: NeedProxmoxSetting, Action: NeedCheckAgain, SetupID: su.ID, Text: su.Problem}}}
				}
				return JoinStatus{State: JoinNeedsYou, Needs: []Need{{Kind: NeedTryAgain, Action: NeedTryAgain, SetupID: su.ID, Text: su.Problem}}}
			case SetupNeedsRestart, SetupLater:
				return JoinStatus{State: JoinNeedsYou, Needs: []Need{{Kind: NeedRestartNow, Action: NeedRestartNow, SetupID: su.ID,
					Text: m.Name + " needs a restart to finish Get ready"}}}
			case SetupRestarting:
				return JoinStatus{State: JoinJoining, Doing: m.Name + " is restarting"}
			case SetupInstalling, SetupAsking:
				return JoinStatus{State: JoinJoining, Doing: "Getting " + m.Name + " ready"}
			}
		}
	}
	if !m.Online {
		return JoinStatus{State: JoinJoining, Doing: "Waiting for the agent on " + m.Name}
	}
	return JoinStatus{State: JoinJoining, Doing: m.Name + " joined"}
}

// StartJoinCheck starts the Check of a machine (D707) and tracks it.
func (s *Service) StartJoinCheck(ctx context.Context, machineID string) (vmcheck.MachineCheck, error) {
	m, err := s.o.Repo.GetMachine(ctx, machineID)
	if err != nil {
		return vmcheck.MachineCheck{}, err
	}
	if !m.RemovedAt.IsZero() {
		return vmcheck.MachineCheck{}, ErrNotFound
	}
	s.TrackJoin(machineID, "check")
	return s.joinChecks().Start(machineID), nil
}

// JoinCheck reads one check.
func (s *Service) JoinCheck(id string) (vmcheck.MachineCheck, error) {
	c, ok := s.joinChecks().Get(id)
	if !ok {
		return vmcheck.MachineCheck{}, ErrNotFound
	}
	return c, nil
}

// RetryJoinCheck runs a check again (Check again).
func (s *Service) RetryJoinCheck(id string) (vmcheck.MachineCheck, error) {
	c, ok := s.joinChecks().Retry(id)
	if !ok {
		return vmcheck.MachineCheck{}, ErrNotFound
	}
	return c, nil
}

// checkProbes are the steps of a machine's check: the agent is connected, the
// machine said what it can run, then (when port T8 wired it) a real GitHub job.
func (s *Service) checkProbes(machineID string) ([]vmcheck.Probe, vmcheck.CheckJob) {
	machine := func(ctx context.Context) (Machine, error) {
		m, err := s.o.Repo.GetMachine(ctx, machineID)
		if err == nil && !m.RemovedAt.IsZero() {
			err = errors.New("the machine was removed from the pool")
		}
		return m, err
	}
	probes := []vmcheck.Probe{
		{Name: "The agent is connected", Run: func(ctx context.Context) (bool, string, error) {
			m, err := machine(ctx)
			if err != nil {
				return false, "", err
			}
			return m.Online, "", nil
		}, Late: "The agent did not connect to the controller within 60 seconds. Check that the machine is on and can reach the controller, then check again."},
		{Name: "The machine can run jobs", Run: func(ctx context.Context) (bool, string, error) {
			m, err := machine(ctx)
			if err != nil {
				return false, "", err
			}
			var names []string
			for _, b := range m.Backends {
				if b.Usable {
					names = append(names, b.Name)
				}
			}
			if len(names) > 0 {
				return true, strings.Join(names, ", "), nil
			}
			return s.Engine(machineID).Usable, "", nil
		}, Late: "The machine did not say what it can run within 60 seconds. Check that Get ready finished, then check again."},
	}
	s.port.mu.Lock()
	jobs := s.port.jobs
	s.port.mu.Unlock()
	if jobs == nil {
		return probes, vmcheck.CheckJob{}
	}
	started := false
	probes = append(probes, vmcheck.Probe{Name: "A real GitHub job ran on the machine", Wait: 5 * time.Minute, Run: func(ctx context.Context) (bool, string, error) {
		if !started {
			if err := jobs.Start(ctx, machineID); err != nil {
				return false, "", err
			}
			started = true
		}
		return jobs.Poll(ctx, machineID)
	}})
	return probes, jobs.Job()
}

// ensureJoinLoop starts the background loop that moves tracked joins on.
func (s *Service) ensureJoinLoop() {
	s.port.mu.Lock()
	defer s.port.mu.Unlock()
	if s.port.loop {
		return
	}
	s.port.loop = true
	poll := s.port.poll
	if poll <= 0 {
		poll = 5 * time.Second
	}
	go s.joinLoop(poll)
}

// joinLoop runs while some tracked join is not ready, with no page open: a
// used join code makes its machine tracked; a joined machine starts Get ready;
// a machine whose Get ready is ready starts its Check.
func (s *Service) joinLoop(poll time.Duration) {
	t := time.NewTicker(poll)
	defer t.Stop()
	for {
		ctx, cancel := context.WithTimeout(context.Background(), poll*4)
		busy := s.advanceJoins(ctx)
		cancel()
		if !busy {
			s.port.mu.Lock()
			s.port.loop = false
			s.port.mu.Unlock()
			return
		}
		<-t.C
	}
}

// advanceJoins makes one pass; it answers whether any join is still going on.
func (s *Service) advanceJoins(ctx context.Context) bool {
	s.port.mu.Lock()
	codes := make(map[string]string, len(s.port.codes))
	for id, via := range s.port.codes {
		codes[id] = via
	}
	tracked := make([]string, 0, len(s.port.tracked))
	for id := range s.port.tracked {
		tracked = append(tracked, id)
	}
	js := s.port.setups
	s.port.mu.Unlock()
	busy := false
	now := s.now()
	for id, via := range codes {
		c, err := s.o.Repo.GetJoinCode(ctx, id)
		switch {
		case err != nil && !errors.Is(err, ErrNotFound):
			busy = true
		case err == nil && c.MachineID != "" && !s.machineInserted(ctx, c.MachineID) && now.Sub(c.UsedAt) < joinInsertGrace:
			// Join marks the code used before it inserts the machine: wait for the record, or the loop would end first.
			busy = true
		case err == nil && c.MachineID != "":
			s.port.mu.Lock()
			delete(s.port.codes, id)
			s.port.mu.Unlock()
			s.TrackJoin(c.MachineID, via)
			tracked = append(tracked, c.MachineID)
		case err == nil && c.State(now) == CodeWaiting:
			busy = true
		default:
			s.port.mu.Lock()
			delete(s.port.codes, id)
			s.port.mu.Unlock()
		}
	}
	for _, id := range tracked {
		m, err := s.o.Repo.GetMachine(ctx, id)
		if err != nil || !m.RemovedAt.IsZero() {
			continue
		}
		st := s.JoinStatusOf(ctx, m)
		if st.State == JoinReady {
			continue
		}
		busy = true
		if st.State != JoinJoining || !m.Online {
			continue
		}
		if _, ok := s.joinChecks().Newest(id); ok {
			continue
		}
		if js != nil && !s.setupDone(ctx, js, id) {
			continue
		}
		s.joinChecks().Start(id)
	}
	return busy
}

// joinInsertGrace is how long a used code may wait for its machine record before the loop gives up on it.
const joinInsertGrace = time.Minute

// machineInserted answers whether the machine record of a used join code exists.
func (s *Service) machineInserted(ctx context.Context, id string) bool {
	_, err := s.o.Repo.GetMachine(ctx, id)
	return !errors.Is(err, ErrNotFound)
}

// setupDone answers whether Get ready let the check start. The loop starts Get
// ready once; when that start fails, the check goes on and names the problem.
func (s *Service) setupDone(ctx context.Context, js JoinSetups, id string) bool {
	if su, ok := js.NewestSetup(ctx, id); ok {
		return su.Phase == SetupReady || su.Phase == SetupSkipped
	}
	s.port.mu.Lock()
	tried := s.port.tried[id]
	if s.port.tried == nil {
		s.port.tried = map[string]bool{}
	}
	s.port.tried[id] = true
	s.port.mu.Unlock()
	if tried {
		return true
	}
	// When Get ready cannot start (the agent is busy or unreachable), the check
	// goes on and its failed row names the problem.
	_, err := js.StartJoinSetup(ctx, id)
	return err != nil
}

// joinErr is a join refusal with a reason the console shows (SSH sign-in).
type joinErr struct {
	reason, msg string
}

func (e *joinErr) Error() string { return e.msg }

// Unwrap keeps a refusal a bad request for callers that know no reasons.
func (e *joinErr) Unwrap() error { return ErrInvalid }

// RefusalReason answers the reason code of a join refusal, such as
// root_password_refused (LOOK421 N12); ok is false for any other error.
func RefusalReason(err error) (reason, message string, ok bool) {
	var je *joinErr
	if errors.As(err, &je) {
		return je.reason, je.msg, true
	}
	return "", "", false
}

// ReasonRootPasswordRefused: the machine's SSH refuses root sign-in (an LXC
// container's default); a key file for another user or a join link works.
const ReasonRootPasswordRefused = "root_password_refused"

// rootRefused turns an SSH authentication failure as root into its reason.
func rootRefused(user string, err error) error {
	if user != "root" || err == nil || !strings.Contains(err.Error(), "unable to authenticate") {
		return nil
	}
	return &joinErr{reason: ReasonRootPasswordRefused, msg: "Root sign-in is off on this machine. Use a key file for another user, or make a link."}
}

// ReasonMachineIsContainer: the machine is a container, not a machine or VM (CRSP825). The join stops at sign-in,
// before anything is installed.
const ReasonMachineIsContainer = "machine_is_container"

// containerTypes are what systemd-detect-virt --container prints for a container. WSL is not one: it is a full Linux.
var containerTypes = map[string]bool{
	"lxc": true, "lxc-libvirt": true, "openvz": true, "systemd-nspawn": true, "docker": true, "podman": true,
	"rkt": true, "pouch": true,
}

// containerStop is the refusal for a container found after sign-in.
func containerStop(host string) error {
	return &joinErr{reason: ReasonMachineIsContainer, msg: host + " is a container, not a machine. crsp needs a full machine or VM. Nothing was installed. Go back to Find: it is now on Found but not valid."}
}

// containerType reads the first line of systemd-detect-virt --container; empty when the machine is no container.
func containerType(out string) string {
	line, _, _ := strings.Cut(strings.TrimSpace(out), "\n")
	line = strings.ToLower(strings.TrimSpace(line))
	if containerTypes[line] {
		return line
	}
	return ""
}
