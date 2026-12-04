package container

import (
	"slices"
	"strings"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend"
	"github.com/luis-mc/ci-runners-shared-pool/images"
)

// R5.93: one long-lived container, restarted unless stopped, caps from the
// pool size, and the hardening of every container run.
func TestPersistentRunArgsAreLongLivedAndSafe(t *testing.T) {
	a, err := PersistentRunArgs(PersistentSpec{ImageTag: "crsp-linux-base:abc", ImageKey: "abc", Limits: Limits{MemoryMB: 8192, CPUs: 4}, UID: 20007})
	if err != nil {
		t.Fatal(err)
	}
	line := strings.Join(a, " ")
	for _, want := range []string{"--restart unless-stopped", "--init", "--user 20007:20007", "--cap-drop ALL", "--read-only",
		"--memory 8192m", "--cpus 4", "-v " + PersistentPool + "-state:/state", "-v " + PersistentPool + "-deps:/deps"} {
		if !strings.Contains(line, want) {
			t.Errorf("run args lack %q: %s", want, line)
		}
	}
	for _, never := range []string{"--privileged", "docker.sock", "--ephemeral", "--cap-add"} {
		if strings.Contains(line, never) {
			t.Errorf("run args hold %q", never)
		}
	}
	if err := CheckRunArgs(a); err != nil {
		t.Fatal(err)
	}
	if _, err := PersistentRunArgs(PersistentSpec{}); err == nil {
		t.Error("a container without an image was built")
	}
}

func TestOwnVolumesIsOneShotWithOnlyChown(t *testing.T) {
	a := ownVolumesArgs("img", 1001)
	if !slices.Contains(a, "--network") || !slices.Contains(a, "CHOWN") || slices.Contains(a, "--privileged") {
		t.Fatalf("%v", a)
	}
}

func TestParsePersistentStates(t *testing.T) {
	got := ParsePersistentStates("r1|2048|\nr2|0|the clean-up of the last job left /tmp/x in place\n\njunk\n")
	if len(got) != 2 || got[0].DependencyBytes != 2048 || got[0].UncleanReason != "" || got[1].UncleanReason == "" {
		t.Fatalf("%+v", got)
	}
}

// The compose file is the readable form of the run options.
func TestComposeFileStatesTheSameOptions(t *testing.T) {
	b, err := images.FS.ReadFile("persistent/compose.yaml")
	if err != nil {
		t.Fatal(err)
	}
	s := string(b)
	for _, want := range []string{"restart: unless-stopped", "read_only: true", "cap_drop: [ALL]", "no-new-privileges", "mem_limit", "cpus:"} {
		if !strings.Contains(s, want) {
			t.Errorf("compose.yaml lacks %q", want)
		}
	}
	if strings.Contains(s, "privileged: true") || strings.Contains(s, "docker.sock") {
		t.Error("compose.yaml is not safe")
	}
}

// Every script of the container is embedded.
func TestPersistentScriptsAreEmbedded(t *testing.T) {
	for _, n := range persistentFiles {
		if b, err := images.FS.ReadFile("persistent/" + n); err != nil || len(b) == 0 {
			t.Errorf("%s: %v", n, err)
		}
	}
}

func newPersistentRig(t *testing.T, uid int) *rig {
	t.Helper()
	return newRig(t, func(c *Config) { c.IDs = fixedID(uid) })
}

func persistentSpec() backend.RunnerSpec {
	return backend.RunnerSpec{ID: "r_p1", Name: "p1", OS: "linux", Arch: "x64", Container: true,
		GitHubURL: "https://github.com/luis-mc/demo", Image: backend.ImageRef{ID: "crsp-pool:abc123"}}
}

// OPS62: a pool made with uid 64000 gets its files written as 64000, not as
// the image's runner user.
func TestPersistentFilesAreWrittenAsThePoolUID(t *testing.T) {
	r := newPersistentRig(t, 64000)
	if _, err := r.b.StartPersistent(ctx, persistentSpec(), backend.StartConfig{Registration: "reg-tok"}); err != nil {
		t.Fatalf("start persistent: %v", err)
	}
	c := r.f.containers[PersistentPool]
	if c == nil || c.user() != "64000:64000" {
		t.Fatalf("pool: %+v", c)
	}
	for _, n := range persistentFiles {
		if got := c.owners[StateDir+"/bin/"+n]; got != "64000:64000" {
			t.Errorf("%s written as %q", n, got)
		}
	}
}

// OPS62: no exec into the pool names the user: the engine runs it as the
// container's Config.User; a name would be the image's runner (1001).
func TestPersistentExecsNeverNameTheUser(t *testing.T) {
	r := newPersistentRig(t, 64000)
	if _, err := r.b.StartPersistent(ctx, persistentSpec(), backend.StartConfig{Registration: "reg-tok"}); err != nil {
		t.Fatal(err)
	}
	if err := r.b.stopPersistent(ctx, "p1"); err != nil {
		t.Fatal(err)
	}
	if err := r.b.cleanUpPersistent(ctx, "p1"); err != nil {
		t.Fatal(err)
	}
	if err := r.b.ApplyHygiene(ctx, "p1", true, true); err != nil {
		t.Fatal(err)
	}
	n := 0
	for _, call := range r.f.calls {
		if !strings.HasPrefix(call, "docker exec") {
			continue
		}
		n++
		if strings.Contains(call, " -u ") {
			t.Errorf("exec names a user: %s", call)
		}
	}
	if n < 10 {
		t.Errorf("only %d execs seen", n)
	}
}

// OPS62: a pool that exists has its volumes given to its own uid again.
func TestExistingPersistentPoolVolumesAreRepaired(t *testing.T) {
	r := newPersistentRig(t, 64000)
	if _, err := r.b.StartPersistent(ctx, persistentSpec(), backend.StartConfig{Registration: "reg-tok"}); err != nil {
		t.Fatal(err)
	}
	r.f.chowned = nil
	if _, err := r.b.StartPersistent(ctx, persistentSpec(), backend.StartConfig{Registration: "reg-tok"}); err != nil {
		t.Fatalf("second start: %v", err)
	}
	if len(r.f.chowned) != 1 || r.f.chowned[0] != "64000:64000" {
		t.Errorf("volumes owned as %v, want [64000:64000]", r.f.chowned)
	}
}

// OPS62: a job pool made with a non-1001 uid is entered as that uid too.
func TestJobPoolExecsNeverNameTheUser(t *testing.T) {
	r := newPersistentRig(t, 64010)
	img := r.image()
	if _, err := r.b.Start(ctx, r.spec("j1", "demo", img), backend.StartConfig{JITConfig: "jit"}); err != nil {
		t.Logf("start: %v", err)
	}
	for _, call := range r.f.calls {
		if strings.HasPrefix(call, "docker exec") && strings.Contains(call, " -u ") {
			t.Errorf("exec names a user: %s", call)
		}
	}
}

// OPS70: the pool container's runners are listed as services, named by the
// handle ref the record stores, so the view finds a runner by its record.
func TestParsePersistentFoundNamesTheRecordsRef(t *testing.T) {
	got := ParsePersistentFound("gameroompc-pool-1-r1|1\r\ngameroompc-pool-1-r2|0\n\nbad\n")
	if len(got) != 2 {
		t.Fatalf("found: %+v", got)
	}
	if got[0].ServiceName != PersistentPool+":gameroompc-pool-1-r1" || !got[0].Running || !got[0].Managed {
		t.Errorf("first: %+v", got[0])
	}
	if got[1].Name != "gameroompc-pool-1-r2" || got[1].Running || got[1].Folder != StateDir+"/gameroompc-pool-1-r2" {
		t.Errorf("second: %+v", got[1])
	}
}

func TestFindPersistentReadsTheContainerAndToleratesNoContainer(t *testing.T) {
	r := newPersistentRig(t, 64000)
	if got, err := r.b.FindPersistent(ctx); err != nil || got != nil {
		t.Fatalf("no container: %v %v", got, err)
	}
	if _, err := r.b.StartPersistent(ctx, persistentSpec(), backend.StartConfig{Registration: "reg-tok"}); err != nil {
		t.Fatal(err)
	}
	r.f.containers[PersistentPool].files[StateDir+"/list.out"] = "p1|1\n"
	got, err := r.b.FindPersistent(ctx)
	if err != nil || len(got) != 1 || got[0].ServiceName != PersistentPool+":p1" || !got[0].Running {
		t.Fatalf("found: %+v %v", got, err)
	}
}

// DEP9: the image and the persistent pool container are made before the first
// runner, with no runner registered; a second run builds and creates nothing.
func TestPreparePoolMakesImageAndPersistentPoolOnce(t *testing.T) {
	r := newPersistentRig(t, 64000)
	img, err := r.b.PreparePool(ctx, "x64", true)
	if err != nil {
		t.Fatal(err)
	}
	if img.ID == "" || r.f.containers[PersistentPool] == nil {
		t.Fatalf("image %+v pool %+v", img, r.f.containers[PersistentPool])
	}
	n := len(r.f.images)
	creates := 0
	for _, c := range r.f.calls {
		if strings.HasPrefix(c, "docker run -d --name "+PersistentPool) {
			creates++
		}
		if strings.Contains(c, "pool sh "+StateDir+"/bin/add-runner.sh") {
			t.Errorf("a runner was registered: %s", c)
		}
	}
	if creates != 1 {
		t.Fatalf("pool created %d times", creates)
	}
	if _, err := r.b.PreparePool(ctx, "x64", true); err != nil {
		t.Fatal(err)
	}
	again := 0
	for _, c := range r.f.calls {
		if strings.HasPrefix(c, "docker run -d --name "+PersistentPool) {
			again++
		}
	}
	if again != 1 || len(r.f.images) != n {
		t.Errorf("second run created again: pool %d, images %d to %d", again, n, len(r.f.images))
	}
}

// DEP9: a job-pool choice prepares the image only; no pool container is made.
func TestPreparePoolImageOnlyForEphemeral(t *testing.T) {
	r := newPersistentRig(t, 64000)
	if _, err := r.b.PreparePool(ctx, "x64", false); err != nil {
		t.Fatal(err)
	}
	if r.f.containers[PersistentPool] != nil {
		t.Error("a persistent pool was made for an ephemeral choice")
	}
	if len(r.f.images) == 0 {
		t.Error("no image was prepared")
	}
}

// CRSP382, runners R5.152: list.sh gives the supervisor's reason when GitHub
// deleted the registration; an older list.sh gives two fields and no loss.
func TestParsePersistentFoundReadsALostRegistration(t *testing.T) {
	got := ParsePersistentFound("a|0|the registration of this runner was deleted at GitHub" + "\n" + "b|1|" + "\n" + "c|1" + "\n")
	if len(got) != 3 || !got[0].RegistrationLost || got[1].RegistrationLost || got[2].RegistrationLost {
		t.Fatalf("%+v", got)
	}
	if got[0].Running || !got[1].Running {
		t.Errorf("running: %+v", got)
	}
}

// startedPool is a pool whose scripts and supervisor are as a past release left
// them: the scripts differ and there is no supervisor checksum.
func startedPool(t *testing.T) (*rig, *fakeC) {
	t.Helper()
	r := newPersistentRig(t, 64000)
	if _, err := r.b.StartPersistent(ctx, persistentSpec(), backend.StartConfig{Registration: "reg-tok"}); err != nil {
		t.Fatal(err)
	}
	return r, r.f.containers[PersistentPool]
}

// CRSP382, runners R5.154: scripts of an older release are rewritten, and an
// older supervisor is replaced by restarting the container, while it is idle.
func TestSyncRewritesStaleScriptsAndRestartsAnOldIdleSupervisor(t *testing.T) {
	r, c := startedPool(t)
	c.files[StateDir+"/bin/list.sh"] = "#!/bin/sh\n# an old list.sh\n"
	c.files[StateDir+"/bin/pool-supervisor.sh"] = "#!/bin/sh\n# an old supervisor\n"
	delete(c.files, SupervisorSumFile)
	settled, err := r.b.SyncPersistentFiles(ctx)
	if err != nil || !settled {
		t.Fatalf("settled %v, err %v", settled, err)
	}
	for _, n := range []string{"list.sh", "pool-supervisor.sh"} {
		want, _ := images.FS.ReadFile("persistent/" + n)
		if c.files[StateDir+"/bin/"+n] != string(want) {
			t.Errorf("%s was not brought up to date", n)
		}
	}
	if c.restarts != 1 {
		t.Errorf("restarts = %d, want 1", c.restarts)
	}
}

// A runner with a job is never cut: the restart waits until none has one.
func TestSyncNeverRestartsWhileARunnerHasAJob(t *testing.T) {
	r, c := startedPool(t)
	delete(c.files, SupervisorSumFile)
	c.files[StateDir+"/busy/p1"] = ""
	settled, err := r.b.SyncPersistentFiles(ctx)
	if err != nil || settled || c.restarts != 0 {
		t.Fatalf("settled %v, err %v, restarts %d", settled, err, c.restarts)
	}
	delete(c.files, StateDir+"/busy/p1")
	settled, err = r.b.SyncPersistentFiles(ctx)
	if err != nil || !settled || c.restarts != 1 {
		t.Fatalf("after the job: settled %v, err %v, restarts %d", settled, err, c.restarts)
	}
}

// A supervisor that writes its checksum reloads by itself: no restart, and
// scripts that already match are not written again.
func TestSyncLeavesACurrentPoolAndAReloadingSupervisorAlone(t *testing.T) {
	r, c := startedPool(t)
	c.files[SupervisorSumFile] = "1 1"
	c.files[StateDir+"/busy/p1"] = ""
	before := r.f.count("exec -i " + PersistentPool + " sh -c mkdir")
	settled, err := r.b.SyncPersistentFiles(ctx)
	if err != nil || !settled || c.restarts != 0 {
		t.Fatalf("settled %v, err %v, restarts %d", settled, err, c.restarts)
	}
	if got := r.f.count("exec -i " + PersistentPool + " sh -c mkdir"); got != before {
		t.Errorf("%d scripts were written again", got-before)
	}
	// a stale supervisor script with a reloading supervisor: written, not restarted
	c.files[StateDir+"/bin/pool-supervisor.sh"] = "old"
	if _, err := r.b.SyncPersistentFiles(ctx); err != nil || c.restarts != 0 {
		t.Fatalf("err %v, restarts %d", err, c.restarts)
	}
	want, _ := images.FS.ReadFile("persistent/pool-supervisor.sh")
	if c.files[StateDir+"/bin/pool-supervisor.sh"] != string(want) {
		t.Error("the supervisor script was not written")
	}
}

// The first look at the pool after crsp started does the sync, once.
func TestFindPersistentSyncsTheScriptsOnceAfterStart(t *testing.T) {
	r, c := startedPool(t)
	c.files[StateDir+"/bin/report.sh"] = "old"
	c.files[SupervisorSumFile] = "1 1"
	r.b.psync = persistentSync{} // crsp just started
	for i := 0; i < 3; i++ {
		if _, err := r.b.FindPersistent(ctx); err != nil {
			t.Fatal(err)
		}
	}
	want, _ := images.FS.ReadFile("persistent/report.sh")
	if c.files[StateDir+"/bin/report.sh"] != string(want) {
		t.Error("report.sh was not brought up to date")
	}
	if n := r.f.count("exec " + PersistentPool + " sh -c cd"); n != 1 {
		t.Errorf("the scripts were compared %d times, want once", n)
	}
}

func runArgsOf(t *testing.T, c *fakeC) string {
	t.Helper()
	return strings.Join(c.args, " ")
}

// CRSP597: the volume owner chown is recursive, so runner folders and logs follow.
func TestOwnVolumesIsRecursive(t *testing.T) {
	a := ownVolumesArgs("img", 1001)
	i := slices.Index(a, "chown")
	if i < 0 || a[i+1] != "-R" || a[i+2] != "1001:1001" {
		t.Fatalf("not a recursive chown: %v", a)
	}
}

// CRSP597: a swap with no id source (the agent) keeps the old container's user
// and does not touch the volumes.
func TestSwapKeepsThePoolUser(t *testing.T) {
	r := newRig(t, func(*Config) {}) // no id source: identity() is 0
	if _, err := r.b.PrepareImage(ctx, backend.ImageSpec{OS: "linux"}); err != nil {
		t.Fatal(err)
	}
	r.f.containers[PersistentPool] = &fakeC{running: true, key: "old", image: "crsp-pool:old", files: map[string]string{},
		args: []string{"run", "--user", "64000:64000"}}
	r.f.chowned = nil
	var res RefreshResult
	if err := r.b.swap(ctx, "", "", PersistentPool, "old", "crsp-pool:new0001", &res); err != nil {
		t.Fatal(err)
	}
	c := r.f.containers[PersistentPool]
	if got := c.user(); got != "64000:64000" {
		t.Fatalf("the swapped pool runs as %q, want 64000:64000: %s", got, runArgsOf(t, c))
	}
	if len(r.f.chowned) != 0 {
		t.Errorf("volumes chowned though the uid is kept: %v", r.f.chowned)
	}
}

// CRSP597: when the uid really changes, the volumes follow it, recursively,
// before the new pool is created.
func TestSwapChownsVolumesRecursivelyWhenTheUIDChanges(t *testing.T) {
	r := newRig(t, func(*Config) {})
	r.f.containers[PersistentPool] = &fakeC{running: true, key: "old", image: "crsp-pool:old", files: map[string]string{},
		args: []string{"run", "--user", "64000:64000"}}
	// An old container with an unusable user (root) forces the fallback uid.
	r.f.containers[PersistentPool].args = []string{"run", "--user", "0:0"}
	var res RefreshResult
	if err := r.b.swap(ctx, "", "", PersistentPool, "old", "crsp-pool:new0001", &res); err != nil {
		t.Fatal(err)
	}
	if len(r.f.chowned) != 1 || r.f.chowned[0] != "1001:1001" || !r.f.chownRecursive[0] {
		t.Fatalf("chowned %v recursive %v", r.f.chowned, r.f.chownRecursive)
	}
	if got := r.f.containers[PersistentPool].user(); got != "1001:1001" {
		t.Errorf("pool runs as %q", got)
	}
}

// CRSP597: a running pool whose volumes belong to another uid is repaired
// recursively; a healthy one is left alone.
func TestHealPersistentVolumes(t *testing.T) {
	r := newPersistentRig(t, 1001)
	if _, err := r.b.StartPersistent(ctx, persistentSpec(), backend.StartConfig{Registration: "reg-tok"}); err != nil {
		t.Fatal(err)
	}
	r.f.chowned, r.f.chownRecursive = nil, nil
	if fixed, err := r.b.HealPersistentVolumes(ctx); err != nil || fixed {
		t.Fatalf("healthy pool: fixed=%v err=%v", fixed, err)
	}
	if len(r.f.chowned) != 0 {
		t.Fatalf("healthy pool chowned: %v", r.f.chowned)
	}
	r.f.containers[PersistentPool].volOwner = "64000:64000"
	fixed, err := r.b.HealPersistentVolumes(ctx)
	if err != nil || !fixed {
		t.Fatalf("broken pool: fixed=%v err=%v", fixed, err)
	}
	if len(r.f.chowned) != 1 || r.f.chowned[0] != "1001:1001" || !r.f.chownRecursive[0] {
		t.Fatalf("chowned %v recursive %v", r.f.chowned, r.f.chownRecursive)
	}
	if fixed, err := r.b.HealPersistentVolumes(ctx); err != nil || fixed {
		t.Fatalf("after repair: fixed=%v err=%v", fixed, err)
	}
}

// CRSP597: no pool, or a stopped one, is left to its next start.
func TestHealPersistentVolumesSkipsNoPoolAndStoppedPool(t *testing.T) {
	r := newPersistentRig(t, 1001)
	if fixed, err := r.b.HealPersistentVolumes(ctx); err != nil || fixed {
		t.Fatalf("no pool: fixed=%v err=%v", fixed, err)
	}
	if _, err := r.b.StartPersistent(ctx, persistentSpec(), backend.StartConfig{Registration: "reg-tok"}); err != nil {
		t.Fatal(err)
	}
	c := r.f.containers[PersistentPool]
	c.running, c.volOwner = false, "64000:64000"
	r.f.chowned = nil
	if fixed, err := r.b.HealPersistentVolumes(ctx); err != nil || fixed || len(r.f.chowned) != 0 {
		t.Fatalf("stopped pool: fixed=%v err=%v chowned=%v", fixed, err, r.f.chowned)
	}
}
