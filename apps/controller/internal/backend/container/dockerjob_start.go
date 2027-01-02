package container

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"io/fs"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strings"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/jobsvc"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runnerid"
)

// How a Docker job starts and ends (runners R5.233, R5.235):
//
//	start: volumes, job container, daemon container, wait for the daemon, copy the runner, start it.
//	end:   both containers (docker rm -f -v), then the volumes, then the CPU set. Safe to call twice.
//
// Any failure keeps the daemon's last log lines in the start error and removes the pair.

const (
	// DaemonReadyWait is how long the start waits for the daemon to answer.
	DaemonReadyWait = 30 * time.Second
	// daemonLogLines is how many lines of the daemon's log a failed start keeps.
	daemonLogLines = 12
	daemonPoll     = 500 * time.Millisecond
)

// ErrDockerJobsOff is returned when a Docker job reaches a backend that has no daemon image to build.
var ErrDockerJobsOff = errors.New("this machine has no image files for the Docker daemon of a job")

// WantsDockerPair says whether a runner is a Docker job: its workflow needs Docker inside the job.
func WantsDockerPair(r backend.RunnerSpec) bool { return r.Need != nil && r.Need.Docker }

// routeReporter is the optional part of an Engine that says which route it uses.
type routeReporter interface{ Route() Route }

// engineFilePath is a file of this machine as the engine's docker CLI reads it: the same path, but on
// the `wsl docker` route a Windows path becomes /mnt/<drive>/<rest> (the CLI runs inside WSL).
func (b *Backend) engineFilePath(p string) string {
	rr, ok := b.eng.(routeReporter)
	if !ok || rr.Route() != RouteWSL {
		return p
	}
	return WSLPath(p)
}

// WSLPath turns C:\Users\x\f.json into /mnt/c/Users/x/f.json; other paths stay as they are.
func WSLPath(p string) string {
	if len(p) >= 3 && p[1] == ':' && (p[2] == '\\' || p[2] == '/') {
		drive := strings.ToLower(p[:1])
		return "/mnt/" + drive + strings.ReplaceAll(p[2:], "\\", "/")
	}
	return p
}

func (b *Backend) buildRoot() string {
	if b.cfg.BuildRoot != "" {
		return b.cfg.BuildRoot
	}
	return filepath.Join(os.TempDir(), "crsp-image-build")
}

// seccompFile writes the daemon's seccomp profile to a file the engine's CLI can read and gives its
// path. The file name holds the hash of the profile, so a changed profile is a new file.
func (b *Backend) seccompFile() (string, error) {
	dir := filepath.Join(b.buildRoot(), "seccomp")
	if err := os.MkdirAll(dir, 0o755); err != nil { //nolint:gosec // read by the engine's CLI, holds no secret
		return "", fmt.Errorf("make the seccomp folder: %w", err)
	}
	path := filepath.Join(dir, SeccompFileName())
	if cur, err := os.ReadFile(path); err == nil && string(cur) == string(SeccompProfile) { //nolint:gosec // path built above
		return b.engineFilePath(path), nil
	}
	if err := os.WriteFile(path, SeccompProfile, 0o644); err != nil { //nolint:gosec // read by the engine's CLI, holds no secret
		return "", fmt.Errorf("write the seccomp profile: %w", err)
	}
	return b.engineFilePath(path), nil
}

// engineHasAppArmor says whether the engine lists AppArmor among its security options.
func (b *Backend) engineHasAppArmor(ctx context.Context) bool {
	res, err := b.run(ctx, "info", "--format", "{{.SecurityOptions}}")
	return err == nil && res.ExitCode == 0 && strings.Contains(strings.ToLower(res.Stdout), "apparmor")
}

var mirrorURLRe = regexp.MustCompile(`https?://[A-Za-z0-9.\-]+(:[0-9]{1,5})?(/[A-Za-z0-9._~/\-]*)?`)

// engineMirror is the pull-through mirror the machine's own engine is set to (caches R5.24), or "". The
// daemon of a job pulls through the same mirror, so two jobs never pull the same image twice from the
// internet. Docker's mirror covers Docker Hub only; other registries are pulled direct.
func (b *Backend) engineMirror(ctx context.Context) string {
	if b.cfg.RegistryMirror != nil {
		return b.cfg.RegistryMirror(ctx)
	}
	res, err := b.run(ctx, "info", "--format", "{{range .RegistryConfig.Mirrors}}{{.}} {{end}}")
	if err != nil || res.ExitCode != 0 {
		return ""
	}
	return strings.TrimRight(mirrorURLRe.FindString(res.Stdout), "/")
}

// idRange is the pool's uid range the daemon image is built for.
func (b *Backend) idRange() runnerid.Range {
	r, err := runnerid.Parse(b.cfg.RunnerIDRange)
	if err != nil {
		return runnerid.Default()
	}
	return r
}

// dockerdKey is the key of the daemon image: the hash of its files and the id range.
func (b *Backend) dockerdKey() (string, error) {
	if b.cfg.Assets == nil {
		return "", ErrDockerJobsOff
	}
	sub, err := fs.Sub(b.cfg.Assets, "dockerd")
	if err != nil {
		return "", ErrDockerJobsOff
	}
	h := sha256.New()
	var names []string
	err = fs.WalkDir(sub, ".", func(p string, d fs.DirEntry, err error) error {
		if err != nil || d.IsDir() {
			return err
		}
		names = append(names, p)
		return nil
	})
	if err != nil || len(names) == 0 {
		return "", ErrDockerJobsOff
	}
	sort.Strings(names)
	for _, n := range names {
		data, err := fs.ReadFile(sub, n)
		if err != nil {
			return "", err
		}
		h.Write([]byte(n))
		h.Write([]byte{0})
		h.Write(data)
		h.Write([]byte{0})
	}
	h.Write([]byte(b.idRange().String()))
	return hex.EncodeToString(h.Sum(nil))[:12], nil
}

// DockerdImageTag is the tag of the daemon image for a key.
func DockerdImageTag(key string) string { return "crsp-dockerd:" + key }

// LabelDockerd is on the daemon image: the key it was built for.
const LabelDockerd = "crsp.dockerd-key"

// ensureDockerdImage makes sure the daemon image is on the machine: the one of the release when the
// id range is the default and it can be pulled, else built from the files in the binary. One build at
// a time (the same gate as the base image).
func (b *Backend) ensureDockerdImage(ctx context.Context, arch string) (string, error) {
	key, err := b.dockerdKey()
	if err != nil {
		return "", err
	}
	tag := DockerdImageTag(key)
	if _, ok, err := b.imageSize(ctx, tag); err != nil {
		return "", err
	} else if ok {
		return tag, nil
	}
	release, err := b.buildGate.Acquire(ctx)
	if err != nil {
		return "", err
	}
	defer release()
	if _, ok, err := b.imageSize(ctx, tag); err == nil && ok {
		return tag, nil
	}
	rng := b.idRange()
	if ref := b.publishedDockerd(arch); ref != "" && rng == runnerid.Default() {
		if err := b.step(ctx, "pull the daemon image", []string{"pull", ref}, ""); err == nil {
			if err := b.step(ctx, "tag the daemon image", []string{"tag", ref, tag}, ""); err == nil {
				return tag, nil
			}
		} else {
			b.log("start", "the published daemon image did not pull; it is built here: "+b.redact(err.Error()))
		}
	}
	dir, err := b.stageDockerd(key)
	if err != nil {
		return "", err
	}
	defer func() { _ = os.RemoveAll(dir) }()
	b.log("start", "building the Docker daemon image "+tag)
	args := []string{"build", "-t", tag, "--label", LabelDockerd + "=" + key,
		"--build-arg", fmt.Sprintf("ID_LOW=%d", rng.Low), "--build-arg", fmt.Sprintf("ID_HIGH=%d", rng.High), dir}
	if err := b.step(ctx, "build the daemon image", args, ""); err != nil {
		return "", err
	}
	return tag, nil
}

func (b *Backend) publishedDockerd(arch string) string {
	if b.cfg.PublishedDockerd == nil {
		return ""
	}
	return b.cfg.PublishedDockerd(arch)
}

// PublishedDockerdRepo is where the release publishes the daemon image, one repository per
// architecture: <repo>-<arch>:<version> (release.yml, job dockerd-image).
const PublishedDockerdRepo = "ghcr.io/luis-mc/ci-runners-shared-pool/dockerd"

// PublishedDockerdRef is the published daemon image of a release version and architecture, or "" for
// a build that is not a release.
func PublishedDockerdRef(version, arch string) string {
	v := strings.TrimPrefix(strings.TrimSpace(version), "v")
	if v == "" || v == "dev" || (arch != "amd64" && arch != "arm64") {
		return ""
	}
	return PublishedDockerdRepo + "-" + arch + ":" + v
}

// stageDockerd writes the files of the daemon image to a build folder.
func (b *Backend) stageDockerd(key string) (string, error) {
	dir := filepath.Join(b.buildRoot(), "dockerd-"+key)
	if err := os.RemoveAll(dir); err != nil {
		return "", fmt.Errorf("clear the build folder: %w", err)
	}
	if err := os.MkdirAll(dir, 0o700); err != nil {
		return "", fmt.Errorf("make the build folder: %w", err)
	}
	sub, err := fs.Sub(b.cfg.Assets, "dockerd")
	if err != nil {
		return "", ErrDockerJobsOff
	}
	err = fs.WalkDir(sub, ".", func(p string, d fs.DirEntry, err error) error {
		if err != nil {
			return err
		}
		dst := filepath.Join(dir, filepath.FromSlash(p))
		if d.IsDir() {
			return os.MkdirAll(dst, 0o700)
		}
		data, err := fs.ReadFile(sub, p)
		if err != nil {
			return err
		}
		mode := os.FileMode(0o600)
		if strings.HasSuffix(p, ".sh") {
			mode = 0o700
		}
		return os.WriteFile(dst, data, mode)
	})
	if err != nil {
		_ = os.RemoveAll(dir)
		return "", fmt.Errorf("write the daemon image files: %w", err)
	}
	return dir, nil
}

// pairPart is the part of the machine's pool share the pair gets. The pair counts as one holder next
// to the pool containers and the other pairs that exist (runners R5.234).
func (b *Backend) pairPart(ctx context.Context, share Limits) Limits {
	if share.MemoryMB <= 0 && share.CPUs <= 0 {
		return share
	}
	// Two holders at least, so a second Docker job fits beside the first; a share that cannot give
	// every holder the smallest pair still gives one pair the smallest part, and the admission waits
	// for the rest (runners R5.234).
	part := SplitShare(share, max(PairMinHolders, 1+b.otherHolders(ctx)))
	if share.MemoryMB > 0 {
		part.MemoryMB = max(part.MemoryMB, min(share.MemoryMB, DaemonMinMB+JobMinMB))
	}
	return part
}

// PairMinHolders is the number of holders a pair's part is cut for when fewer exist.
const PairMinHolders = 2

// otherHolders counts the live pool containers and pairs of this engine.
func (b *Backend) otherHolders(ctx context.Context) int {
	n := 0
	if names, err := b.repoPoolNames(ctx); err == nil {
		n += len(names)
	}
	n += len(b.liveDockerJobs(ctx))
	return n
}

// liveDockerJobs lists the keys of the pairs on this engine, started or not.
func (b *Backend) liveDockerJobs(ctx context.Context) []string {
	res, err := b.run(ctx, "ps", "-a", "--filter", "label="+LabelDockerJob, "--format", `{{.Names}}`)
	if err != nil || res.ExitCode != 0 {
		return nil
	}
	var keys []string
	for _, n := range strings.Fields(res.Stdout) {
		if strings.HasPrefix(n, DockerJobPrefix) {
			keys = append(keys, strings.TrimPrefix(n, DockerJobPrefix))
		}
	}
	return keys
}

// startDockerJob is Start for a job that needs Docker (runners R5.233). The job gets its own pair of
// containers: the hardened job container and a rootless daemon in its network namespace.
func (b *Backend) startDockerJob(ctx context.Context, r backend.RunnerSpec, cfg backend.StartConfig) (backend.Handle, error) {
	owner, repo, err := ownerRepo(r.GitHubURL)
	if err != nil {
		return backend.Handle{}, err
	}
	key := jobsvc.JobKey(r.Name)
	if !pairKeyRe.MatchString(key) {
		return backend.Handle{}, fmt.Errorf("runner name %q cannot name a Docker job", r.Name)
	}
	jobName, daemonName := DockerJobName(key), DockerDaemonName(key)
	h := backend.Handle{RunnerID: r.ID, Ref: jobName + ":" + r.Name}
	pool := PoolName(owner, repo)

	// The services of the job's workflow are the daemon's, not crsp's: no service and no database is
	// planned from the images; only the services of the image profile start beside the job (R5.233).
	plan, err := PlanPool(b.cfg, r, owner, repo, KVMFacts{})
	if err != nil {
		return h, err
	}
	if r.Pool.Database != nil {
		b.log("start", "the repository's database is not given to a Docker job ("+jobName+")")
	}
	delete(plan.RunnerEnv, "CRSP_DB_ENV_FILE")
	plan.RunnerEnv["DOCKER_HOST"] = DockerHostInJob

	b.mu.Lock()
	locked := true
	unlock := func() {
		if locked {
			locked = false
			b.mu.Unlock()
		}
	}
	defer unlock()

	b.pairs.markStarting(key, true)
	defer b.pairs.markStarting(key, false)
	share := b.limitsFor(r)
	part := b.pairPart(ctx, share)
	jobMB, daemonMB, err := SplitPairMemory(part.MemoryMB)
	if err != nil {
		return h, err
	}
	if err := b.admitPair(ctx, key, share, part, jobMB+daemonMB); err != nil {
		return h, err
	}
	uid, err := b.identity(ctx, pool)
	if err != nil {
		return h, err
	}
	if uid == 0 {
		uid = JobUID
	}
	p := plan.Pool
	p.UID, p.Limits = uid, Limits{MemoryMB: jobMB, CPUs: part.CPUs}
	p.Pair = &PairSpec{Key: key}
	var mounts []string
	if p.LaneRepoID != "" {
		if err := b.guardLane(ctx, pool, p.LaneRepoID, r.CacheTrust); err != nil {
			return h, err
		}
		lane, err := b.takeLane(ctx, pool, p.LaneRepoID)
		if err != nil {
			return h, err
		}
		p.Lane = &lane
		if err := b.ownLane(ctx, uid, lane); err != nil {
			return h, err
		}
		m, err := LaneMountArgs(lane)
		if err != nil {
			return h, err
		}
		mounts = append(mounts, bindMountValues(m)...)
	}
	if p.ToolCacheHost == "" {
		p.ToolCacheHost = b.cfg.ToolCacheRoot
	}
	if p.ToolCacheHost != "" {
		m, err := ToolCacheMountArgs(p.ToolCacheHost, p.Lane == nil)
		if err != nil {
			return h, err
		}
		mounts = append(mounts, bindMountValues(m)...)
	}
	cpuset, err := b.pinHolder(jobName, part.CPUs)
	if errors.Is(err, ErrCPUBudget) { // an idle pool container holds CPUs it does not use: remove it, once
		pools, _ := b.repoPoolNames(ctx)
		for _, p := range pools {
			if b.removeIdlePool(ctx, p) {
				b.logMadeRoom(p)
				if cpuset, err = b.pinHolder(jobName, part.CPUs); !errors.Is(err, ErrCPUBudget) {
					break
				}
			}
		}
	}
	if err != nil {
		if errors.Is(err, ErrCPUBudget) {
			return h, &backend.WaitError{Reason: err.Error()}
		}
		return h, err
	}
	p.CPUSet = cpuset
	p.DNS = b.ProbeDNS(ctx, p.ImageTag).Servers
	// rollback removes whatever of the pair exists, then gives the CPUs back.
	rollback := func() { _ = b.removePair(context.WithoutCancel(ctx), key) }
	fail := func(err error) (backend.Handle, error) {
		var se *backend.StartError
		if !errors.As(err, &se) {
			se = &backend.StartError{Summary: oneLine(err.Error())}
		}
		se.LogTail = b.daemonLogTail(context.WithoutCancel(ctx), daemonName)
		rollback()
		return h, se
	}
	jobArgs, err := RunArgs(p)
	jobArgs = b.withController(jobArgs)
	if err != nil {
		rollback()
		return h, err
	}
	image, err := b.ensureDockerdImage(ctx, normArch(r.Arch))
	if err != nil {
		rollback()
		return h, err
	}
	seccomp, err := b.seccompFile()
	if err != nil {
		rollback()
		return h, err
	}
	daemonArgs, err := DaemonArgs(DaemonSpec{Key: key, UID: uid, Image: image, SeccompPath: seccomp, AppArmor: b.engineHasAppArmor(ctx),
		MemoryMB: daemonMB, CPUs: part.CPUs, CPUSet: cpuset, Mounts: mounts, Mirror: b.engineMirror(ctx)})
	if err != nil {
		rollback()
		return h, err
	}
	for _, v := range VolumeArgs(key, uid, jobMB) {
		if err := b.step(ctx, "pair volume", b.withController(v), ""); err != nil {
			return fail(err)
		}
	}
	if err := b.step(ctx, "pair data", DataOwnArgs(key, uid, image), ""); err != nil {
		return fail(err)
	}
	if err := b.step(ctx, "pair job container", jobArgs, ""); err != nil {
		return fail(err)
	}
	if err := b.step(ctx, "pair daemon container", b.withController(daemonArgs), ""); err != nil {
		return fail(err)
	}
	unlock() // the wait for the daemon holds no lock: other starts go on
	if err := b.waitDaemon(ctx, jobName, daemonName); err != nil {
		return fail(err)
	}
	if err := b.step(ctx, "prepare", []string{"exec", jobName, "sh", "-c", `mkdir -p "$1" && cp -a "$2/." "$1/"`, "sh", jobDir(r.Name), RunnerDir}, ""); err != nil {
		return fail(err)
	}
	if wantsServices(r) {
		if err := b.startServices(ctx, jobName, r); err != nil {
			return fail(err)
		}
	}
	startArgs := []string{"exec", "-i", "-w", jobDir(r.Name)}
	startArgs = append(startArgs, envArgs(plan.RunnerEnv)...)
	startArgs = append(startArgs, jobName, "sh", "-c", runnerScript)
	if err := b.startRunner(ctx, startArgs, cfg.JITConfig+"\n"); err != nil {
		return fail(err)
	}
	b.log("start", "runner "+r.Name+" started with its own Docker daemon in "+jobName)
	return h, nil
}

// bindMountValues picks the values of the `--mount` flags of an argument list.
func bindMountValues(args []string) []string {
	var out []string
	for i := 0; i+1 < len(args); i++ {
		if args[i] == "--mount" {
			out = append(out, args[i+1])
		}
	}
	return out
}

// pinHolder takes the cpuset of a holder from the CPU budget; "" when there is no budget or no CPU limit.
func (b *Backend) pinHolder(holder string, cpus float64) (string, error) {
	if b.cpus == nil {
		return "", nil
	}
	n := CPUsFor(cpus)
	if n == 0 {
		return "", nil
	}
	return b.cpus.Allocate(holder, n)
}

// waitDaemon polls the daemon through the job container until it answers, the daemon container ends
// or the wait is over.
func (b *Backend) waitDaemon(ctx context.Context, jobName, daemonName string) error {
	deadline := b.now().Add(DaemonReadyWait)
	for {
		res, err := b.run(ctx, "exec", "-e", "DOCKER_HOST="+DockerHostInJob, jobName, "docker", "version", "--format", "{{.Server.Version}}")
		if err == nil && res.ExitCode == 0 && strings.TrimSpace(res.Stdout) != "" {
			return nil
		}
		if err := ctx.Err(); err != nil {
			return err
		}
		if st, err := b.run(ctx, "inspect", "--format", "{{.State.Running}}", daemonName); err == nil && st.ExitCode == 0 && strings.TrimSpace(st.Stdout) != "true" {
			return &backend.StartError{Summary: "start: the Docker daemon of the job ended before it answered"}
		}
		if !b.now().Before(deadline) {
			return &backend.StartError{Summary: fmt.Sprintf("start: the Docker daemon of the job did not answer within %d seconds", int(DaemonReadyWait.Seconds()))}
		}
		b.sleep(ctx, daemonPoll)
	}
}

// daemonLogTail is the last lines of the daemon's log, redacted; "" when it cannot be read.
func (b *Backend) daemonLogTail(ctx context.Context, daemonName string) string {
	res, err := b.run(ctx, "logs", "--tail", fmt.Sprint(daemonLogLines), daemonName)
	if err != nil || res.ExitCode != 0 {
		return ""
	}
	return b.redact(backend.LastLines(res.Stdout+res.Stderr, daemonLogLines))
}

// removePair deletes both containers (with their anonymous volumes), then the four volumes, then gives
// the CPUs back. It is safe to call twice and when only a part of the pair exists.
func (b *Backend) removePair(ctx context.Context, key string) error {
	job, daemon := DockerJobName(key), DockerDaemonName(key)
	var first error
	keep := func(err error) {
		if first == nil && err != nil {
			first = err
		}
	}
	for _, name := range []string{daemon, job} {
		res, err := b.run(ctx, "rm", "-f", "-v", name)
		if err != nil {
			keep(err)
			continue
		}
		if res.ExitCode != 0 && !noSuchContainer(res.Stderr) {
			keep(fmt.Errorf("remove %s: %s", name, b.redact(strings.TrimSpace(res.Stderr))))
		}
	}
	for _, v := range DockerJobVolumes(key).All() {
		res, err := b.run(ctx, "volume", "rm", "-f", v)
		if err != nil {
			keep(err)
			continue
		}
		if res.ExitCode != 0 && !strings.Contains(strings.ToLower(res.Stderr), "no such volume") {
			keep(fmt.Errorf("remove volume %s: %s", v, b.redact(strings.TrimSpace(res.Stderr))))
		}
	}
	if first == nil || errors.Is(first, ErrNoEngine) {
		b.unpin(job)
	}
	return first
}

// cleanUpDockerJob is CleanUp for the job container of a pair: the services of the image profile, then
// the pair itself.
func (b *Backend) cleanUpDockerJob(ctx context.Context, jobName, runner string) error {
	key := strings.TrimPrefix(jobName, DockerJobPrefix)
	svcErr := b.stopServices(ctx, jobName, runner)
	if err := b.removePair(ctx, key); err != nil {
		if errors.Is(err, ErrNoEngine) {
			return nil
		}
		return err
	}
	return svcErr
}
