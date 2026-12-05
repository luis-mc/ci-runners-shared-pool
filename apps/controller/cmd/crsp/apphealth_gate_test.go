package main

import (
	"context"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/github"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/repos"
)

// R5.6: while the App or its key is gone, the poller has no targets and the
// loops are not ready; a running job is not in either list.
func TestGitHubWorkStopsWhileTheAppIsGone(t *testing.T) {
	gh := github.New(github.Config{})
	gh.UseApp(7, "Iv23liFAKECLIENTID00")
	gone := false
	tasks := githubLoopTasks(gh, nil, nil, func() bool { return gone })
	if !tasks.Ready() {
		t.Fatal("a live App: the loops run")
	}
	gone = true
	if tasks.Ready() {
		t.Fatal("a gone App: the loops stop")
	}
	d := &demandRunner{gh: gh, env: demandEnv{appGone: func() bool { return gone }}}
	if ts, err := d.targets(context.Background()); err != nil || len(ts) != 0 {
		t.Fatalf("a gone App: nothing is polled: %v %v", ts, err)
	}
}

// CRSP663: the job poller does not wait for a machine. With no machine online the repositories with the pool on
// are still polled, so the Jobs section and the Overview learn new runs; only the scale set needs a host.
func TestJobPollerTargetsDoNotNeedAHost(t *testing.T) {
	gh := github.New(github.Config{})
	gh.UseApp(7, "Iv23liFAKECLIENTID00")
	st := repos.NewMemStore()
	if err := st.UpsertRepository(context.Background(), repos.Repository{ID: 1, InstallationID: 5, FullName: "o/r", Owner: "o", Name: "r", PoolOn: true}); err != nil {
		t.Fatal(err)
	}
	d := &demandRunner{gh: gh, env: demandEnv{repos: st, machines: fakeMachines{}}}
	ts, err := d.targets(context.Background())
	if err != nil || len(ts) != 1 || ts[0].Owner != "o" || ts[0].Repo != "r" {
		t.Fatalf("no machine online, the pool repository is still polled: %v %v", ts, err)
	}
}
