package agent

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"log/slog"
	"math"
	"os"
	"slices"
	"strings"
	"sync"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend/container"
	agentv1 "github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/gen/agent/v1"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/load"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/machines"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/poolsize"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runners"
)

// The consent keeper (machines R5.105, CRSP976). It works out a new WSL cap,
// proposes it, and applies it only with the owner's approval of exactly those
// values, once, and only while the machine is idle.

const (
	// wslStable is how long a new figure must hold before it is proposed.
	wslStable = 24 * time.Hour
	// wslStepGiB is the smallest change worth a restart of WSL.
	wslStepGiB = 2
	// wslComeBack is how long WSL has to come back with the new cap.
	wslComeBack = 10 * time.Minute
	// wslReclaimGradual gives cached memory back to Windows bit by bit.
	wslReclaimGradual = "gradual"
)

// WSLFacts are the measured figures a proposal comes from.
type WSLFacts struct {
	TotalBytes      uint64
	GuestTotalBytes uint64
	LogicalCPUs     int
	Host, WSL       load.HostUseStats
}

// WSLKeeper holds the proposal and the restart that is under way. Every field is
// set by the caller, so tests run with fakes.
type WSLKeeper struct {
	OS    WSLCapOS
	Gate  *Gate
	Sys   Sys
	Facts func() WSLFacts
	// Path keeps the state over a restart of the agent; "" keeps it in memory.
	Path string
	Now  func() time.Time
	Log  *slog.Logger

	mu     sync.Mutex
	loaded bool
	st     wslKept
}

type wslProposal struct {
	ID                                  string
	MemoryGiB, Processors               int
	CurrentMemoryGiB, CurrentProcessors int
	Reclaim, CurrentReclaim             string
	PeakGiB, HostP95GiB                 float64
	Censored                            bool
}

type wslRestart struct {
	MemoryGiB, Processors int
	Since                 time.Time
	Old                   string
	Existed               bool
}

type wslKept struct {
	Proposal  *wslProposal `json:",omitempty"`
	Candidate *wslProposal `json:",omitempty"`
	Since     time.Time
	Used      []string    `json:",omitempty"`
	Restart   *wslRestart `json:",omitempty"`
	Failed    string      `json:",omitempty"`
}

// Step moves the change on and answers the report. base is the cap the file
// holds (nil when it sets none); engine says Linux jobs run in WSL 2 now.
func (k *WSLKeeper) Step(set machines.Settings, base *agentv1.WslCapReport, engine bool) *agentv1.WslCapReport {
	k.mu.Lock()
	defer k.mu.Unlock()
	k.load()
	if k.st.Restart != nil {
		k.readBack()
		if r := k.st.Restart; r != nil {
			return restartingReport(r)
		}
	}
	if !engine {
		return base
	}
	text, exists, err := k.OS.ReadConfig()
	if err != nil {
		k.Log.Warn("the WSL cap could not be read", "err", err)
		return base
	}
	state := k.propose(set, text, exists)
	detail := ""
	if p := k.st.Proposal; p != nil {
		state = machines.WSLCapProposed
		if a := set.WSLApproval; k.approves(a, p) {
			var ran bool
			if ran, detail = k.apply(a, p, text, exists); ran {
				return restartingReport(k.st.Restart)
			} else if k.st.Failed == "" {
				state = machines.WSLCapApprovedWaiting
			}
		}
	}
	if k.st.Failed != "" {
		state, detail = machines.WSLCapFailed, k.st.Failed
	}
	mem, procs := appliedOf(text)
	if mem <= 0 && state == machines.WSLCapApplied {
		return nil
	}
	r := &agentv1.WslCapReport{
		State: state, Detail: detail,
		DesiredMemoryGib: int32(mem), DesiredProcessors: int32(procs), //nolint:gosec // small
		AppliedMemoryGib: int32(mem), AppliedProcessors: int32(procs), //nolint:gosec // small
		RunningLinuxJobs: int32(k.OS.RunningLinuxJobs()), //nolint:gosec // small
	}
	if p := k.st.Proposal; p != nil {
		_, others, _ := k.containers()
		r.Proposal = &agentv1.WslCapProposal{
			ProposalId: p.ID, MemoryGib: int32(p.MemoryGiB), Processors: int32(p.Processors), //nolint:gosec // small
			CurrentMemoryGib: int32(p.CurrentMemoryGiB), CurrentProcessors: int32(p.CurrentProcessors), //nolint:gosec // small
			Reclaim: p.Reclaim, CurrentReclaim: p.CurrentReclaim, Containers: others,
			PeakGib: p.PeakGiB, HostP95Gib: p.HostP95GiB, Censored: p.Censored,
		}
	}
	return r
}

// restartingReport names the values WSL is restarting for.
func restartingReport(r *wslRestart) *agentv1.WslCapReport {
	return &agentv1.WslCapReport{State: machines.WSLCapRestarting,
		DesiredMemoryGib: int32(r.MemoryGiB), DesiredProcessors: int32(r.Processors)} //nolint:gosec // small
}

func (k *WSLKeeper) approves(a *machines.WSLApproval, p *wslProposal) bool {
	return a != nil && a.ID != "" && a.ProposalID == p.ID && a.MemoryGiB == p.MemoryGiB &&
		a.Processors == p.Processors && a.Reclaim == p.Reclaim && k.Now().Before(a.Expires) &&
		!slices.Contains(k.st.Used, a.ID)
}

// apply runs one approved change. ran is true when WSL is restarting; otherwise
// detail says why it waits, or k.st.Failed why it failed.
func (k *WSLKeeper) apply(a *machines.WSLApproval, p *wslProposal, text string, exists bool) (ran bool, detail string) {
	const waits = "It waits until no job runs and no WSL window is open."
	k.st.Failed = ""
	if !k.Gate.HoldForWSL(wslComeBack) {
		return false, waits
	}
	guard := guardedWSL{WSLCapOS: k.OS, k: k}
	if err := wslFree(guard); err != nil {
		k.Gate.ReleaseWSL()
		return false, waits
	}
	// Saved before anything changes: an approval is used once, and an agent that
	// dies now still knows what to put back.
	k.st.Used = append(k.st.Used, a.ID)
	k.st.Restart = &wslRestart{MemoryGiB: p.MemoryGiB, Processors: p.Processors, Since: k.Now(), Old: text, Existed: exists}
	if err := k.save(); err != nil {
		k.st.Used, k.st.Restart = k.st.Used[:len(k.st.Used)-1], nil
		k.Gate.ReleaseWSL()
		k.st.Failed = "The change could not be saved, so nothing was changed: " + err.Error()
		return false, ""
	}
	err := ApplyWSLCap(guard, WSLApproval{ApprovedBy: a.ApprovedBy, MemoryGiB: a.MemoryGiB, Processors: a.Processors, Reclaim: a.Reclaim})
	if err == nil {
		k.st.Proposal, k.st.Candidate = nil, nil
		k.persist()
		return true, ""
	}
	k.st.Restart = nil
	k.Gate.ReleaseWSL()
	switch {
	case errors.Is(err, ErrWSLInUse):
		k.st.Used = k.st.Used[:len(k.st.Used)-1]
		detail = waits
	case errors.Is(err, errWSLRestart):
		k.st.Failed = err.Error()
		if rerr := undoWSLCap(k.OS, text, exists); rerr != nil {
			k.st.Failed += "; the old file could not be put back: " + rerr.Error()
		} else {
			k.st.Failed += "; the old file was put back"
		}
	default:
		k.st.Failed = err.Error()
	}
	k.persist()
	return false, detail
}

// readBack looks at WSL after the restart: it must run with the new cap and
// Docker must answer, or the old file comes back.
func (k *WSLKeeper) readBack() {
	r := k.st.Restart
	if k.cameBack(r) {
		k.st.Restart, k.st.Failed = nil, ""
	} else if k.Now().Sub(r.Since) < wslComeBack {
		k.Gate.HoldForWSL(wslComeBack - k.Now().Sub(r.Since))
		return
	} else {
		k.st.Restart = nil
		k.st.Failed = "WSL did not come back with the new cap in 10 minutes"
		if err := undoWSLCap(k.OS, r.Old, r.Existed); err != nil {
			k.st.Failed += "; the old file could not be put back: " + err.Error()
		} else {
			k.st.Failed += "; the old file was put back"
		}
	}
	k.Gate.ReleaseWSL()
	k.persist()
}

func (k *WSLKeeper) cameBack(r *wslRestart) bool {
	res, ok := k.Sys.Run(load.WSLMemoryArgs)
	if !ok || res.Code != 0 {
		return false
	}
	g, ok := load.ParseGuestMemory(res.Out)
	want := float64(r.MemoryGiB) * (1 << 30)
	if !ok || float64(g.TotalBytes) < 0.9*want || float64(g.TotalBytes) > 1.02*want {
		return false
	}
	res, ok = k.Sys.Run([]string{"wsl", "-e", "nproc"})
	if !ok || res.Code != 0 || strings.TrimSpace(res.Out) != fmt.Sprint(r.Processors) {
		return false
	}
	res, ok = k.Sys.Run([]string{"docker", "version", "--format", "{{.Server.Version}}"})
	return ok && res.Code == 0
}

// propose updates the proposal and answers the state there is without one.
func (k *WSLKeeper) propose(set machines.Settings, text string, exists bool) string {
	f := k.Facts()
	mem, procs := appliedOf(text)
	if mem <= 0 && f.GuestTotalBytes > 0 {
		mem = int(math.Round(float64(f.GuestTotalBytes) / (1 << 30)))
	}
	if procs <= 0 {
		procs = f.LogicalCPUs
	}
	if mem <= 0 {
		return machines.WSLCapMeasuring
	}
	var current int64
	if exists {
		current = poolsize.ParseWSLConfig(text).MemoryBytes
	}
	if current <= 0 {
		current = int64(f.GuestTotalBytes) //nolint:gosec // RAM size
	}
	adv := poolsize.AdviseWSLCap(poolsize.WSLCapInput{
		TotalBytes: int64(f.TotalBytes), HostP95Bytes: f.Host.P95Bytes, PeakBytes: f.WSL.PeakBytes, //nolint:gosec // RAM size
		Ready: f.Host.Ready && f.WSL.Ready, LargestJobBytes: int64(runners.DefaultJobMemoryMB) << 20,
		CurrentBytes: current, Killed: f.WSL.Killed, SharePct: set.BudgetMemoryPct,
	})
	switch adv.State {
	case poolsize.WSLCapMeasuring:
		return machines.WSLCapMeasuring
	case poolsize.WSLCapNoRoom:
		k.st.Proposal, k.st.Candidate = nil, nil
		k.persist()
		return machines.WSLCapNoRoom
	}
	want := wslProposal{
		MemoryGiB: int(adv.CapGiB), Processors: f.LogicalCPUs, CurrentMemoryGiB: mem, CurrentProcessors: procs,
		CurrentReclaim: WSLReclaim(text), PeakGiB: adv.PeakGiB, HostP95GiB: adv.HostP95GiB, Censored: adv.Censored,
	}
	if pct := set.BudgetCPUPct; pct > 0 && pct < 100 {
		want.Processors = max(2, f.LogicalCPUs*pct/100)
	}
	if want.Processors <= 0 {
		want.Processors = procs
	}
	if want.CurrentReclaim == "" {
		want.Reclaim = wslReclaimGradual
	}
	want.ID = want.id()
	near := func(a, b *wslProposal) bool {
		return a != nil && abs(a.MemoryGiB-b.MemoryGiB) < wslStepGiB && a.Processors == b.Processors &&
			a.CurrentMemoryGiB == b.CurrentMemoryGiB && a.CurrentProcessors == b.CurrentProcessors && a.CurrentReclaim == b.CurrentReclaim
	}
	switch {
	case abs(want.MemoryGiB-mem) < wslStepGiB && want.Processors == procs:
		k.st.Proposal, k.st.Candidate = nil, nil
	case near(k.st.Proposal, &want):
		k.st.Candidate = nil
	case !near(k.st.Candidate, &want):
		k.st.Candidate, k.st.Since = &want, k.Now()
		// A proposal about another file is about nothing now.
		if p := k.st.Proposal; p != nil && (p.CurrentMemoryGiB != mem || p.CurrentProcessors != procs) {
			k.st.Proposal = nil
		}
	case k.Now().Sub(k.st.Since) >= wslStable:
		k.st.Proposal, k.st.Candidate, k.st.Failed = k.st.Candidate, nil, ""
	}
	k.persist()
	return machines.WSLCapApplied
}

func (p *wslProposal) id() string {
	h := sha256.Sum256(fmt.Appendf(nil, "%d|%d|%d|%d|%s|%s", p.MemoryGiB, p.Processors, p.CurrentMemoryGiB, p.CurrentProcessors, p.Reclaim, p.CurrentReclaim))
	return hex.EncodeToString(h[:8])
}

func abs(n int) int { return max(n, -n) }

// containers looks at what runs in Docker: busy when a crsp container has a job,
// others are the names of the containers that are not crsp's.
func (k *WSLKeeper) containers() (busy bool, others []string, err error) {
	res, ok := k.Sys.Run([]string{"docker", "ps", "--format", "{{.Names}}"})
	if !ok {
		return false, nil, nil // no Docker command
	}
	if res.Code != 0 {
		return false, nil, errors.New("docker cannot be read")
	}
	for _, n := range strings.Fields(res.Out) {
		switch {
		case strings.HasPrefix(n, container.DockerJobPrefix), strings.HasPrefix(n, container.DockerDaemonPrefix):
			busy = true
		case strings.HasPrefix(n, "crsp-pool-"):
			// A runner that starts a job has its folder here before the gate hears of it.
			r, ok := k.Sys.Run([]string{"docker", "exec", n, "sh", "-c", "ls -A /home/runner/jobs 2>/dev/null"})
			if !ok || r.Code > 2 || strings.TrimSpace(r.Out) != "" {
				busy = true
			}
		case !strings.HasPrefix(n, "crsp-"):
			others = append(others, n)
		}
	}
	return busy, others, nil
}

// guardedWSL counts a job that knocked at the gate, or that a crsp container
// holds, as a running Linux job.
type guardedWSL struct {
	WSLCapOS
	k *WSLKeeper
}

func (g guardedWSL) RunningLinuxJobs() int {
	n := g.WSLCapOS.RunningLinuxJobs()
	busy, _, err := g.k.containers()
	if busy || err != nil || g.k.Gate.WSLKnocked() {
		n++
	}
	return n
}

func (k *WSLKeeper) load() {
	if k.loaded {
		return
	}
	k.loaded = true
	if k.Path == "" {
		return
	}
	b, err := os.ReadFile(k.Path)
	if err == nil {
		err = json.Unmarshal(b, &k.st)
	}
	if err != nil && !errors.Is(err, os.ErrNotExist) {
		k.Log.Warn("the saved WSL proposal could not be read", "err", err)
	}
}

func (k *WSLKeeper) save() error {
	if k.Path == "" {
		return nil
	}
	if len(k.st.Used) > 20 {
		k.st.Used = k.st.Used[len(k.st.Used)-20:]
	}
	b, err := json.Marshal(k.st)
	if err != nil {
		return err
	}
	return AtomicWriteFile(k.Path, b)
}

func (k *WSLKeeper) persist() {
	if err := k.save(); err != nil {
		k.Log.Warn("the WSL proposal could not be saved", "err", err)
	}
}
