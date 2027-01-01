package container

import (
	"context"
	"strings"
	"testing"
	"time"
)

func TestClassifyProbe(t *testing.T) {
	linux := ProbeFacts{HostKernel: true, MaxUserNS: "15000", AppArmorRestrict: "0", Tun: "yes", CgroupVersion: "2"}
	with := func(mod func(*ProbeFacts)) ProbeFacts { f := linux; mod(&f); return f }
	for _, tc := range []struct {
		name, want string
		f          ProbeFacts
		failure    string
		log        string
	}{
		{"cgroup v1", CauseCgroupV1, with(func(f *ProbeFacts) { f.CgroupVersion = "1" }), "x", ""},
		{"namespaces off", CauseUserNamespaces, with(func(f *ProbeFacts) { f.MaxUserNS = "0" }), "x", ""},
		{"ubuntu apparmor", CauseAppArmorUserns, with(func(f *ProbeFacts) { f.AppArmorRestrict = "1" }), "x", ""},
		{"no tun on host", CauseNoTun, with(func(f *ProbeFacts) { f.Tun = "no" }), "x", ""},
		{"no tun by the engine", CauseNoTun, ProbeFacts{}, `error gathering device information while adding custom device "/dev/net/tun": no such file`, ""},
		{"newuidmap in the log", CauseUserNamespaces, ProbeFacts{}, "did not answer", "rootlesskit: newuidmap: write to uid_map failed"},
		{"anything else", CauseOther, linux, "did not answer", "boom: something odd"},
	} {
		cause, reason := ClassifyProbe(tc.f, tc.failure, tc.log)
		if cause != tc.want || reason == "" {
			t.Errorf("%s: cause %q (%q), want %q", tc.name, cause, reason, tc.want)
		}
	}
	// The host files of a VM engine (WSL, Docker Desktop) are not the engine's kernel.
	if cause, _ := ClassifyProbe(ProbeFacts{MaxUserNS: "0", AppArmorRestrict: "1"}, "x", ""); cause != CauseOther {
		t.Errorf("host files counted for a VM engine: %q", cause)
	}
}

func probeRig(t *testing.T, mod func(*Config)) (*rig, *time.Time) {
	free := int64(100 * 1024)
	r, clock := budgetRig(t, &free)
	r.b.cfg.Now = func() time.Time { *clock = clock.Add(10 * time.Second); return *clock } // the ready wait ends
	if mod != nil {
		mod(&r.b.cfg)
	}
	return r, clock
}

// The probe starts a test daemon, says it answered, removes everything, and is cached per version.
func TestProbeAbleRemovesTheTestPairAndIsCached(t *testing.T) {
	r, _ := probeRig(t, nil)
	res := r.b.ProbeDockerJobs(context.Background(), "29.10.2")
	if !res.Able || res.Cause != "" {
		t.Fatalf("res = %+v", res)
	}
	if len(r.f.containers) != 0 || len(r.f.liveVolumes) != 0 {
		t.Errorf("left behind: %v %v", r.f.containers, r.f.liveVolumes)
	}
	calls := len(r.f.calls)
	if again := r.b.ProbeDockerJobs(context.Background(), "29.10.2"); !again.Able || len(r.f.calls) != calls {
		t.Error("an able machine was probed twice for one version")
	}
	if _, ok := r.b.CachedProbe("29.10.3"); ok {
		t.Error("another version is cached")
	}
}

// A daemon that does not answer names its cause; a failure is probed again after ProbeRetry.
func TestProbeFailureNamesTheCause(t *testing.T) {
	r, clock := probeRig(t, func(c *Config) {
		c.HostKernel = true
		c.HostFile = func(p string) string {
			if strings.HasSuffix(p, "apparmor_restrict_unprivileged_userns") {
				return "1\n"
			}
			return "15000"
		}
		c.HostExists = func(string) bool { return true }
	})
	r.f.daemonDown, r.f.daemonLog = true, "rootlesskit: newuidmap: permission denied\n"
	res := r.b.ProbeDockerJobs(context.Background(), "v1")
	if res.Able || res.Cause != CauseAppArmorUserns || !strings.Contains(res.Reason, "apparmor_restrict_unprivileged_userns") {
		t.Fatalf("res = %+v", res)
	}
	if len(r.f.containers) != 0 {
		t.Errorf("left behind: %v", r.f.containers)
	}
	r.f.daemonDown = false
	if again := r.b.ProbeDockerJobs(context.Background(), "v1"); again.Able {
		t.Error("probed again before ProbeRetry")
	}
	*clock = clock.Add(ProbeRetry + time.Second)
	if again := r.b.ProbeDockerJobs(context.Background(), "v1"); !again.Able {
		t.Errorf("not probed again after the owner fixed it: %+v", again)
	}
}

func TestProbeSmallShareAndCgroupV1(t *testing.T) {
	r, _ := probeRig(t, func(c *Config) { c.Limits = Limits{MemoryMB: 2500, CPUs: 2} })
	if res := r.b.ProbeDockerJobs(context.Background(), "a"); res.Cause != CauseSmallShare {
		t.Errorf("small share: %+v", res)
	}
	r2, _ := probeRig(t, nil)
	r2.f.cgroupVersion = "1"
	if res := r2.b.ProbeDockerJobs(context.Background(), "a"); res.Cause != CauseCgroupV1 {
		t.Errorf("cgroup v1: %+v", res)
	}
	if len(r2.f.containers) != 0 {
		t.Error("a pair was started on cgroup v1")
	}
}

func TestProbeWithoutImageFiles(t *testing.T) {
	r, _ := probeRig(t, func(c *Config) { c.Assets = nil })
	if res := r.b.ProbeDockerJobs(context.Background(), "a"); res.Cause != CauseNoImage {
		t.Errorf("res = %+v", res)
	}
}
