package agent

import (
	"context"
	"os"
	"path/filepath"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend/container"
	agentv1 "github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/gen/agent/v1"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/hygiene"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runnercache"
)

type fixedRunners []CacheRunner

func (f fixedRunners) Runners(context.Context) ([]CacheRunner, error) { return f, nil }

// R5.90, R5.91: the agent reads the clean-up state and the size of the runner's
// own dependency folder; a runner whose hooks do not clean is left out.
func TestCleanStatusesReadStateAndDependencySize(t *testing.T) {
	root := t.TempDir()
	clean := filepath.Join(root, "clean")
	dirty := filepath.Join(root, "dirty")
	foreign := filepath.Join(root, "foreign")
	for _, d := range []string{clean, dirty, foreign} {
		if err := os.MkdirAll(filepath.Join(d, "cache", "npm"), 0o755); err != nil {
			t.Fatal(err)
		}
	}
	if err := os.WriteFile(filepath.Join(clean, "cache", "npm", "pkg"), make([]byte, 2048), 0o644); err != nil {
		t.Fatal(err)
	}
	for _, d := range []string{clean, dirty} {
		if err := hygiene.WriteKeep(sysFS{}, d, true); err != nil {
			t.Fatal(err)
		}
	}
	if err := hygiene.WriteState(sysFS{}, dirty, hygiene.State{UncleanReason: "left /tmp/x", At: time.Now()}); err != nil {
		t.Fatal(err)
	}
	got := CleanStatuses(context.Background(), fixedRunners{{Name: "clean", Folder: clean}, {Name: "dirty", Folder: dirty}, {Name: "foreign", Folder: foreign}}, runnercache.OSFS{})
	if len(got) != 2 {
		t.Fatalf("%d statuses, want 2 (a runner without our hooks is left out)", len(got))
	}
	if got[0].GetRunnerName() != "clean" || got[0].GetDependencyCacheBytes() != 2048 || got[0].GetUncleanReason() != "" {
		t.Fatalf("clean: %v", got[0])
	}
	if got[1].GetUncleanReason() != "left /tmp/x" {
		t.Fatalf("dirty: %v", got[1])
	}
}

type stuckContainer struct{ err error }

func (s stuckContainer) Clean(context.Context) ([]ContainerClean, error) { return nil, s.err }
func (s stuckContainer) Apply(context.Context, string, bool, bool) error { return s.err }

// OPS120: a Clean up now of a runner in a stuck pool container is answered with
// the plain wedge reason at once, not left for the controller's time limit.
func TestContainerCleanNowOfAStuckPoolReportsTheWedgeReason(t *testing.T) {
	var got []*agentv1.RunnerCleanStatus
	cfg := Config{Caches: FoundRunners{Container: stuckContainer{err: &container.PoolWedgedError{}}, Find: func(context.Context) ([]CacheRunner, error) { return nil, nil }}}
	cfg.Gate = NewGate(nil)
	cfg.defaults()
	l := &link{cfg: cfg, facts: &agentv1.Facts{Os: "linux"}}
	l.out = func(m *agentv1.SessionRequest) error {
		got = append(got, m.GetRunnerClean().GetRunners()...)
		return nil
	}
	l.applyHygiene(context.Background(), &agentv1.RunnerHygiene{RunnerName: "pool-2", CleanNow: true})
	if len(got) != 1 || got[0].GetRunnerName() != "pool-2" || !got[0].GetCleanedNow() || got[0].GetUncleanReason() != container.PoolWedgedReason {
		t.Fatalf("reported %v", got)
	}
	if !container.IsPoolWedgedReason(got[0].GetUncleanReason()) {
		t.Error("the controller cannot tell the reason")
	}
	// Any other error says nothing.
	got = nil
	l.cfg.Caches = FoundRunners{Container: stuckContainer{err: os.ErrNotExist}, Find: func(context.Context) ([]CacheRunner, error) { return nil, nil }}
	l.applyHygiene(context.Background(), &agentv1.RunnerHygiene{RunnerName: "pool-2", CleanNow: true})
	if len(got) != 0 {
		t.Fatalf("reported %v", got)
	}
}
