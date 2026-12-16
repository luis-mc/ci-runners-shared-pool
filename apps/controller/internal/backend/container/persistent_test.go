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
	a := ownVolumesArgs("img", 1001, nil)
	if !slices.Contains(a, "--network") || !slices.Contains(a, "CHOWN") || slices.Contains(a, "--privileged") {
		t.Fatalf("%v", a)
	}
	// CRSP635: the capability set is unchanged (only CHOWN is added) and no tree
	// of the volumes is named in the arguments.
	if n := strings.Count(strings.Join(a, " "), "--cap-add"); n != 1 {
		t.Errorf("%d capabilities added: %v", n, a)
	}
	if slices.Contains(a, "-R") || slices.Contains(a, "chown") {
		t.Errorf("the arguments run chown themselves, not the script: %v", a)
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

// OPS62, CRSP635: a pool that exists with the right owner is left alone (no
// one-shot container at all); one with a wrong owner has its volumes given to
// its own uid again, runner folder by runner folder.
func TestExistingPersistentPoolVolumesAreRepairedOnlyWhenWrong(t *testing.T) {
	r := newPersistentRig(t, 64000)
	if _, err := r.b.StartPersistent(ctx, persistentSpec(), backend.StartConfig{Registration: "reg-tok"}); err != nil {
		t.Fatal(err)
	}
	r.f.chowned, r.f.chownScope = nil, nil
	if _, err := r.b.StartPersistent(ctx, persistentSpec(), backend.StartConfig{Registration: "reg-tok"}); err != nil {
		t.Fatalf("second start: %v", err)
	}
	if len(r.f.chowned) != 0 {
		t.Fatalf("the right owner was chowned again: %v", r.f.chowned)
	}
	r.f.containers[PersistentPool].volOwner = "1001:1001"
	if _, err := r.b.StartPersistent(ctx, persistentSpec(), backend.StartConfig{Registration: "reg-tok"}); err != nil {
		t.Fatalf("third start: %v", err)
	}
	if len(r.f.chowned) != 1 || r.f.chowned[0] != "64000:64000" || len(r.f.chownScope[0]) != 0 {
		t.Errorf("volumes owned as %v scope %v, want [64000:64000] and every runner folder", r.f.chowned, r.f.chownScope)
	}
}

// CRSP635: with the right top owner, only the runner being added is looked at,
// and only when its own folder belongs to someone else.
func TestAddScopesTheOwnerStepToTheRunnerBeingAdded(t *testing.T) {
	r := newPersistentRig(t, 64000)
	if _, err := r.b.StartPersistent(ctx, persistentSpec(), backend.StartConfig{Registration: "reg-tok"}); err != nil {
		t.Fatal(err)
	}
	c := r.f.containers[PersistentPool]
	c.folders = map[string]string{"p1": "64000", "other": "1001"}
	r.f.chowned, r.f.chownScope = nil, nil
	if _, err := r.b.StartPersistent(ctx, persistentSpec(), backend.StartConfig{Registration: "reg-tok"}); err != nil {
		t.Fatal(err)
	}
	if len(r.f.chowned) != 0 {
		t.Fatalf("a folder with the right owner was chowned: %v %v", r.f.chowned, r.f.chownScope)
	}
	c.folders["p1"] = "1001"
	if _, err := r.b.StartPersistent(ctx, persistentSpec(), backend.StartConfig{Registration: "reg-tok"}); err != nil {
		t.Fatal(err)
	}
	if len(r.f.chownScope) != 1 || !slices.Equal(r.f.chownScope[0], []string{"p1"}) {
		t.Fatalf("scope %v, want only p1", r.f.chownScope)
	}
	if c.folders["other"] != "1001" {
		t.Error("another runner's folder was touched")
	}
}

// CRSP635: the script that runs in the one-shot container never walks /state,
// /deps or the layers as a tree: the one recursive chown is on one runner folder.
func TestOwnVolumesScriptHasOneRecursiveChownOnARunnerFolder(t *testing.T) {
	body := ownVolumesScript()
	var rec []string
	for _, ln := range strings.Split(body, "\n") {
		if t := strings.TrimSpace(ln); strings.Contains(t, "chown -R") && !strings.HasPrefix(t, "#") {
			rec = append(rec, t)
		}
	}
	if len(rec) != 1 || !strings.Contains(rec[0], `"$own" "$d"`) {
		t.Fatalf("recursive chown lines: %v", rec)
	}
	if strings.Contains(body, `-R "$own" "$DEPS/layers`) || strings.Contains(body, `-R "$own" "$STATE"`) || strings.Contains(body, `-R "$own" "$DEPS"`) {
		t.Error("a whole volume or the layers are walked")
	}
}

// CRSP635: a runner folder the owner step cannot give away (a damaged disk)
// never fails the add; its damaged files are set aside and the add goes on.
func TestAddSetsAsideARunnerFolderTheOwnerStepCouldNotGiveAway(t *testing.T) {
	r := newPersistentRig(t, 64000)
	if _, err := r.b.StartPersistent(ctx, persistentSpec(), backend.StartConfig{Registration: "reg-tok"}); err != nil {
		t.Fatal(err)
	}
	c := r.f.containers[PersistentPool]
	c.volOwner = "1001:1001"
	c.folders = map[string]string{"pool-4-r1": "1001", "pool-4-r2": "1001"}
	r.f.failOwn = map[string]string{"pool-4-r1": "externals/node20/bin/node: Bad message", "pool-4-r2": "x: Operation not permitted"}
	r.f.damaged = map[string]bool{"pool-4-r1": true}
	h, err := r.b.StartPersistent(ctx, persistentSpec(), backend.StartConfig{Registration: "reg-tok"})
	if err != nil {
		t.Fatalf("a damaged folder of another runner failed the add: %v", err)
	}
	if len(h.SetAside) != 1 || h.SetAside[0].Name != "pool-4-r1" || !strings.Contains(h.SetAside[0].Reason, "set aside") || !strings.Contains(h.SetAside[0].Path, ".damaged/pool-4-r1.") {
		t.Fatalf("set aside: %+v", h.SetAside)
	}
	if _, there := c.folders["pool-4-r1"]; there {
		t.Error("the damaged folder is still in place")
	}
	if !slices.Contains(r.f.checked, "pool-4-r2") {
		t.Errorf("a failed folder was not looked at: %v", r.f.checked)
	}
	if _, there := c.folders["pool-4-r2"]; !there {
		t.Error("a folder that is not damaged was moved")
	}
}

// CRSP635: the runner's own damaged leftovers are set aside before it registers.
func TestStartPersistentSetsAsideItsOwnDamagedFolder(t *testing.T) {
	r := newPersistentRig(t, 64000)
	if _, err := r.b.StartPersistent(ctx, persistentSpec(), backend.StartConfig{Registration: "reg-tok"}); err != nil {
		t.Fatal(err)
	}
	r.f.damaged = map[string]bool{"p1": true}
	r.f.containers[PersistentPool].folders = map[string]string{"p1": "64000"}
	h, err := r.b.StartPersistent(ctx, persistentSpec(), backend.StartConfig{Registration: "reg-tok"})
	if err != nil || len(h.SetAside) != 1 || h.SetAside[0].Name != "p1" {
		t.Fatalf("h=%+v err=%v", h, err)
	}
	calls := r.f.text()
	if strings.Index(calls, "check-runner.sh p1") > strings.LastIndex(calls, "add-runner.sh p1") {
		t.Errorf("the check came after the register:\n%s", calls)
	}
}

// CRSP635: a pool with no folders, or none running, reports none.
func TestPersistentFoldersListsRunnerFoldersOnly(t *testing.T) {
	r := newPersistentRig(t, 64000)
	if got, err := r.b.PersistentFolders(ctx); err != nil || len(got) != 0 {
		t.Fatalf("no pool: %v %v", got, err)
	}
	if _, err := r.b.StartPersistent(ctx, persistentSpec(), backend.StartConfig{Registration: "reg-tok"}); err != nil {
		t.Fatal(err)
	}
	r.f.containers[PersistentPool].folders = map[string]string{"box-pool-3-r9": "64000", "box-pool-4-g-acme": "64000"}
	got, err := r.b.PersistentFolders(ctx)
	if err != nil || !slices.Equal(got, []string{"box-pool-3-r9", "box-pool-4-g-acme"}) {
		t.Fatalf("%v %v", got, err)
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
func TestSwapChownsVolumesWhenTheUIDChanges(t *testing.T) {
	r := newRig(t, func(*Config) {})
	r.f.containers[PersistentPool] = &fakeC{running: true, key: "old", image: "crsp-pool:old", files: map[string]string{},
		args: []string{"run", "--user", "64000:64000"}}
	// An old container with an unusable user (root) forces the fallback uid.
	r.f.containers[PersistentPool].args = []string{"run", "--user", "0:0"}
	var res RefreshResult
	if err := r.b.swap(ctx, "", "", PersistentPool, "old", "crsp-pool:new0001", &res); err != nil {
		t.Fatal(err)
	}
	if len(r.f.chowned) != 1 || r.f.chowned[0] != "1001:1001" || len(r.f.chownScope[0]) != 0 {
		t.Fatalf("chowned %v scope %v", r.f.chowned, r.f.chownScope)
	}
	if got := r.f.containers[PersistentPool].user(); got != "1001:1001" {
		t.Errorf("pool runs as %q", got)
	}
}

// CRSP597: a running pool whose volumes belong to another uid is repaired
// runner folder by runner folder; a healthy one is left alone.
func TestHealPersistentVolumes(t *testing.T) {
	r := newPersistentRig(t, 1001)
	if _, err := r.b.StartPersistent(ctx, persistentSpec(), backend.StartConfig{Registration: "reg-tok"}); err != nil {
		t.Fatal(err)
	}
	r.f.chowned, r.f.chownScope = nil, nil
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
	if len(r.f.chowned) != 1 || r.f.chowned[0] != "1001:1001" || len(r.f.chownScope[0]) != 0 {
		t.Fatalf("chowned %v scope %v", r.f.chowned, r.f.chownScope)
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

// CRSP755: after a controller restart nothing in memory knows the pool caps;
// the swap keeps those of the container it replaces.
func TestSwapKeepsThePoolCaps(t *testing.T) {
	r := newRig(t, func(c *Config) { c.Limits = Limits{} }) // the machine pool size is not known yet
	r.f.containers[PersistentPool] = &fakeC{running: true, key: "old", image: "crsp-pool:old", files: map[string]string{},
		args: []string{"run", "--user", "64000:64000", "--memory", "8192m", "--memory-swap", "8192m", "--cpus", "4"}}
	var res RefreshResult
	if err := r.b.swap(ctx, "", "", PersistentPool, "old", "crsp-pool:new0001", &res); err != nil {
		t.Fatal(err)
	}
	got := runArgsOf(t, r.f.containers[PersistentPool])
	if !strings.Contains(got, "--cpus 4") || !strings.Contains(got, "--memory 8192m") {
		t.Fatalf("the swapped pool lost its caps: %s", got)
	}
}

// CRSP755: caps the controller knows win over those of the old container.
func TestSwapPrefersTheKnownCaps(t *testing.T) {
	r := newRig(t, func(c *Config) { c.Limits = Limits{} }) // the machine pool size is not known yet
	r.b.rec.limits = &Limits{CPUs: 2, MemoryMB: 4096}
	r.f.containers[PersistentPool] = &fakeC{running: true, key: "old", image: "crsp-pool:old", files: map[string]string{},
		args: []string{"run", "--user", "64000:64000", "--memory", "8192m", "--memory-swap", "8192m", "--cpus", "4"}}
	var res RefreshResult
	if err := r.b.swap(ctx, "", "", PersistentPool, "old", "crsp-pool:new0001", &res); err != nil {
		t.Fatal(err)
	}
	got := runArgsOf(t, r.f.containers[PersistentPool])
	if !strings.Contains(got, "--cpus 2") || !strings.Contains(got, "--memory 4096m") {
		t.Fatalf("known caps not used: %s", got)
	}
}

// OPS123: CleanRunner runs clean.sh job-completed for the runner inside the
// pool container, as the container's own user, and refuses a name that is not
// a plain runner name.
func TestCleanRunnerRunsTheCleanUpScriptInThePool(t *testing.T) {
	r := newPersistentRig(t, 64000)
	if _, err := r.b.StartPersistent(ctx, persistentSpec(), backend.StartConfig{Registration: "reg-tok"}); err != nil {
		t.Fatal(err)
	}
	before := len(r.f.calls)
	if err := r.b.CleanRunner(ctx, "p1"); err != nil {
		t.Fatal(err)
	}
	var seen string
	for _, c := range r.f.calls[before:] {
		if strings.Contains(c, "clean.sh") {
			seen = c
		}
	}
	if seen == "" || !strings.Contains(seen, "job-completed") || !strings.Contains(seen, "docker exec "+PersistentPool) || strings.Contains(seen, " -u ") {
		t.Fatalf("clean-up call: %q", seen)
	}
	if err := r.b.CleanRunner(ctx, "../x"); err == nil {
		t.Fatal("a name with a path was accepted")
	}
}
