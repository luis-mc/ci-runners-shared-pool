package main

import (
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend/hypervvm"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend/hypervvm/startstats"
)

// CRSP901: with no VM backend the agent reports nothing; with starts it reports
// the medians, the target and the latest starts one by one.
func TestAgentVMStartsReport(t *testing.T) {
	setVMStarts(nil)
	if agentVMStarts() != nil {
		t.Fatal("a report with no VM backend")
	}
	r := &startstats.Recorder{}
	setVMStarts(r)
	defer setVMStarts(nil)
	if rep := agentVMStarts(); rep == nil || rep.GetKnown() || rep.GetCount() != 0 {
		t.Fatalf("no starts: %+v", rep)
	}
	for i, boot := range []time.Duration{40, 60, 100} {
		r.Record("run-"+string(rune('a'+i)), []hypervvm.Stage{{Name: "disk", Took: 2 * time.Second}, {Name: "boot", Took: boot * time.Second}})
	}
	rep := agentVMStarts()
	if !rep.GetKnown() || rep.GetCount() != 3 || rep.GetMedianMs() != 62000 || rep.GetTargetMs() != 90000 || rep.GetSlowest() != "boot" {
		t.Fatalf("report %+v", rep)
	}
	if len(rep.GetStages()) != 2 || len(rep.GetRecent()) != 3 || rep.GetRecent()[0].GetRunnerId() != "run-c" || rep.GetRecent()[0].GetTotalMs() != 102000 {
		t.Fatalf("stages or recent %+v", rep)
	}
}
