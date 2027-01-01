package agent

import (
	"testing"

	agentv1 "github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/gen/agent/v1"
)

// CRSP893: the admitted size and the VM switch cross the agent link; an old
// controller that sends none gives a spec that is not a VM and has no size.
func TestSpecFromProtoCarriesTheVMJob(t *testing.T) {
	s := SpecFromProto(&agentv1.RunnerSpec{WindowsVm: true, JobCpus: 4, JobMemoryMb: 8192, CacheTrust: "untrusted", CacheRepo: "42"})
	if !s.WindowsVM || s.JobCPUs != 4 || s.JobMemoryMB != 8192 || s.CacheTrust != "untrusted" || s.CacheRepo != "42" {
		t.Fatalf("%+v", s)
	}
	old := SpecFromProto(&agentv1.RunnerSpec{Os: "windows"})
	if old.WindowsVM || old.JobCPUs != 0 || old.JobMemoryMB != 0 || old.CacheTrust != "" {
		t.Fatalf("%+v", old)
	}
}
