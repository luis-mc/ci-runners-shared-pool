package container

import (
	"context"
	"errors"
	"fmt"
	"strconv"
	"strings"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/hygiene"
	"github.com/luis-mc/ci-runners-shared-pool/images"
)

// The persistent Linux runner on a Windows machine (runners R5.93): one
// long-lived container per pool on the machine's container engine, restarted by
// the engine unless stopped, with the caps of the machine's pool size. A
// supervisor inside runs one runner per entry and starts a dead one again with
// back-off. The runners register with `config.sh --unattended --replace`, never
// with --ephemeral, and their hooks clean the job's temporary files before and
// after every job (runners R5.91). The files are in images/persistent.

// Names of the persistent pool container.
const (
	// PersistentPool is the container of the machine's persistent Linux runners.
	PersistentPool = "crsp-persistent-pool"
	// LabelPersistent marks the container, so the agent tells it from a job pool.
	LabelPersistent = "crsp.persistent"
	// StateDir holds the runner folders and the supervisor scripts; DepsDir one
	// dependency folder per runner (runners R5.90).
	StateDir = "/state"
	DepsDir  = "/deps"
)

// PersistentSpec is the persistent pool container.
type PersistentSpec struct {
	ImageTag string
	ImageKey string
	Limits   Limits
	CPUSet   string
	// UID is the pool's persistent uid (runners R5.72); 0 means JobUID.
	UID int
	// DNS are the resolvers the container is made with when the engine's own
	// failed the probe (CRSP719); none keeps the engine's.
	DNS []string
}

// PersistentRunArgs builds the `docker run` arguments of the persistent pool
// container, checked by CheckRunArgs: no --privileged, no engine socket, not
// root, a read-only root with tmpfs work dirs. Only two named volumes are
// writable besides: the runner folders and the dependency folders.
func PersistentRunArgs(p PersistentSpec) ([]string, error) {
	if err := ValidateImageRef(p.ImageTag); err != nil {
		return nil, err
	}
	uid := p.UID
	if uid == 0 {
		uid = JobUID
	}
	a := []string{"run", "-d", "--name", PersistentPool, "--hostname", PersistentPool,
		"--restart", "unless-stopped", "--init",
		"--user", strconv.Itoa(uid) + ":" + strconv.Itoa(uid),
		"--cap-drop", CapDrop,
		"--security-opt", "no-new-privileges",
		"--pids-limit", "8192",
		"--shm-size", ShmSize,
		"--read-only",
		"--label", LabelPersistent + "=1",
		"--label", LabelImage + "=" + p.ImageKey,
	}
	a = append(a, DNSArgs(p.DNS)...)
	a = append(a, workTmpfsArgs(false, uid, "")...)
	a = append(a, ResourceArgs(p.Limits.MemoryMB, p.CPUSet)...)
	if p.Limits.CPUs > 0 {
		a = append(a, "--cpus", strconv.FormatFloat(p.Limits.CPUs, 'f', -1, 64))
	}
	a = append(a, "-v", PersistentPool+"-state:"+StateDir, "-v", PersistentPool+"-deps:"+DepsDir)
	a = append(a, p.ImageTag, "sh", "-c",
		`until [ -f `+StateDir+`/bin/pool-supervisor.sh ]; do sleep 1; done; exec sh `+StateDir+`/bin/pool-supervisor.sh`)
	if err := CheckRunArgs(a); err != nil {
		return nil, err
	}
	return a, nil
}

// ownVolumesScript is own-volumes.sh, the body of the one-shot owner step. It is
// passed on standard input, so no quoting rule of a host shell touches it.
func ownVolumesScript() string {
	b, err := images.FS.ReadFile("persistent/own-volumes.sh")
	if err != nil {
		return "exit 1\n"
	}
	return string(b)
}

// ownVolumesArgs gives the pool's two named volumes to the pool user, in scope
// (CRSP635): the two top folders and the small shared ones always, one runner's
// own two folders only when their owner is wrong, and /deps/layers never as a
// tree. runners names the runner folders to look at; none means every runner
// folder of the volumes. It is a one-shot container that only changes owners: no
// network, a read-only root, and the one capability CHOWN. It is not a job
// container and never runs a job. The script goes in on standard input.
func ownVolumesArgs(image string, uid int, runners []string) []string {
	a := []string{"run", "--rm", "-i", "--network", "none", "--read-only", "--cap-drop", CapDrop, "--cap-add", "CHOWN",
		"--security-opt", "no-new-privileges", "--user", "0:0",
		"-v", PersistentPool + "-state:" + StateDir, "-v", PersistentPool + "-deps:" + DepsDir,
		image, "sh", "-s", "--", strconv.Itoa(uid)}
	return append(a, runners...)
}

// ownFailure is a runner folder the owner step could not give away.
type ownFailure struct{ Name, Reason string }

// parseOwnFailures reads the `FAILED|NAME|REASON` lines of own-volumes.sh.
func parseOwnFailures(out string) []ownFailure {
	var res []ownFailure
	for _, ln := range strings.Split(strings.ReplaceAll(out, "\r\n", "\n"), "\n") {
		f := strings.SplitN(strings.TrimSpace(ln), "|", 3)
		if len(f) == 3 && f[0] == "FAILED" && safeName.MatchString(f[1]) {
			res = append(res, ownFailure{Name: f[1], Reason: f[2]})
		}
	}
	return res
}

// ownVolumes runs the scoped owner step. A runner folder that cannot be given
// away never fails the step: it is returned, and the caller looks at it.
func (b *Backend) ownVolumes(ctx context.Context, image string, uid int, runners []string) ([]ownFailure, error) {
	out, err := b.stepOut(ctx, "pool volumes", ownVolumesArgs(image, uid, runners), ownVolumesScript())
	if err != nil {
		return nil, err
	}
	failed := parseOwnFailures(out)
	for _, f := range failed {
		b.log("pool volumes", "runner "+f.Name+": its folder could not be given to the pool user: "+b.redact(f.Reason))
	}
	return failed, nil
}

// persistentFiles are the scripts written into the state volume.
var persistentFiles = []string{"clean.sh", "job-started.sh", "job-completed.sh", "pool-supervisor.sh", "add-runner.sh", "report.sh", "list.sh",
	"add-layer.sh", "check-layer.sh", "layer-state.sh", "layer-runner.sh", "layers-sync.sh", "check-runner.sh", "manifest.sh", "remove-runner.sh"}

// IsPersistentPool tells the persistent pool's ref from a job pool's.
func IsPersistentPool(pool string) bool { return pool == PersistentPool }

// StartPersistent makes sure the pool container runs, registers the runner and
// hands it to the supervisor. The registration token goes in on standard input
// only (runners R6.2).
func (b *Backend) StartPersistent(ctx context.Context, r backend.RunnerSpec, cfg backend.StartConfig) (backend.Handle, error) {
	b.learn(cfg.Registration, cfg.Removal)
	h := backend.Handle{RunnerID: r.ID, Ref: PersistentPool + ":" + r.Name}
	if cfg.Registration == "" {
		return h, errors.New("a persistent runner needs a registration token")
	}
	if cfg.JITConfig != "" {
		return h, errors.New("a persistent runner is never started from a JIT config")
	}
	if r.OS != "" && r.OS != "linux" {
		return h, fmt.Errorf("the container backend runs Linux jobs only, not %s", r.OS)
	}
	if !safeName.MatchString(r.Name) {
		return h, fmt.Errorf("runner name %q cannot be used in a container", r.Name)
	}
	// The image comes the same way as a job pool's: local, registry, build
	// (REG2). It is done before the lock: a pull takes the lock to install the CA.
	if err := b.claimLock(ctx); err != nil {
		return h, err
	}
	r, err := b.withImage(ctx, r)
	if err != nil {
		return h, err
	}
	lim := b.limitsFor(r)
	b.remember(Want{Persistent: true, Spec: backend.ImageSpec{OS: r.OS, Arch: r.Arch, Layers: r.Pool.Layers, Extras: r.ExtraPackages}}, &lim)
	b.mu.Lock()
	defer b.mu.Unlock()
	if b.draining[PersistentPool] {
		return h, ErrDraining
	}
	aside, err := b.ensurePersistentPool(ctx, r)
	h.SetAside = aside
	if err != nil {
		return h, err
	}
	// Leftover state of this name (a runner that was removed badly, a damaged
	// disk) is looked at before the runner is registered (CRSP635).
	if a, ok, err := b.setAside(ctx, r.Name); err != nil {
		b.log("set aside", "runner "+r.Name+": "+b.redact(err.Error()))
	} else if ok {
		h.SetAside = append(h.SetAside, a)
	}
	keep := "1"
	if !r.KeepDependencies {
		keep = "0"
	}
	if err := b.step(ctx, "register", []string{"exec", "-i", PersistentPool, "sh", StateDir + "/bin/add-runner.sh",
		r.Name, r.GitHubURL, strings.Join(r.Labels, ","), r.Group, keep}, cfg.Registration+"\n"); err != nil {
		return h, err
	}
	b.log("start", "persistent runner "+r.Name+" added to "+PersistentPool)
	return h, nil
}

// withImage gives a runner spec without an image the image of its layers, through
// PrepareImage (local, then registry, then build), as LocalAgent does for a job
// pool. A spec that has an image keeps it.
func (b *Backend) withImage(ctx context.Context, r backend.RunnerSpec) (backend.RunnerSpec, error) {
	if r.Image.ID != "" {
		return r, nil
	}
	img, err := b.PrepareImage(ctx, backend.ImageSpec{OS: r.OS, Arch: r.Arch, Layers: r.Pool.Layers, Extras: r.ExtraPackages})
	if err != nil {
		return r, err
	}
	r.Image = img
	return r, nil
}

func (b *Backend) ensurePersistentPool(ctx context.Context, r backend.RunnerSpec) ([]backend.SetAside, error) {
	exists, running, _, err := b.poolState(ctx, PersistentPool)
	if err != nil {
		return nil, err
	}
	if exists && !running {
		if err := b.step(ctx, "pool start", []string{"start", PersistentPool}, ""); err != nil {
			return nil, err
		}
	}
	var failed []ownFailure
	if exists {
		if failed, err = b.repairPersistentVolumes(ctx, r.Name); err != nil {
			return nil, err
		}
	}
	if !exists {
		tag, key, err := b.persistentImage(ctx, r)
		if err != nil {
			return nil, err
		}
		if err := ValidateImageRef(tag); err != nil {
			return nil, err
		}
		uid, err := b.identity(ctx, PersistentPool)
		if err != nil {
			return nil, err
		}
		if uid == 0 {
			uid = JobUID
		}
		if _, err := b.ownVolumes(ctx, tag, uid, nil); err != nil {
			return nil, err
		}
		args, err := PersistentRunArgs(PersistentSpec{ImageTag: tag, ImageKey: key, Limits: b.limitsFor(r), UID: uid,
			DNS: b.ProbeDNS(ctx, tag).Servers})
		if err != nil {
			return nil, err
		}
		if err := b.step(ctx, "pool create", b.withController(args), ""); err != nil {
			return nil, err
		}
	}
	if err := b.writePersistentFiles(ctx); err != nil {
		return nil, err
	}
	// A runner folder the owner step could not give away is looked at now that
	// the scripts are in place: damaged files are set aside, the add goes on.
	return b.setAsideFailed(ctx, failed), nil
}

// repairPersistentVolumes gives the volumes of an existing pool to the uid the
// container was made with (its Config.User), the user every exec runs as, and
// only when they belong to someone else: it looks first (one stat) and does
// nothing when the owner is right. A wrong owner is repaired for every runner
// folder; with the right owner only the runner being added is looked at. A
// volume left with another owner is repaired here, never left broken (OPS62).
func (b *Backend) repairPersistentVolumes(ctx context.Context, name string) ([]ownFailure, error) {
	uid, image, ok, err := b.persistentConfigUser(ctx)
	if err != nil || !ok {
		return nil, err
	}
	wrong, err := b.wrongVolumeOwners(ctx, uid)
	if err != nil {
		return nil, err
	}
	if len(wrong) > 0 {
		return b.ownVolumes(ctx, image, uid, nil)
	}
	if name != "" && b.runnerFolderWrong(ctx, uid, name) {
		return b.ownVolumes(ctx, image, uid, []string{name})
	}
	return nil, nil
}

// persistentConfigUser reads the uid and the image of the existing pool
// container. ok is false when there is no usable user or image to go by.
func (b *Backend) persistentConfigUser(ctx context.Context) (uid int, image string, ok bool, err error) {
	res, err := b.run(ctx, "inspect", "--format", "{{.Config.User}} {{.Config.Image}}", PersistentPool)
	if err != nil {
		return 0, "", false, err
	}
	if res.ExitCode != 0 {
		return 0, "", false, fmt.Errorf("inspect %s: %s", PersistentPool, b.redact(strings.TrimSpace(res.Stderr)))
	}
	f := strings.Fields(res.Stdout)
	if len(f) != 2 {
		return 0, "", false, nil // no user or image to go by: nothing to repair
	}
	uidText, _, _ := strings.Cut(f[0], ":")
	uid, err = strconv.Atoi(uidText)
	if err != nil || uid <= 0 {
		return 0, "", false, nil
	}
	if err := ValidateImageRef(f[1]); err != nil {
		return 0, "", false, nil
	}
	return uid, f[1], true, nil
}

// persistentCaps reads the CPU and memory caps of the running persistent pool
// (`HostConfig.NanoCpus`, `HostConfig.Memory`). A pool that is absent, or a
// read that fails, gives no caps.
func (b *Backend) persistentCaps(ctx context.Context) Limits {
	res, err := b.run(ctx, "inspect", "--format", "{{.HostConfig.NanoCpus}} {{.HostConfig.Memory}}", PersistentPool)
	if err != nil || res.ExitCode != 0 {
		return Limits{}
	}
	f := strings.Fields(res.Stdout)
	if len(f) != 2 {
		return Limits{}
	}
	var l Limits
	if n, err := strconv.ParseInt(f[0], 10, 64); err == nil && n > 0 {
		l.CPUs = float64(n) / 1e9
	}
	if m, err := strconv.ParseInt(f[1], 10, 64); err == nil && m > 0 {
		l.MemoryMB = int(m / (1024 * 1024))
	}
	return l
}

// persistentDefault is the caps a persistent pool gets when the controller
// remembers none: those of the container it replaces, else the configured ones.
func (b *Backend) persistentDefault(keep Limits) Limits {
	if keep.CPUs > 0 || keep.MemoryMB > 0 {
		return keep
	}
	return b.cfg.Limits
}

// HealPersistentVolumes finds a running persistent pool whose volumes belong
// to another uid than its Config.User (a swap that changed the uid, or one
// made before the swap kept it) and gives them back to the pool user, each
// runner folder with the one-shot chown, in scope (CRSP635). The supervisor inside then starts the runners
// again by itself; no runner is restarted and no job is cut (ownership only).
// It returns true when it repaired something. A pool that is not there or not
// running is left to its next start (CRSP597).
func (b *Backend) HealPersistentVolumes(ctx context.Context) (bool, error) {
	b.mu.Lock()
	defer b.mu.Unlock()
	exists, running, _, err := b.poolState(ctx, PersistentPool)
	if err != nil || !exists || !running {
		return false, err
	}
	uid, image, ok, err := b.persistentConfigUser(ctx)
	if err != nil || !ok {
		return false, err
	}
	wrong, err := b.wrongVolumeOwners(ctx, uid)
	if err != nil || len(wrong) == 0 {
		return false, err
	}
	b.log("heal", fmt.Sprintf("the pool volumes belong to uid %s, the pool runs as %d; giving them back, runner by runner", strings.Join(wrong, ","), uid))
	failed, err := b.ownVolumes(ctx, image, uid, nil)
	if err != nil {
		return false, err
	}
	b.setAsideFailed(ctx, failed)
	b.log("heal", fmt.Sprintf("the pool volumes now belong to uid %d; the supervisor starts the runners again", uid))
	return true, nil
}

// persistentImage is the base image of the machine (the same one as a job
// pool's, runners R5.49).
func (b *Backend) persistentImage(ctx context.Context, r backend.RunnerSpec) (tag, key string, err error) {
	plan, err := PlanPool(b.cfg, r, "persistent", "pool", KVMFacts{})
	if err != nil {
		return "", "", err
	}
	if err := ValidateImageRef(plan.Pool.ImageTag); err != nil {
		return "", "", err
	}
	return plan.Pool.ImageTag, plan.Pool.ImageKey, nil
}

// Every exec into a pool omits -u: the engine then runs it as the container's
// Config.User, the uid:gid the pool was created with (identity(), runners
// R5.72), never as the image's `runner` user (uid 1001) (OPS62).

// writePersistentFiles puts the scripts into the state volume, each time the
// container is used, so a new crsp release brings its newer scripts.
func (b *Backend) writePersistentFiles(ctx context.Context) error {
	for _, n := range persistentFiles {
		body, err := images.FS.ReadFile("persistent/" + n)
		if err != nil {
			return err
		}
		if err := b.writePersistentFile(ctx, n, body); err != nil {
			return err
		}
	}
	return nil
}

// writePersistentFile writes one script, replacing the old copy in one step.
func (b *Backend) writePersistentFile(ctx context.Context, n string, body []byte) error {
	return b.step(ctx, "pool files", []string{"exec", "-i", PersistentPool, "sh", "-c",
		`mkdir -p "$(dirname "$1")" && cat >"$1.new" && chmod 0755 "$1.new" && mv -f "$1.new" "$1"`, "sh", StateDir + "/bin/" + n}, string(body))
}

// notRunning says a docker answer means the pool container is stopped or gone:
// there is nothing running to stop, so a stop has already happened (CRSP786).
func notRunning(stderr string) bool {
	return noSuchContainer(stderr) || strings.Contains(strings.ToLower(stderr), "is not running")
}

// stopPersistent holds the runner: the supervisor ends it and does not start it
// again until the marker is removed. A job that runs is never cut; callers
// drain first (runners R6.4). A pool container that is stopped or gone counts as
// stopped: nothing runs, so there is nothing to hold (CRSP786).
func (b *Backend) stopPersistent(ctx context.Context, name string) error {
	err := b.step(ctx, "stop", []string{"exec", PersistentPool, "sh", "-c", `: >"$1"`, "sh", StateDir + "/runners.d/" + name + ".stopped"}, "")
	if err != nil && notRunning(err.Error()) {
		return nil
	}
	return err
}

// cleanUpPersistent removes the runner from the pool container: its name off
// the manifest, its entry and markers, its listener (ended, and killed when it
// does not end), then its folder and dependency folder; safe to call twice
// (runners R5.10). A stopped pool container is started first: leaving the folder
// of a removed runner in the volume would let the supervisor start its listener
// again with dead credentials (CRSP802). A container that is gone has nothing.
func (b *Backend) cleanUpPersistent(ctx context.Context, name string) error {
	exists, running, _, err := b.poolState(ctx, PersistentPool)
	if err != nil {
		return err
	}
	if !exists {
		return nil
	}
	if !running {
		if err := b.step(ctx, "pool start", []string{"start", PersistentPool}, ""); err != nil {
			return err
		}
	}
	for _, n := range []string{"manifest.sh", "remove-runner.sh"} {
		body, err := images.FS.ReadFile("persistent/" + n)
		if err != nil {
			return err
		}
		if err := b.writePersistentFile(ctx, n, body); err != nil {
			return err
		}
	}
	res, err := b.run(ctx, "exec", PersistentPool, "sh", StateDir+"/bin/remove-runner.sh", name)
	if err != nil {
		return err
	}
	if res.ExitCode != 0 && !noSuchContainer(res.Stderr) && !strings.Contains(strings.ToLower(res.Stderr), "is not running") {
		return fmt.Errorf("clean up: %s", b.redact(strings.TrimSpace(res.Stderr)))
	}
	return nil
}

// SyncWanted tells the pool's supervisor which runners crsp lists (CRSP802):
// the names are written to the manifest, and the supervisor starts only those.
// An empty list is never sent. A pool that is not there or not running has
// nothing to tell; the next look tries again.
func (b *Backend) SyncWanted(ctx context.Context, names []string) error {
	var clean []string
	for _, n := range names {
		if safeName.MatchString(n) {
			clean = append(clean, n)
		}
	}
	if len(clean) == 0 {
		return nil
	}
	exists, running, _, err := b.poolState(ctx, PersistentPool)
	if err != nil || !exists || !running {
		return err
	}
	body, err := images.FS.ReadFile("persistent/manifest.sh")
	if err != nil {
		return err
	}
	if err := b.writePersistentFile(ctx, "manifest.sh", body); err != nil {
		return err
	}
	return b.step(ctx, "pool manifest", []string{"exec", "-i", PersistentPool, "sh", StateDir + "/bin/manifest.sh"}, strings.Join(clean, "\n")+"\n")
}

// deregisterScript runs config.sh remove in the runner's state folder ($1/$2)
// with the remove token read from stdin. A state folder that is gone has
// nothing to deregister with: it says so and ends 0, and the controller deletes
// the registration on GitHub with its own access (OPS126).
const deregisterScript = `IFS= read -r ACTIONS_RUNNER_INPUT_TOKEN && export ACTIONS_RUNNER_INPUT_TOKEN && ` +
	`if [ ! -d "$1/$2" ]; then echo "runner state is gone: $1/$2" >&2; exit 0; fi && cd "$1/$2" && ./config.sh remove`

// Deregister removes the runner from GitHub with a remove token (runners R5.19).
func (b *Backend) Deregister(ctx context.Context, h backend.Handle, removeToken string) error {
	pool, name, ok := splitRef(h.Ref)
	if !ok || !IsPersistentPool(pool) {
		return nil
	}
	b.learn(removeToken)
	// A stopped pool container is started first, so the runner is taken off
	// GitHub with its token; a container that is gone has no registration of
	// its own to remove (CRSP786).
	exists, running, _, err := b.poolState(ctx, PersistentPool)
	if err != nil {
		return err
	}
	if !exists {
		return nil
	}
	if !running {
		if err := b.step(ctx, "pool start", []string{"start", PersistentPool}, ""); err != nil {
			return err
		}
	}
	if err := b.stopPersistent(ctx, name); err != nil {
		return err
	}
	err = b.step(ctx, "deregister", []string{"exec", "-i", PersistentPool, "sh", "-c",
		deregisterScript, "sh", StateDir, name}, removeToken+"\n")
	if err != nil && notRunning(err.Error()) {
		return nil
	}
	return err
}

// StartPersistentPool brings the persistent pool container up: a stopped one is
// started, one that is gone is made again from the last image the machine
// wanted. The runner folders are in the pool's volumes, so the supervisor
// starts the runners again by itself (CRSP786).
func (b *Backend) StartPersistentPool(ctx context.Context) error {
	if err := b.claimLock(ctx); err != nil {
		return err
	}
	r := backend.RunnerSpec{OS: "linux"}
	if w, ok := b.LastWant(); ok {
		r.Arch, r.Pool.Layers, r.ExtraPackages = w.Spec.Arch, w.Spec.Layers, w.Spec.Extras
	}
	exists, _, _, err := b.poolState(ctx, PersistentPool)
	if err != nil {
		return err
	}
	if !exists {
		if r, err = b.withImage(ctx, r); err != nil {
			return err
		}
	}
	b.mu.Lock()
	defer b.mu.Unlock()
	if b.draining[PersistentPool] {
		return ErrDraining
	}
	_, err = b.ensurePersistentPool(ctx, r)
	return err
}

// PersistentPoolRunning says whether the persistent pool container runs.
func (b *Backend) PersistentPoolRunning(ctx context.Context) (bool, error) {
	_, running, _, err := b.poolState(ctx, PersistentPool)
	return running, err
}

// PersistentState is one persistent runner as the pool container reports it.
type PersistentState struct {
	Name            string
	DependencyBytes int64
	UncleanReason   string
}

// PersistentStates reads the clean-up state and the dependency size of every
// persistent runner of the container (runners R5.90, R5.91). A container that
// is not there has none.
func (b *Backend) PersistentStates(ctx context.Context) ([]PersistentState, error) {
	res, err := b.run(ctx, "exec", PersistentPool, "sh", StateDir+"/bin/report.sh")
	if err != nil {
		return nil, err
	}
	if res.ExitCode != 0 {
		if noSuchContainer(res.Stderr) || strings.Contains(strings.ToLower(res.Stderr), "is not running") {
			return nil, nil
		}
		return nil, fmt.Errorf("persistent report: %s", b.redact(strings.TrimSpace(res.Stderr)))
	}
	return ParsePersistentStates(res.Stdout), nil
}

// FindPersistent lists the persistent runners of the pool container as Found
// entries, so the controller sees them as services of the machine (runners
// R5.93, OPS70). ServiceName is the handle Ref the record stores
// (`crsp-persistent-pool:<name>`); a container that is not there has none.
func (b *Backend) FindPersistent(ctx context.Context) ([]backend.Found, error) {
	// The first look at the pool after crsp started (or after an update) also
	// brings its scripts up to this release (runners R5.154). A failure here
	// never hides the runners: it is tried again on the next look.
	if err := b.syncPersistentDue(ctx); err != nil {
		b.log("sync", "persistent scripts: "+b.redact(err.Error()))
	}
	res, err := b.run(ctx, "exec", PersistentPool, "sh", StateDir+"/bin/list.sh")
	if err != nil {
		return nil, err
	}
	if res.ExitCode != 0 {
		if noSuchContainer(res.Stderr) || strings.Contains(strings.ToLower(res.Stderr), "is not running") {
			return nil, nil
		}
		return nil, fmt.Errorf("persistent list: %s", b.redact(strings.TrimSpace(res.Stderr)))
	}
	return ParsePersistentFound(res.Stdout), nil
}

// ParsePersistentFound reads the lines of list.sh: NAME|RUNNING|LOST|PROBLEM|NOTE.
// LOST is the supervisor's reason when GitHub deleted the runner's registration;
// PROBLEM is its reason when the listener could not connect for minutes
// (CRSP802); NOTE is why it started an idle listener that kept a CPU core busy
// again in the last day (OPS111). An older list.sh prints fewer fields
// (runners R5.152).
func ParsePersistentFound(out string) []backend.Found {
	var res []backend.Found
	for _, ln := range strings.Split(strings.ReplaceAll(out, "\r\n", "\n"), "\n") {
		n, rest, ok := strings.Cut(strings.TrimSpace(ln), "|")
		if !ok || n == "" {
			continue
		}
		up, rest, _ := strings.Cut(rest, "|")
		lost, rest, _ := strings.Cut(rest, "|")
		problem, note, _ := strings.Cut(rest, "|")
		res = append(res, backend.Found{ServiceName: PersistentPool + ":" + n, Name: n, Folder: StateDir + "/" + n,
			Running: up == "1", Managed: true, RegistrationLost: strings.TrimSpace(lost) != "", Problem: strings.TrimSpace(problem),
			RestartNote: strings.TrimSpace(note)})
	}
	return res
}

// ParsePersistentStates reads the lines of report.sh: NAME|BYTES|REASON.
func ParsePersistentStates(out string) []PersistentState {
	var res []PersistentState
	for _, ln := range strings.Split(strings.ReplaceAll(out, "\r\n", "\n"), "\n") {
		f := strings.SplitN(strings.TrimSpace(ln), "|", 3)
		if len(f) < 3 || f[0] == "" {
			continue
		}
		n, _ := strconv.ParseInt(f[1], 10, 64)
		res = append(res, PersistentState{Name: f[0], DependencyBytes: n, UncleanReason: f[2]})
	}
	return res
}

// ApplyHygiene writes the setting Keep downloaded dependencies of one runner
// and, when asked, clears its dependency folder. The caller has checked the
// runner is idle (runners R5.90).
func (b *Backend) ApplyHygiene(ctx context.Context, name string, keep, clear bool) error {
	script := `printf '%s\n' "$3" >"$1/$2/crsp-hygiene.env"`
	args := []string{"exec", PersistentPool, "sh", "-c", script, "sh", StateDir, name, strings.TrimSpace(hygiene.SettingsText(keep))}
	if clear {
		args = []string{"exec", PersistentPool, "sh", "-c", script + `; for e in "$4/$2"/* "$4/$2"/.[!.]*; do rm -rf -- "$e"; done`,
			"sh", StateDir, name, strings.TrimSpace(hygiene.SettingsText(keep)), DepsDir}
	}
	return b.step(ctx, "hygiene", args, "")
}

// ErrRunnerBusy is what CleanRunner answers when the runner of the pool
// container has a job: the clean-up ends processes and removes files, so it
// never runs under a job.
var ErrRunnerBusy = errors.New("a job still runs on this runner")

// CleanRunner runs the clean-up of one persistent runner inside the pool
// container (clean.sh, the step the job-completed hook runs) and so rewrites
// the runner's clean-up result (crsp-clean.json). A clean-up that leaves
// something in place is not an error here: the new result says so and the
// caller reads it. A runner with a job (its busy file) is refused with
// ErrRunnerBusy (OPS123). The caller has checked the runner is idle for the
// controller too.
func (b *Backend) CleanRunner(ctx context.Context, name string) error {
	if !safeName.MatchString(name) {
		return fmt.Errorf("runner name %q cannot be used in a container", name)
	}
	script := `[ -e "$1/busy/$2" ] && exit 3; CRSP_RUNNER_DIR="$1/$2" sh "$1/bin/clean.sh" job-completed >/dev/null 2>&1; exit 0`
	res, err := b.run(ctx, "exec", PersistentPool, "sh", "-c", script, "sh", StateDir, name)
	if err != nil {
		return err
	}
	switch res.ExitCode {
	case 0:
		return nil
	case 3:
		return ErrRunnerBusy
	}
	return fmt.Errorf("clean up: %s", b.redact(strings.TrimSpace(res.Stderr)))
}

// PreparePool makes what a runner choice needs before the first runner starts
// (dependency setup DEP9): the base image of the machine through the same
// local, registry, build path as a job pool, and, when persistent is set, the
// persistent pool container with its two volumes. It registers no runner and
// is safe to run again: an image that is there is not built again and a pool
// container that exists is only started, never re-created.
func (b *Backend) PreparePool(ctx context.Context, arch string, persistent bool) (backend.ImageRef, error) {
	r, err := b.withImage(ctx, backend.RunnerSpec{OS: "linux", Arch: arch})
	if err != nil {
		return backend.ImageRef{}, err
	}
	if !persistent {
		return r.Image, nil
	}
	b.mu.Lock()
	defer b.mu.Unlock()
	aside, err := b.ensurePersistentPool(ctx, r)
	if err != nil {
		return r.Image, err
	}
	if len(aside) > 0 {
		b.log("prepare pool", fmt.Sprintf("%d runner folder(s) with damaged files were set aside", len(aside)))
	}
	b.log("prepare pool", PersistentPool+" is ready")
	return r.Image, nil
}
