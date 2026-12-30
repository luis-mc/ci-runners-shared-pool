package main

// The agent-side Doctor fixes (CRSP619): Start Docker, Clean up now and Reconnect through another
// machine. The controller sends one fixed message per action; the only things it adds are the
// machine, and for a reconnect the stored addresses of the target and a peer crsp picks itself.

import (
	"context"
	"errors"
	"fmt"
	"sort"
	"sync"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/agent"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/agentlink"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/doctor/fixes"
	agentv1 "github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/gen/agent/v1"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/machines"
)

// fixLink is the part of the agent link the fixes use. *agentlink.Link implements it.
type fixLink interface {
	StartEngine(ctx context.Context, machineID string) (agentlink.FixOutcome, error)
	CleanDisk(ctx context.Context, machineID string, targets ...agentv1.CleanTarget) (agentlink.FixOutcome, error)
	PeerReconnect(ctx context.Context, peerID, targetID, mac, ip string) (agentlink.FixOutcome, error)
	CanFixEngine(machineID string) bool
	CanFixContainerDNS(machineID string) bool
	FixContainerDNS(ctx context.Context, machineID string) (agentlink.FixOutcome, error)
	CanRestartRunnerServices(machineID string) bool
	RestartRunnerServices(ctx context.Context, machineID string) (agentlink.FixOutcome, error)
	CanBePeer(machineID string) bool
	PeerCanRestart(peerID, targetID string) bool
}

// fixMachines reads the machines of this pool. *machines.Service implements it.
type fixMachines interface {
	Get(ctx context.Context, id string) (machines.View, error)
	List(ctx context.Context) ([]machines.View, error)
}

var _ fixLink = (*agentlink.Link)(nil)

// ErrFixBusy: another fix already runs on that machine, as the target or as the peer.
var errFixBusy = fmt.Errorf("%w: another fix is running on that machine", fixes.ErrBusy)

// agentFixes implements agentFixActions over the agent link.
type agentFixes struct {
	link     fixLink
	machines fixMachines

	mu   sync.Mutex
	busy map[string]bool
}

var _ agentFixActions = (*agentFixes)(nil)

// claim marks the machines busy, all or none (guard 4: one running fix per machine).
func (a *agentFixes) claim(ids ...string) (release func(), err error) {
	a.mu.Lock()
	defer a.mu.Unlock()
	if a.busy == nil {
		a.busy = map[string]bool{}
	}
	for _, id := range ids {
		if a.busy[id] {
			return nil, errFixBusy
		}
	}
	for _, id := range ids {
		a.busy[id] = true
	}
	return func() {
		a.mu.Lock()
		for _, id := range ids {
			delete(a.busy, id)
		}
		a.mu.Unlock()
	}, nil
}

// outcome turns the agent's answer into an error; nil means it did the work.
func outcome(o agentlink.FixOutcome, err error) error {
	switch {
	case errors.Is(err, agentlink.ErrAgentCannotFixEngine), errors.Is(err, agentlink.ErrAgentCannotBePeer):
		return fixes.ErrNotSupported
	case err != nil:
		return err
	case o.NotSupported:
		return fixes.ErrNotSupported
	case !o.Done:
		if o.Reason == "" {
			return errors.New("the machine could not do it")
		}
		return errors.New(o.Reason)
	}
	return nil
}

// CanStartEngine is false for Docker Desktop on Windows: the agent runs as a service, Docker Desktop
// in a person's session, and chooseEngineStart on the agent says not_supported there. A machine whose
// report or record is not known keeps the button (the agent still answers not_supported at run time).
func (a *agentFixes) CanStartEngine(machineID string) bool {
	rl, ok := a.link.(interface {
		Reports() map[string]agentlink.Report
	})
	if !ok || a.machines == nil {
		return true
	}
	rep, ok := rl.Reports()[machineID]
	if !ok || rep.MachineReport == nil || rep.GetEngine().GetKind() != "docker-desktop" {
		return true
	}
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	v, err := a.machines.Get(ctx, machineID)
	return err != nil || v.Machine.OS != "windows"
}

func (a *agentFixes) StartEngine(ctx context.Context, _, machineID string) error {
	rel, err := a.claim(machineID)
	if err != nil {
		return err
	}
	defer rel()
	return outcome(a.link.StartEngine(ctx, machineID))
}

// FixContainerDNS makes the pool containers of the machine again with working DNS (CRSP719).
func (a *agentFixes) FixContainerDNS(ctx context.Context, _, machineID string) error {
	rel, err := a.claim(machineID)
	if err != nil {
		return err
	}
	defer rel()
	o, err := a.link.FixContainerDNS(ctx, machineID)
	if errors.Is(err, agentlink.ErrAgentCannotFixDNS) {
		return fixes.ErrNotSupported
	}
	return outcome(o, err)
}

// CanFixContainerDNS says the machine's agent understands the fix.
func (a *agentFixes) CanFixContainerDNS(machineID string) bool {
	return a.link.CanFixContainerDNS(machineID)
}

// RestartRunnerServices starts crsp's runner services of the machine again, the ones in an old Windows job (CRSP832).
func (a *agentFixes) RestartRunnerServices(ctx context.Context, _, machineID string) error {
	rel, err := a.claim(machineID)
	if err != nil {
		return err
	}
	defer rel()
	o, err := a.link.RestartRunnerServices(ctx, machineID)
	if errors.Is(err, agentlink.ErrAgentCannotRestartServices) {
		return fixes.ErrNotSupported
	}
	return outcome(o, err)
}

// CanRestartRunnerServices says the machine's agent understands the fix.
func (a *agentFixes) CanRestartRunnerServices(machineID string) bool {
	return a.link.CanRestartRunnerServices(machineID)
}

func (a *agentFixes) CleanDisk(ctx context.Context, _, machineID string) error {
	rel, err := a.claim(machineID)
	if err != nil {
		return err
	}
	defer rel()
	return outcome(a.link.CleanDisk(ctx, machineID))
}

// ReconnectViaPeer wakes an offline machine through another machine of this pool on the same network.
// The target's hardware and IP addresses are the ones stored for it; the peer is chosen here. The caller
// gives neither (guard 6).
func (a *agentFixes) ReconnectViaPeer(ctx context.Context, _, machineID string) error {
	target, err := a.machines.Get(ctx, machineID)
	if err != nil {
		return err
	}
	all, err := a.machines.List(ctx)
	if err != nil {
		return err
	}
	mac, ip, peer, ok := choosePeer(a.link, target.Machine, machineViews(all))
	if !ok {
		return fixes.ErrNotSupported // no machine to wake it from: the steps by hand
	}
	rel, err := a.claim(machineID, peer)
	if err != nil {
		return err
	}
	defer rel()
	return outcome(a.link.PeerReconnect(ctx, peer, machineID, mac, ip))
}

func machineViews(vs []machines.View) []machines.Machine {
	out := make([]machines.Machine, 0, len(vs))
	for _, v := range vs {
		out = append(out, v.Machine)
	}
	return out
}

// choosePeer picks the machine that wakes target: another machine of this pool (the list is the pool's), not
// removed, online, with an agent that can wake others, and on the same /24 network as the target's stored
// private address. A peer with a pre-approved restart path for the target comes first; then the name decides, so the
// choice is stable. It returns the target's stored hardware and IP address the peer is to use.
func choosePeer(l interface {
	CanBePeer(string) bool
	PeerCanRestart(peerID, targetID string) bool
}, target machines.Machine, pool []machines.Machine) (mac, ip, peerID string, ok bool) {
	var macs, ips []string
	for _, m := range target.Facts.MACAddresses {
		if n, good := agent.NormalizeMAC(m); good {
			macs = append(macs, n)
		}
	}
	for _, p := range target.Facts.IPAddresses {
		if n, good := agent.PrivateIPv4(p); good {
			ips = append(ips, n)
		}
	}
	if len(macs) == 0 || len(ips) == 0 {
		return "", "", "", false
	}
	type cand struct {
		m       machines.Machine
		restart bool
		ip      string
	}
	var cands []cand
	for _, m := range pool {
		if m.ID == target.ID || !m.RemovedAt.IsZero() || !m.Online || !l.CanBePeer(m.ID) {
			continue
		}
		found := false
		for _, mine := range m.Facts.IPAddresses {
			pip, good := agent.PrivateIPv4(mine)
			if !good || found {
				continue
			}
			for _, tip := range ips {
				if agentlink.SameNetwork(pip, tip) {
					found = true
					cands = append(cands, cand{m: m, restart: l.PeerCanRestart(m.ID, target.ID), ip: tip})
					break
				}
			}
		}
	}
	if len(cands) == 0 {
		return "", "", "", false
	}
	sort.Slice(cands, func(i, j int) bool {
		if cands[i].restart != cands[j].restart {
			return cands[i].restart
		}
		if cands[i].m.Name != cands[j].m.Name {
			return cands[i].m.Name < cands[j].m.Name
		}
		return cands[i].m.ID < cands[j].m.ID
	})
	return macs[0], cands[0].ip, cands[0].m.ID, true
}
