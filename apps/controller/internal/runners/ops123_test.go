package runners

import (
	"context"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/github"
)

// OPS123 (d): when crsp registers a runner again, GitHub keeps the earlier
// offline registration of the same name beside the new one. The sweep removes
// that old one, and only that one.
func TestSweepRemovesTheOldRegistrationOfAReplacedRunner(t *testing.T) {
	ctx := context.Background()
	r, reg := poolRegRig(t, Idle, "")
	reg.Name = "box-pool-2-r1378816711"
	reg.GitHubRunnerID = 100
	reg.Managed = true
	if err := r.store.InsertRunner(ctx, reg); err != nil {
		t.Fatal(err)
	}
	r.gh.runners = []github.Runner{
		{ID: 100, Name: reg.Name, Status: "online"},                        // the registration crsp keeps
		{ID: 99, Name: reg.Name, Status: "offline"},                        // the old one: removed
		{ID: 98, Name: reg.Name, Status: "offline", Busy: true},            // busy: left
		{ID: 97, Name: "box-pool-2-r5", Status: "online"},                  // another name: left
		{ID: 96, Name: "box-pool-2-notes-r1378816711x", Status: "offline"}, // not the shape
	}
	r.svc.PoolRepos = func(context.Context) ([]PoolRepo, error) {
		return []PoolRepo{{ID: 1378816711, FullName: "a/b", Scope: Scope{Kind: "repository", RepositoryID: 1378816711}}}, nil
	}
	got, err := r.svc.SweepStaleRegistrations(ctx, "recovery")
	if err != nil {
		t.Fatal(err)
	}
	if len(got) != 1 || len(r.gh.deleted) != 1 || r.gh.deleted[0] != 99 {
		t.Fatalf("removed %v deleted %v, want only the old registration 99", got, r.gh.deleted)
	}
}

// OPS123 (d): the registration the record points at is never removed, even when
// it is offline, and nothing is removed when GitHub does not list it (the new
// registration is not proven).
func TestSweepKeepsTheRegistrationOfTheRecord(t *testing.T) {
	ctx := context.Background()
	r, reg := poolRegRig(t, Idle, "")
	reg.Name = "box-pool-2-r1378816711"
	reg.GitHubRunnerID = 100
	reg.Managed = true
	if err := r.store.InsertRunner(ctx, reg); err != nil {
		t.Fatal(err)
	}
	r.svc.PoolRepos = func(context.Context) ([]PoolRepo, error) {
		return []PoolRepo{{ID: 1378816711, FullName: "a/b", Scope: Scope{Kind: "repository", RepositoryID: 1378816711}}}, nil
	}
	r.gh.runners = []github.Runner{{ID: 100, Name: reg.Name, Status: "offline"}, {ID: 99, Name: reg.Name, Status: "offline"}}
	if _, err := r.svc.SweepStaleRegistrations(ctx, "recovery"); err != nil {
		t.Fatal(err)
	}
	if len(r.gh.deleted) != 1 || r.gh.deleted[0] != 99 {
		t.Fatalf("deleted %v, want only 99", r.gh.deleted)
	}
	r.gh.deleted = nil
	r.gh.runners = []github.Runner{{ID: 99, Name: reg.Name, Status: "offline"}}
	if _, err := r.svc.SweepStaleRegistrations(ctx, "recovery"); err != nil {
		t.Fatal(err)
	}
	if len(r.gh.deleted) != 0 {
		t.Fatalf("the record's registration is not listed: deleted %v", r.gh.deleted)
	}
}
