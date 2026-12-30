package machines

import (
	"context"
	"strings"
	"time"

	agentv1 "github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/gen/agent/v1"
)

// Engine is the container engine of a machine as its agent last reported it
// (machines R5.18, runners R5.47). The zero value is "nothing reported".
type Engine struct {
	Reported bool
	Kind     string // docker-desktop, docker-wsl2-windows-cli, docker-wsl2-wsl, docker-native or none
	Usable   bool
	Version  string
	Reason   string
	// ContainerOS is the OS the engine's containers run: linux or windows.
	// Empty when the engine does not answer or an older agent did not say.
	ContainerOS string
}

// RunsLinuxContainers is true when the engine answers and runs Linux
// containers, which is what a Linux runner needs on a Windows machine.
func (e Engine) RunsLinuxContainers() bool {
	return e.Reported && e.Usable && e.ContainerOS == "linux"
}

// HandleMachineReport records the engine of a MachineReport. The rest of the
// report (KVM, images) stays with the agent link and the doctor. A change
// reaches the console through the usual notification.
func (s *Service) HandleMachineReport(machineID string, r *agentv1.MachineReport) {
	s.mu.Lock()
	if s.reportSeq == nil {
		s.reportSeq = map[string]int{}
	}
	s.reportSeq[machineID]++
	s.mu.Unlock()
	s.HandleDockerDisk(machineID, r.GetDockerDisk())
	s.HandleRunnerServices(machineID, r.GetRunnerServices())
	e := r.GetEngine()
	if e == nil {
		return
	}
	next := Engine{Reported: true, Kind: e.GetKind(), Usable: e.GetUsable(), Version: e.GetVersion(), Reason: e.GetReason(),
		ContainerOS: strings.ToLower(strings.TrimSpace(e.GetContainerOs()))}
	if next.ContainerOS != "linux" && next.ContainerOS != "windows" {
		next.ContainerOS = ""
	}
	s.mu.Lock()
	old, had := s.engines[machineID]
	s.engines[machineID] = next
	s.mu.Unlock()
	if !had || old != next {
		s.notifyMachine(machineID)
	}
}

// Engine returns the newest engine report of a machine.
func (s *Service) Engine(machineID string) Engine {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.engines[machineID]
}

// ReprobeAll asks every connected machine's agent to read its machine again (Redetect) and waits until each one
// has sent its new machine report or ctx ends, so a Doctor run reads what is true now (CRSP828 a). Best effort:
// a machine that cannot be asked, or does not answer in time, is left as it is. It writes no audit row.
func (s *Service) ReprobeAll(ctx context.Context) {
	ms, err := s.o.Repo.ListMachines(ctx)
	if err != nil {
		return
	}
	before := map[string]int{}
	s.mu.Lock()
	for _, m := range ms {
		before[m.ID] = s.reportSeq[m.ID]
	}
	s.mu.Unlock()
	asked := []string{}
	for _, m := range ms {
		if !m.RemovedAt.IsZero() || !s.sessions.Connected(m.ID) {
			continue
		}
		if err := s.sessions.send(m.ID, &agentv1.SessionResponse{Message: &agentv1.SessionResponse_Redetect{Redetect: &agentv1.Redetect{CommandId: newID("cmd_")}}}); err == nil {
			asked = append(asked, m.ID)
		}
	}
	for len(asked) > 0 {
		s.mu.Lock()
		pending := 0
		for _, id := range asked {
			if s.reportSeq[id] <= before[id] {
				pending++
			}
		}
		s.mu.Unlock()
		if pending == 0 {
			return
		}
		select {
		case <-ctx.Done():
			return
		case <-time.After(50 * time.Millisecond):
		}
	}
}
