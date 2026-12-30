package container

import (
	"context"
	"fmt"
	"os"
	"runtime"
	"strings"
	"sync"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend"
)

// The probe of Docker for jobs (runners R5.235, doctor). The agent starts a test daemon once per engine
// version, the same way a job's daemon starts, and reports whether it answered. When it did not, the
// cause is named in words the doctor shows.

// Causes of a machine that cannot give a job its own daemon.
const (
	CauseUserNamespaces = "user-namespaces"
	CauseAppArmorUserns = "apparmor-userns"
	CauseNoTun          = "no-tun"
	CauseCgroupV1       = "cgroup-v1"
	CauseNoImage        = "no-image"
	CauseSmallShare     = "small-share"
	CauseOther          = "other"
)

// ProbeResult is what the test daemon showed.
type ProbeResult struct {
	Able bool
	// Cause is one of the Cause constants; empty when Able.
	Cause string
	// Reason is the sentence for the machine page and the doctor.
	Reason string
	// At is when the probe ended.
	At time.Time
}

// ProbeFacts are what the probe read from the machine around the engine. Only a native Linux engine
// shares the agent's kernel, so the host files count only there.
type ProbeFacts struct {
	HostKernel       bool   // the engine runs on the kernel the agent reads
	MaxUserNS        string // /proc/sys/user/max_user_namespaces, "" unknown
	AppArmorRestrict string // /proc/sys/kernel/apparmor_restrict_unprivileged_userns, "" unknown
	Tun              string // "yes" or "no" for /dev/net/tun on the host kernel, "" unknown
	CgroupVersion    string // docker info CgroupVersion, "" unknown
}

const probeKey = "probe"

// ClassifyProbe names the cause of a failed test daemon from what was read and what the daemon said.
func ClassifyProbe(f ProbeFacts, failure, daemonLog string) (cause, reason string) {
	text := strings.ToLower(failure + "\n" + daemonLog)
	switch {
	case f.CgroupVersion == "1":
		return CauseCgroupV1, "Docker on this machine uses cgroup v1. The Docker daemon of a job needs cgroup v2."
	case f.HostKernel && strings.TrimSpace(f.MaxUserNS) == "0":
		return CauseUserNamespaces, "User namespaces are off on this machine (user.max_user_namespaces is 0). The Docker daemon of a job needs them."
	case f.HostKernel && strings.TrimSpace(f.AppArmorRestrict) == "1":
		return CauseAppArmorUserns, "AppArmor on this machine blocks user namespaces for unprivileged programs (kernel.apparmor_restrict_unprivileged_userns is 1). The Docker daemon of a job needs them."
	case (f.HostKernel && f.Tun == "no") || strings.Contains(text, "/dev/net/tun"):
		return CauseNoTun, "This machine has no /dev/net/tun. The Docker daemon of a job needs it for its network."
	case strings.Contains(text, "newuidmap") || strings.Contains(text, "user namespace") || strings.Contains(text, "operation not permitted") && strings.Contains(text, "unshare"):
		return CauseUserNamespaces, "The machine refused the user namespace the Docker daemon of a job needs."
	}
	last := lastLine(failure + "\n" + daemonLog)
	if last == "" {
		last = "the test daemon did not answer"
	}
	return CauseOther, "The test Docker daemon did not start: " + last
}

func lastLine(s string) string {
	lines := strings.Split(strings.TrimSpace(strings.ReplaceAll(s, "\r", "")), "\n")
	return strings.TrimSpace(lines[len(lines)-1])
}

// probeState caches the result per engine version.
type probeState struct {
	mu      sync.Mutex
	results map[string]ProbeResult
}

// CachedProbe gives the result of the probe for an engine version, if it ran.
func (b *Backend) CachedProbe(version string) (ProbeResult, bool) {
	b.probe.mu.Lock()
	defer b.probe.mu.Unlock()
	r, ok := b.probe.results[version]
	return r, ok
}

func (b *Backend) hostFile(path string) string {
	if b.cfg.HostFile != nil {
		return strings.TrimSpace(b.cfg.HostFile(path))
	}
	if runtime.GOOS != "linux" {
		return ""
	}
	data, err := os.ReadFile(path) //nolint:gosec // fixed kernel paths
	if err != nil {
		return ""
	}
	return strings.TrimSpace(string(data))
}

func (b *Backend) probeFacts(ctx context.Context) ProbeFacts {
	f := ProbeFacts{}
	if res, err := b.run(ctx, "info", "--format", "{{.CgroupVersion}}"); err == nil && res.ExitCode == 0 {
		f.CgroupVersion = strings.TrimSpace(res.Stdout)
	}
	f.HostKernel = b.cfg.HostKernel
	if f.HostKernel {
		f.MaxUserNS = b.hostFile("/proc/sys/user/max_user_namespaces")
		f.AppArmorRestrict = b.hostFile("/proc/sys/kernel/apparmor_restrict_unprivileged_userns")
		if b.cfg.HostExists != nil {
			f.Tun = map[bool]string{true: "yes", false: "no"}[b.cfg.HostExists("/dev/net/tun")]
		}
	}
	return f
}

// ProbeDockerJobs starts a test daemon in a pair named `probe`, once per engine version, and says whether
// it answered. A failure is cached for ProbeRetry, so the machine is looked at again after the owner
// fixed it. The pair is removed at the end whatever happens.
func (b *Backend) ProbeDockerJobs(ctx context.Context, engineVersion string) ProbeResult {
	if r, ok := b.CachedProbe(engineVersion); ok && (r.Able || b.now().Sub(r.At) < ProbeRetry) {
		return r
	}
	r := b.runProbe(ctx)
	r.At = b.now()
	b.probe.mu.Lock()
	if b.probe.results == nil {
		b.probe.results = map[string]ProbeResult{}
	}
	b.probe.results[engineVersion] = r
	b.probe.mu.Unlock()
	return r
}

// ProbeRetry is how long a failed probe is kept before the machine is probed again.
const ProbeRetry = 10 * time.Minute

func (b *Backend) runProbe(ctx context.Context) ProbeResult {
	if _, _, err := SplitPairMemory(SplitShare(b.cfg.Limits, PairMinHolders).MemoryMB); err != nil {
		part := max(SplitShare(b.cfg.Limits, PairMinHolders).MemoryMB, min(b.cfg.Limits.MemoryMB, DaemonMinMB+JobMinMB))
		if _, _, err2 := SplitPairMemory(part); err2 != nil {
			return ProbeResult{Cause: CauseSmallShare, Reason: "The pool share of this machine is under 3 GB. A Docker job needs a daemon and a job in it."}
		}
	}
	facts := b.probeFacts(ctx)
	if facts.CgroupVersion == "1" {
		cause, why := ClassifyProbe(facts, "", "")
		return ProbeResult{Cause: cause, Reason: why}
	}
	b.pairs.markStarting(probeKey, true)
	defer b.pairs.markStarting(probeKey, false)
	image, err := b.ensureDockerdImageLocked(ctx)
	if err != nil {
		return ProbeResult{Cause: CauseNoImage, Reason: "The image of the Docker daemon is not on this machine and could not be made: " + oneLine(b.redact(err.Error()))}
	}
	_ = b.removePair(context.WithoutCancel(ctx), probeKey) // a probe that was cut off
	failure, log := b.testPair(ctx, image)
	_ = b.removePair(context.WithoutCancel(ctx), probeKey)
	if failure == "" {
		return ProbeResult{Able: true}
	}
	cause, why := ClassifyProbe(facts, failure, log)
	return ProbeResult{Cause: cause, Reason: why}
}

// ensureDockerdImageLocked is ensureDockerdImage for the machine's own architecture.
func (b *Backend) ensureDockerdImageLocked(ctx context.Context) (string, error) {
	return b.ensureDockerdImage(ctx, runtime.GOARCH)
}

// testPair runs the pair of the probe and returns the failure text, "" when it answered, and the
// daemon's last log lines.
func (b *Backend) testPair(ctx context.Context, image string) (failure, log string) {
	return b.createPair(ctx, probeKey, image, b.idRange().Low)
}

// createPair makes a pair the way a job's start does, with the daemon image standing in for the job
// container: the job container sleeps, mounts the same home, tmp and socket volumes, and has the
// docker command line. It returns "" when `docker version` answered through the job container.
func (b *Backend) createPair(ctx context.Context, key, image string, uid int) (failure, log string) {
	jobName, daemonName := DockerJobName(key), DockerDaemonName(key)
	seccomp, err := b.seccompFile()
	if err != nil {
		return err.Error(), ""
	}
	v := DockerJobVolumes(key)
	jobArgs := []string{"run", "-d", "--name", jobName, "--label", LabelDockerJob + "=" + key, "--restart", "no",
		"--user", fmt.Sprint(uid) + ":" + fmt.Sprint(uid), "--cap-drop", CapDrop, "--security-opt", "no-new-privileges", "--read-only",
		"--pids-limit", "256", "-v", v.Home + ":" + RunnerHome, "-v", v.Tmp + ":" + WorkTmpfsTmp, "-v", v.Sock + ":" + EngineDirInJob,
		"-e", "DOCKER_HOST=" + DockerHostInJob, "--entrypoint", "sleep", image, "600"}
	if err := CheckRunArgs(jobArgs); err != nil {
		return err.Error(), ""
	}
	daemonArgs, err := DaemonArgs(DaemonSpec{Key: key, UID: uid, Image: image, SeccompPath: seccomp, AppArmor: b.engineHasAppArmor(ctx)})
	if err != nil {
		return err.Error(), ""
	}
	steps := VolumeArgs(key, uid, 0)
	steps = append(steps, DataOwnArgs(key, uid, image), jobArgs, daemonArgs)
	for _, s := range steps {
		if err := b.step(ctx, "pair", s, ""); err != nil {
			return oneLine(err.Error()), b.daemonLogTail(context.WithoutCancel(ctx), daemonName)
		}
	}
	if err := b.waitDaemon(ctx, jobName, daemonName); err != nil {
		msg := err.Error()
		if se, ok := err.(*backend.StartError); ok {
			msg = se.Summary
		}
		return msg, b.daemonLogTail(context.WithoutCancel(ctx), daemonName)
	}
	return "", ""
}
