package runners

import (
	"context"
	"errors"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/github"
)

// OPS126: a registration whose state folder in the pool container is gone
// cannot run its own deregistration. The controller deletes it on GitHub with
// its own access, the removal goes on, and the pool runner record is deleted.
func TestRemovingAPoolWhoseRegistrationStateIsGoneFinishes(t *testing.T) {
	ctx := context.Background()
	repos := []PoolRepo{repo(1, "a"), repo(2, "b")}
	r, p := poolRig(t, &repos)
	var kid Record
	for _, k := range r.list(t) {
		if k.PoolRunnerID == p.ID {
			kid = k
		}
	}
	r.gh.runners = []github.Runner{{ID: 88, Name: kid.Name, Status: "offline"}}
	r.ag.rmErrFor = map[string]error{kid.ID: errors.New("deregister failed (exit 2): sh: 1: cd: can't cd to /state/" + kid.Name)}
	_, finish, err := r.svc.BeginRemove(ctx, p.ID, true, "u")
	if err != nil {
		t.Fatal(err)
	}
	if err := finish(ctx); err != nil {
		t.Fatalf("removal failed: %v", err)
	}
	if left := r.list(t); len(left) != 0 {
		t.Errorf("records left: %+v", left)
	}
	found := false
	for _, id := range r.gh.deleted {
		found = found || id == 88
	}
	if !found {
		t.Errorf("GitHub delete calls = %v, want one for 88", r.gh.deleted)
	}
}
