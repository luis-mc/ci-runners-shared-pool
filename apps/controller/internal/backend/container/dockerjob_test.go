package container

import (
	"context"
	"errors"
	"strings"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/jobneed"
	"github.com/luis-mc/ci-runners-shared-pool/images"
)

func dockerRig(t *testing.T) *rig {
	t.Helper()
	root := t.TempDir()
	clock := time.Date(2026, 12, 30, 10, 0, 0, 0, time.UTC)
	r := newRig(t, func(c *Config) {
		c.Assets, c.BuildRoot = images.FS, root
		c.Now = func() time.Time { clock = clock.Add(10 * time.Second); return clock } // the ready wait ends fast
	})
	r.f.infoOut = "[name=apparmor name=seccomp,profile=builtin name=cgroupns]"
	return r
}

func dockerSpec(r *rig, name string) backend.RunnerSpec {
	s := r.spec(name, "demo", r.image())
	s.Need = &jobneed.Need{Docker: true, DockerWhy: "it has a services: block"}
	return s
}

func runCalls(f *fakeDocker, name string) string {
	for _, c := range f.calls {
		if strings.HasPrefix(c, "docker run ") && strings.Contains(c, "--name "+name+" ") {
			return c
		}
	}
	return ""
}

// R5.233: the pair is a hardened job container and a daemon container that shares its network.
func TestDockerJobStartsAPair(t *testing.T) {
	r := dockerRig(t)
	h, err := r.b.Start(context.Background(), dockerSpec(r, "crsp-job-1-1"), backend.StartConfig{JITConfig: jitSecret})
	if err != nil {
		t.Fatal(err)
	}
	key := "crsp-job-1-1"
	if !strings.HasPrefix(h.Ref, DockerJobName(key)+":") {
		t.Fatalf("ref = %q", h.Ref)
	}
	if len(r.f.dataOwned) != 1 || !strings.Contains(r.f.dataOwned[0], ":") { // dockerd changes the mode of its data folder, so the uid must own it
		t.Errorf("the daemon data volume was not given to the pair's uid: %v", r.f.dataOwned)
	}
	job := runCalls(r.f, DockerJobName(key))
	daemon := runCalls(r.f, DockerDaemonName(key))
	if job == "" || daemon == "" {
		t.Fatalf("pair not started:\n%s", strings.Join(r.f.calls, "\n"))
	}
	for _, bad := range []string{"--privileged", "docker.sock", "--cap-add", "--device", "--network", "--security-opt seccomp="} {
		if strings.Contains(job, bad) {
			t.Errorf("the job container holds %q: %s", bad, job)
		}
	}
	for _, want := range []string{"--restart no", "--read-only", "--cap-drop ALL", "no-new-privileges", "--label " + LabelDockerJob + "=" + key,
		"-v crsp-jobsock-" + key + ":" + EngineDirInJob} {
		if !strings.Contains(job, want) {
			t.Errorf("the job container lacks %q: %s", want, job)
		}
	}
	if strings.Contains(job, LabelPool+"=") {
		t.Errorf("a pair is not a pool container: %s", job)
	}
	for _, want := range []string{"--network container:" + DockerJobName(key), "--cap-add SETUID", "--cap-add SETGID", "--device /dev/net/tun",
		"--security-opt systempaths=unconfined", "--security-opt apparmor=unconfined", "--read-only", "--restart no", "--pids-limit 2048"} {
		if !strings.Contains(daemon, want) {
			t.Errorf("the daemon lacks %q: %s", want, daemon)
		}
	}
	for _, bad := range []string{"--privileged", "docker.sock", " --pid ", "--userns", "-p "} {
		if strings.Contains(daemon, bad) {
			t.Errorf("the daemon holds %q: %s", bad, daemon)
		}
	}
	if !strings.Contains(strings.Join(r.f.calls, "\n"), "DOCKER_HOST="+DockerHostInJob) {
		t.Error("the runner is not pointed at the job's own daemon")
	}
	if len(r.f.liveVolumes) != 4 {
		t.Errorf("volumes = %v", r.f.liveVolumes)
	}
	// The pool container of the repository is not started for a Docker job.
	if r.pool("demo") != nil {
		t.Error("a Docker job started the repository's pool container")
	}
}

// The AppArmor option is added only when the engine lists AppArmor.
func TestDaemonAppArmorOnlyWhenTheEngineHasIt(t *testing.T) {
	r := dockerRig(t)
	r.f.infoOut = "[name=seccomp,profile=builtin]"
	if _, err := r.b.Start(context.Background(), dockerSpec(r, "crsp-job-2-1"), backend.StartConfig{JITConfig: jitSecret}); err != nil {
		t.Fatal(err)
	}
	if d := runCalls(r.f, DockerDaemonName("crsp-job-2-1")); strings.Contains(d, "apparmor") {
		t.Errorf("apparmor option without AppArmor: %s", d)
	}
}

// A job that does not need Docker is unchanged.
func TestNoDockerNeedStartsThePoolAsBefore(t *testing.T) {
	r := dockerRig(t)
	s := r.spec("plain-1", "demo", r.image())
	s.Need = &jobneed.Need{}
	if _, err := r.b.Start(context.Background(), s, backend.StartConfig{JITConfig: jitSecret}); err != nil {
		t.Fatal(err)
	}
	if r.pool("demo") == nil {
		t.Fatal("no pool container")
	}
	for _, c := range r.f.calls {
		if strings.Contains(c, DockerDaemonPrefix) {
			t.Fatalf("a daemon for a job with no Docker need: %s", c)
		}
	}
}

// A daemon that never answers removes the whole pair and keeps its log.
func TestDockerJobRollsBackWhenTheDaemonDoesNotAnswer(t *testing.T) {
	r := dockerRig(t)
	r.f.daemonDown, r.f.daemonLog = true, "rootlesskit: newuidmap: write to uid_map failed\n"
	_, err := r.b.Start(context.Background(), dockerSpec(r, "crsp-job-3-1"), backend.StartConfig{JITConfig: jitSecret})
	var se *backend.StartError
	if !errors.As(err, &se) {
		t.Fatalf("err = %v", err)
	}
	if !strings.Contains(se.LogTail, "uid_map") {
		t.Errorf("no daemon log in %#v", se)
	}
	if len(r.f.containers) != 0 || len(r.f.liveVolumes) != 0 {
		t.Errorf("left behind: containers %v volumes %v", r.f.containers, r.f.liveVolumes)
	}
}

// Each failing step leaves nothing behind.
func TestDockerJobRollsBackAtEveryStep(t *testing.T) {
	for _, tc := range []struct {
		name string
		mod  func(*fakeDocker)
	}{
		{"volume", func(f *fakeDocker) { f.failVolume = "volume driver failed" }},
		{"runner start", func(f *fakeDocker) { f.failStart = "no space left" }},
	} {
		t.Run(tc.name, func(t *testing.T) {
			r := dockerRig(t)
			tc.mod(r.f)
			if _, err := r.b.Start(context.Background(), dockerSpec(r, "crsp-job-4-1"), backend.StartConfig{JITConfig: jitSecret}); err == nil {
				t.Fatal("no error")
			}
			if len(r.f.containers) != 0 || len(r.f.liveVolumes) != 0 {
				t.Errorf("left behind: containers %v volumes %v", r.f.containers, r.f.liveVolumes)
			}
		})
	}
}

// CleanUp removes both containers and the volumes, and may be called twice.
func TestDockerJobCleanUpRemovesThePairTwice(t *testing.T) {
	r := dockerRig(t)
	h, err := r.b.Start(context.Background(), dockerSpec(r, "crsp-job-5-1"), backend.StartConfig{JITConfig: jitSecret})
	if err != nil {
		t.Fatal(err)
	}
	for i := 0; i < 2; i++ {
		if err := r.b.CleanUp(context.Background(), h); err != nil {
			t.Fatalf("clean up %d: %v", i, err)
		}
	}
	if len(r.f.containers) != 0 || len(r.f.liveVolumes) != 0 {
		t.Errorf("left behind: containers %v volumes %v", r.f.containers, r.f.liveVolumes)
	}
	joined := strings.Join(r.f.removed, " ")
	if !strings.Contains(joined, DockerDaemonName("crsp-job-5-1")) || !strings.Contains(joined, DockerJobName("crsp-job-5-1")) {
		t.Errorf("removed = %v", r.f.removed)
	}
}

// The seccomp file is written once, named by its hash, and read as a WSL path on the wsl route.
func TestSeccompFileAndWSLPath(t *testing.T) {
	r := dockerRig(t)
	p, err := r.b.seccompFile()
	if err != nil || !strings.HasSuffix(p, SeccompFileName()) {
		t.Fatalf("path = %q, %v", p, err)
	}
	if got := WSLPath(`C:\Users\x\f.json`); got != "/mnt/c/Users/x/f.json" {
		t.Errorf("wsl path = %q", got)
	}
	if got := WSLPath("/var/f.json"); got != "/var/f.json" {
		t.Errorf("native path = %q", got)
	}
}

func TestSplitPairMemory(t *testing.T) {
	for _, tc := range []struct{ part, job, daemon int }{{3072, 2048, 1024}, {6144, 4096, 2048}, {9000, 6000, 3000}, {0, 0, 0}} {
		j, d, err := SplitPairMemory(tc.part)
		if err != nil || j != tc.job || d != tc.daemon {
			t.Errorf("%d: job %d daemon %d err %v", tc.part, j, d, err)
		}
	}
	if _, _, err := SplitPairMemory(3071); !errors.Is(err, ErrPairTooSmall) {
		t.Errorf("3071 MB: err = %v", err)
	}
}
