package agent

import (
	"context"
	"sync/atomic"
	"testing"
	"time"

	agentv1 "github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/gen/agent/v1"
)

func dockerFacts() *agentv1.Facts {
	return &agentv1.Facts{Backends: []*agentv1.BackendSupport{{Name: "persistent", Usable: true},
		{Name: "docker", Usable: true, Version: "29.10.2", DockerJobs: true}}}
}

func dockerOf(f *agentv1.Facts) *agentv1.BackendSupport { return f.GetBackends()[1] }

// R5.236: no probe wired keeps the engine check; a probe that runs says "checking" and starts once.
func TestDockerJobsProbeChecksOnceInTheBackground(t *testing.T) {
	l := &link{}
	f := dockerFacts()
	l.applyDockerJobsProbe(context.Background(), f)
	if !dockerOf(f).GetDockerJobs() {
		t.Fatal("no probe wired changed the answer")
	}
	ctx, cancel := context.WithCancel(context.Background())
	release := make(chan struct{})
	var calls atomic.Int32
	l.cfg.DockerJobsProbe = func(context.Context, string) DockerJobsAnswer {
		calls.Add(1)
		<-release
		return DockerJobsAnswer{Able: true}
	}
	for i := 0; i < 2; i++ {
		f = dockerFacts()
		l.applyDockerJobsProbe(ctx, f)
		b := dockerOf(f)
		if b.GetDockerJobs() || b.GetDockerJobsCause() != DockerJobsChecking || b.GetDockerJobsReason() == "" {
			t.Fatalf("while it runs: %+v", b)
		}
	}
	cancel() // the session ends: the answer is kept, no re-probe is sent
	close(release)
	l.bg.Wait()
	if calls.Load() != 1 {
		t.Fatalf("probe ran %d times", calls.Load())
	}
	f = dockerFacts()
	l.applyDockerJobsProbe(context.Background(), f)
	if !dockerOf(f).GetDockerJobs() || dockerOf(f).GetDockerJobsCause() != "" {
		t.Fatalf("after an able answer: %+v", dockerOf(f))
	}
}

func TestDockerJobsProbeFailureIsShownThenRetried(t *testing.T) {
	l := &link{}
	var calls atomic.Int32
	l.cfg.DockerJobsProbe = func(context.Context, string) DockerJobsAnswer { calls.Add(1); return DockerJobsAnswer{} }
	l.dj.answer = map[string]djKept{"29.10.2": {a: DockerJobsAnswer{Cause: "no-tun", Reason: "This machine has no /dev/net/tun."}, at: time.Now()}}
	f := dockerFacts()
	l.applyDockerJobsProbe(context.Background(), f)
	if b := dockerOf(f); b.GetDockerJobs() || b.GetDockerJobsCause() != "no-tun" || b.GetDockerJobsReason() != "This machine has no /dev/net/tun." {
		t.Fatalf("failure: %+v", b)
	}
	l.bg.Wait()
	if calls.Load() != 0 {
		t.Fatal("probed again at once")
	}
	l.dj.answer["29.10.2"] = djKept{a: DockerJobsAnswer{Cause: "no-tun"}, at: time.Now().Add(-dockerJobsRetry - time.Second)}
	ctx, cancel := context.WithCancel(context.Background())
	cancel() // no re-probe message is sent
	l.applyDockerJobsProbe(ctx, dockerFacts())
	l.bg.Wait()
	if calls.Load() != 1 {
		t.Fatalf("a stale failure was probed %d times", calls.Load())
	}
}
