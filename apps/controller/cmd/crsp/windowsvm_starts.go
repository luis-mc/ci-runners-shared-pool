package main

import (
	"sync"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend/hypervvm/startstats"
	agentv1 "github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/gen/agent/v1"
)

// vmStarts is the recorder of this agent's Windows VM starts; nil until the VM
// backend is built (CRSP901).
var (
	vmStartsMu sync.Mutex
	vmStarts   *startstats.Recorder
)

func setVMStarts(r *startstats.Recorder) {
	vmStartsMu.Lock()
	vmStarts = r
	vmStartsMu.Unlock()
}

// agentVMStarts is the agent's VMStarts source: the medians of the latest
// starts and the stage times of the latest few, or nil with no VM backend.
func agentVMStarts() *agentv1.VmStartReport {
	vmStartsMu.Lock()
	r := vmStarts
	vmStartsMu.Unlock()
	if r == nil {
		return nil
	}
	return vmStartReport(r)
}

// recentStarts is how many starts the report lists one by one.
const recentStarts = 10

func vmStartReport(r *startstats.Recorder) *agentv1.VmStartReport {
	s := r.Summary()
	rep := &agentv1.VmStartReport{Known: s.Count > 0, Count: int32(s.Count), MedianMs: s.Median.Milliseconds(), //nolint:gosec // at most Window
		TargetMs: startstats.Target.Milliseconds(), Slowest: s.Slowest}
	for _, m := range s.Stages {
		rep.Stages = append(rep.Stages, &agentv1.VmStartStage{Name: m.Name, Ms: m.Median.Milliseconds()})
	}
	for _, st := range r.Latest(recentStarts) {
		one := &agentv1.VmStartOne{RunnerId: st.Job, TotalMs: st.Total().Milliseconds(), AtUnixMs: st.At.UnixMilli(), Repository: st.Repo}
		for _, g := range st.Stages {
			one.Stages = append(one.Stages, &agentv1.VmStartStage{Name: g.Name, Ms: g.Took.Milliseconds()})
		}
		rep.Recent = append(rep.Recent, one)
	}
	return rep
}
