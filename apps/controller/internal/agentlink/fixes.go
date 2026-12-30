package agentlink

import (
	"context"
	"errors"
	"net"
	"time"

	agentv1 "github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/gen/agent/v1"
)

// Doctor fix actions on an agent (CRSP609). Each call sends one fixed message
// and waits for the agent's FixResult. The controller never sends a command
// line, a path or free text: only the machine, the fixed enums, and for a peer
// reconnect the target's stored addresses.

// Waits of the fix actions.
const (
	StartEngineTimeout = 3 * time.Minute
	CleanDiskTimeout   = 30 * time.Minute
	// FixContainerDNSTimeout covers the probes of a broken resolver (20 s a name) and the new container.
	FixContainerDNSTimeout = 10 * time.Minute
	// RestartRunnerServicesTimeout covers a stop (bounded) and a start for each service in an old limit (CRSP832).
	RestartRunnerServicesTimeout = 10 * time.Minute
	// ReconnectTimeout covers the peer's own wait for the host (at most 10 minutes) plus the restart.
	ReconnectTimeout = 12 * time.Minute
)

// Errors of the fix actions.
var (
	ErrAgentCannotFixEngine = errors.New("the agent of this machine cannot start the engine or clean the disk yet, update it")
	ErrAgentCannotBePeer    = errors.New("the agent of this machine cannot wake another machine yet, update it")
)

// FixOutcome is the agent's answer to a fix action.
type FixOutcome struct {
	// Done is the agent did what was asked.
	Done bool
	// NotSupported is the agent cannot do it on this machine; Reason says why and
	// the Doctor shows the manual steps.
	NotSupported bool
	Reason       string
	BytesFreed   int64
	// PeerReconnect only.
	WakeSent, HostAnswered, AgentRestarted bool
}

func outcomeOf(r *agentv1.FixResult) FixOutcome {
	return FixOutcome{
		Done: r.GetOutcome() == "done", NotSupported: r.GetOutcome() == "not_supported", Reason: r.GetReason(),
		BytesFreed: r.GetBytesFreed(), WakeSent: r.GetWakeSent(), HostAnswered: r.GetHostAnswered(), AgentRestarted: r.GetAgentRestarted(),
	}
}

// CanFixEngine says the machine's agent understands StartEngine and CleanDisk.
func (l *Link) CanFixEngine(machineID string) bool {
	rep, ok := l.Reports()[machineID]
	return ok && rep.GetEngineActions()
}

// CanFixContainerDNS says the machine's agent understands FixContainerDns (CRSP719).
func (l *Link) CanFixContainerDNS(machineID string) bool {
	rep, ok := l.Reports()[machineID]
	return ok && rep.GetContainerDnsFix()
}

// ErrAgentCannotFixDNS: the agent is older than the fix.
var ErrAgentCannotFixDNS = errors.New("the agent of this machine cannot fix container DNS yet, update it")

// FixContainerDNS asks the agent to make its pool containers again with working DNS.
func (l *Link) FixContainerDNS(ctx context.Context, machineID string) (FixOutcome, error) {
	if !l.CanFixContainerDNS(machineID) {
		return FixOutcome{}, ErrAgentCannotFixDNS
	}
	return l.fixCall(ctx, machineID, FixContainerDNSTimeout, func(id string) *agentv1.SessionResponse {
		return &agentv1.SessionResponse{Message: &agentv1.SessionResponse_FixContainerDns{FixContainerDns: &agentv1.FixContainerDns{CommandId: id}}}
	})
}

// CanRestartRunnerServices says the machine's agent understands RestartRunnerServices (CRSP832).
func (l *Link) CanRestartRunnerServices(machineID string) bool {
	rep, ok := l.Reports()[machineID]
	return ok && rep.GetRunnerRestartFix()
}

// ErrAgentCannotRestartServices: the agent is older than the fix.
var ErrAgentCannotRestartServices = errors.New("the agent of this machine cannot restart runner services yet, update it")

// RestartRunnerServices asks the agent to restart its runner services that stand in an old Windows job.
func (l *Link) RestartRunnerServices(ctx context.Context, machineID string) (FixOutcome, error) {
	if !l.CanRestartRunnerServices(machineID) {
		return FixOutcome{}, ErrAgentCannotRestartServices
	}
	return l.fixCall(ctx, machineID, RestartRunnerServicesTimeout, func(id string) *agentv1.SessionResponse {
		return &agentv1.SessionResponse{Message: &agentv1.SessionResponse_RestartRunnerServices{RestartRunnerServices: &agentv1.RestartRunnerServices{CommandId: id}}}
	})
}

// CanBePeer says the machine's agent understands PeerReconnect.
func (l *Link) CanBePeer(machineID string) bool {
	rep, ok := l.Reports()[machineID]
	return ok && rep.GetPeerActions()
}

// StartEngine asks the agent to start its container engine.
func (l *Link) StartEngine(ctx context.Context, machineID string) (FixOutcome, error) {
	if !l.CanFixEngine(machineID) {
		return FixOutcome{}, ErrAgentCannotFixEngine
	}
	return l.fixCall(ctx, machineID, StartEngineTimeout, func(id string) *agentv1.SessionResponse {
		return &agentv1.SessionResponse{Message: &agentv1.SessionResponse_StartEngine{StartEngine: &agentv1.StartEngine{CommandId: id}}}
	})
}

// CleanDisk asks the agent to free disk space. No targets means all three.
func (l *Link) CleanDisk(ctx context.Context, machineID string, targets ...agentv1.CleanTarget) (FixOutcome, error) {
	if !l.CanFixEngine(machineID) {
		return FixOutcome{}, ErrAgentCannotFixEngine
	}
	return l.fixCall(ctx, machineID, CleanDiskTimeout, func(id string) *agentv1.SessionResponse {
		return &agentv1.SessionResponse{Message: &agentv1.SessionResponse_CleanDisk{CleanDisk: &agentv1.CleanDisk{CommandId: id, Targets: targets}}}
	})
}

// PeerReconnect asks the agent of peerID to wake targetID (and restart its agent
// service when an admin approved that on the peer).
func (l *Link) PeerReconnect(ctx context.Context, peerID, targetID, mac, ip string) (FixOutcome, error) {
	if !l.CanBePeer(peerID) {
		return FixOutcome{}, ErrAgentCannotBePeer
	}
	return l.fixCall(ctx, peerID, ReconnectTimeout, func(id string) *agentv1.SessionResponse {
		return &agentv1.SessionResponse{Message: &agentv1.SessionResponse_PeerReconnect{PeerReconnect: &agentv1.PeerReconnect{
			CommandId: id, TargetMachineId: targetID, Mac: mac, Ip: ip,
		}}}
	})
}

// PeerCanRestart says peerID has a pre-approved restart path for targetID.
func (l *Link) PeerCanRestart(peerID, targetID string) bool {
	rep, ok := l.Reports()[peerID]
	if !ok {
		return false
	}
	for _, t := range rep.GetPeerRestartTargets() {
		if t == targetID {
			return true
		}
	}
	return false
}

// SameNetwork says two private IPv4 addresses share a /24, the test for "on the
// same network" when choosing a peer.
func SameNetwork(a, b string) bool {
	x, y := net.ParseIP(a).To4(), net.ParseIP(b).To4()
	return x != nil && y != nil && x[0] == y[0] && x[1] == y[1] && x[2] == y[2]
}

// pendingFixCall is a fix message sent to one machine; only that machine may answer it.
type pendingFixCall struct {
	machineID string
	ch        chan *agentv1.FixResult
}

// onFixResult hands the answer to the waiting call only when it comes from the machine the
// command was sent to: another machine's agent never answers for it (CRSP619, guard 5).
func (l *Link) onFixResult(machineID string, r *agentv1.FixResult) {
	l.mu.Lock()
	p, ok := l.pendingFix[r.GetCommandId()]
	l.mu.Unlock()
	if !ok || p.machineID != machineID {
		return
	}
	select {
	case p.ch <- r:
	default:
	}
}

func (l *Link) fixCall(ctx context.Context, machineID string, wait time.Duration, build func(id string) *agentv1.SessionResponse) (FixOutcome, error) {
	id := newCommandID()
	ch := make(chan *agentv1.FixResult, 1)
	l.mu.Lock()
	if l.pendingFix == nil {
		l.pendingFix = map[string]pendingFixCall{}
	}
	l.pendingFix[id] = pendingFixCall{machineID: machineID, ch: ch}
	l.mu.Unlock()
	defer func() { l.mu.Lock(); delete(l.pendingFix, id); l.mu.Unlock() }()
	if err := l.Sender.Send(machineID, build(id)); err != nil {
		return FixOutcome{}, errors.New("the machine's agent is not connected: " + err.Error())
	}
	t := time.NewTimer(wait)
	defer t.Stop()
	select {
	case r := <-ch:
		return outcomeOf(r), nil
	case <-t.C:
		return FixOutcome{}, ErrNoAnswer
	case <-ctx.Done():
		return FixOutcome{}, ctx.Err()
	}
}
