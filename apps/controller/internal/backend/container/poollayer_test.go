package container

import (
	"strings"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend"
)

// CRSP522: the agent's way into the pool for a layer. The scripts themselves
// are tested in images/persistent_layers_test.go.

// RunPoolLayer runs only the pool layer scripts, in the pool, as the pool user,
// with the package names on stdin; a pool that is not there is an error.
func TestRunPoolLayerRunsOnlyLayerScriptsInThePool(t *testing.T) {
	r := newPersistentRig(t, 64000)
	if _, _, err := r.b.RunPoolLayer(ctx, "layer-state.sh", []string{"browsers"}, ""); err == nil {
		t.Fatal("no pool: no error")
	}
	if _, err := r.b.StartPersistent(ctx, persistentSpec(), backend.StartConfig{Registration: "reg-tok"}); err != nil {
		t.Fatal(err)
	}
	c := r.f.containers[PersistentPool]
	if _, _, err := r.b.RunPoolLayer(ctx, "add-runner.sh", nil, ""); err == nil {
		t.Fatal("a script that is not a layer script ran")
	}
	c.files[StateDir+"/layer.out"] = "done 1.65.1\n"
	code, out, err := r.b.RunPoolLayer(ctx, "add-layer.sh", []string{"browsers", "1.65.1"}, "libnss3\nlibgbm1\n")
	if err != nil || code != 0 || out != "done 1.65.1\n" {
		t.Fatalf("add: %d %q %v", code, out, err)
	}
	if got := c.files[StateDir+"/layer.call"]; got != StateDir+"/bin/add-layer.sh browsers 1.65.1\nlibnss3\nlibgbm1\n" {
		t.Fatalf("call: %q", got)
	}
	if !strings.Contains(r.f.text(), "docker exec -i "+PersistentPool+" sh "+StateDir+"/bin/add-layer.sh browsers 1.65.1") {
		t.Fatalf("calls:\n%s", r.f.text())
	}
	c.files[StateDir+"/layer.fail"] = "x"
	if code, _, err := r.b.RunPoolLayer(ctx, "check-layer.sh", []string{"browsers", "1.65.1"}, ""); err != nil || code != 1 {
		t.Fatalf("failed check: %d %v", code, err)
	}
}
