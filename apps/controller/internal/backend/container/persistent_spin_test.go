package container

import (
	"strings"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend"
)

// CRSP802: the pool's supervisor never lets a listener spin.

func TestParsePersistentFoundReadsAListenerProblem(t *testing.T) {
	got := ParsePersistentFound("a|0||its listener could not connect to GitHub for 5 minutes: 401\nb|1|\nc|0|the registration of this runner was deleted at GitHub\n")
	if len(got) != 3 {
		t.Fatalf("%+v", got)
	}
	if got[0].Problem != "its listener could not connect to GitHub for 5 minutes: 401" || got[0].RegistrationLost || got[0].Running {
		t.Errorf("a: %+v", got[0])
	}
	if got[1].Problem != "" || got[2].Problem != "" || !got[2].RegistrationLost {
		t.Errorf("b, c: %+v %+v", got[1], got[2])
	}
}

func TestCleanUpRunsRemoveRunnerAfterWritingItAndNeverTheOldInlineRemoval(t *testing.T) {
	r, _ := startedPool(t)
	if err := r.b.cleanUpPersistent(ctx, "p1"); err != nil {
		t.Fatal(err)
	}
	all := r.f.text()
	if !strings.Contains(all, "exec "+PersistentPool+" sh "+StateDir+"/bin/remove-runner.sh p1") {
		t.Fatalf("the removal runs remove-runner.sh:\n%s", all)
	}
	if strings.Contains(all, "sleep 6") {
		t.Error("the removal waits for the listener, not for a fixed time")
	}
}

// A removal while the container is stopped used to be a silent success that
// left the runner's folder in the volume; the supervisor then started its
// listener again with dead credentials.
func TestCleanUpStartsAStoppedPoolInsteadOfLeavingTheFolderBehind(t *testing.T) {
	r, c := startedPool(t)
	c.running = false
	if err := r.b.cleanUpPersistent(ctx, "p1"); err != nil {
		t.Fatal(err)
	}
	if !c.running {
		t.Error("the pool was started so the folder could be removed")
	}
	if !strings.Contains(r.f.text(), "remove-runner.sh p1") {
		t.Error("the folder was not removed")
	}
}

func TestCleanUpOfAPoolThatIsGoneHasNothingToRemove(t *testing.T) {
	r := newPersistentRig(t, 64000)
	if err := r.b.cleanUpPersistent(ctx, "p1"); err != nil {
		t.Fatal(err)
	}
	if strings.Contains(r.f.text(), "remove-runner.sh") {
		t.Error("no container, no exec")
	}
}

func TestSyncWantedWritesTheManifestAndNeverAnEmptyOne(t *testing.T) {
	r, _ := startedPool(t)
	sent := func() []string {
		var got []string
		for i, c := range r.f.calls {
			if strings.HasSuffix(c, " sh "+StateDir+"/bin/manifest.sh") && strings.Contains(c, "exec -i") && !strings.Contains(c, " sh -c ") {
				got = append(got, r.f.stdins[i])
			}
		}
		return got
	}
	if err := r.b.SyncWanted(ctx, nil); err != nil {
		t.Fatal(err)
	}
	if err := r.b.SyncWanted(ctx, []string{"../bad", ""}); err != nil {
		t.Fatal(err)
	}
	if len(sent()) != 0 {
		t.Fatalf("an empty list is never sent: %q", sent())
	}
	if err := r.b.SyncWanted(ctx, []string{"gameroompc-pool-1-r1", "bad name", "gameroompc-pool-2-r1"}); err != nil {
		t.Fatal(err)
	}
	got := sent()
	if len(got) != 1 || got[0] != "gameroompc-pool-1-r1\ngameroompc-pool-2-r1\n" {
		t.Fatalf("only safe names go in: %q", got)
	}
}

func TestSyncWantedWithAStoppedPoolDoesNothing(t *testing.T) {
	r, c := startedPool(t)
	c.running = false
	before := len(r.f.calls)
	if err := r.b.SyncWanted(ctx, []string{"a"}); err != nil {
		t.Fatal(err)
	}
	for _, call := range r.f.calls[before:] {
		if strings.HasPrefix(call, "docker exec") {
			t.Errorf("exec into a stopped pool: %s", call)
		}
	}
}

func TestPersistentFilesIncludeTheNewScripts(t *testing.T) {
	have := map[string]bool{}
	for _, n := range persistentFiles {
		have[n] = true
	}
	for _, n := range []string{"manifest.sh", "remove-runner.sh"} {
		if !have[n] {
			t.Errorf("%s is not written to the state volume", n)
		}
	}
	_ = backend.Found{}
}
