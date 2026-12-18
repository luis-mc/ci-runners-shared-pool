package main

import (
	"context"
	"fmt"
	"reflect"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend/container"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/profiles"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/registry"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/repos"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runners"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/store"
)

type namesByID map[int64]string

func (n namesByID) GetRepository(_ context.Context, id int64) (repos.Repository, error) {
	if v, ok := n[id]; ok {
		return repos.Repository{ID: id, FullName: v}, nil
	}
	return repos.Repository{}, fmt.Errorf("no repository %d", id)
}

// CRSP457 (registry R5.77, owner decision D197): the profile a repository
// resolves to decides the layers of its pool image. comics-organizer on the
// standard rust-cross profile gets llvm; a repository on the base profile
// gets none. The layers reach the image key (runners R5.33) and the build.
func TestProfileLayersReachThePoolImage(t *testing.T) {
	ctx := context.Background()
	db, err := store.OpenForTests(ctx, t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = db.Close() })
	ps := db.Profiles()
	if err := profiles.Seed(ctx, ps); err != nil {
		t.Fatal(err)
	}
	if err := ps.SetRepositoryProfile(ctx, "luis-mc/comics-organizer", "rust-cross"); err != nil {
		t.Fatal(err)
	}
	if err := ps.SetRepositoryProfile(ctx, "luis-mc/app", profiles.BaseProfileID); err != nil {
		t.Fatal(err)
	}
	pool := profilePoolSettings(&profiles.Resolver{Store: ps}, namesByID{1: "luis-mc/comics-organizer", 2: "luis-mc/app", 3: "luis-mc/unchosen"})

	rust, err := pool(ctx, runners.Scope{Kind: "repository", RepositoryID: 1})
	if err != nil {
		t.Fatal(err)
	}
	if !reflect.DeepEqual(rust.Layers, []string{"llvm"}) {
		t.Fatalf("comics-organizer layers = %v, want [llvm]", rust.Layers)
	}
	for _, id := range []int64{2, 3} { // the base profile, and a repository that chose nothing
		base, err := pool(ctx, runners.Scope{Kind: "repository", RepositoryID: id})
		if err != nil {
			t.Fatal(err)
		}
		if len(base.Layers) != 0 {
			t.Fatalf("repository %d layers = %v, want none", id, base.Layers)
		}
	}

	// The spec of the pool start carries the layers; the image key and the
	// image tag follow them (R5.33), so the two repositories do not share an image.
	withLLVM := runners.ImageKey(runners.ImageKeyInput{Base: "ubuntu", Layers: rust.Layers})
	without := runners.ImageKey(runners.ImageKeyInput{Base: "ubuntu"})
	if withLLVM == without || container.ImageTag(withLLVM) == container.ImageTag(without) {
		t.Fatalf("layers do not change the image key: %s", withLLVM)
	}
}

// The standard rust-cross profile adds llvm, and the profile ref (what the
// registry key reads, R5.23) differs from the base profile's by a layer pin.
func TestRustCrossProfileAddsLLVM(t *testing.T) {
	byID := map[string]profiles.Profile{}
	for _, p := range profiles.Defaults() {
		byID[p.ID] = p
	}
	if got := byID["rust-cross"].Layers; !reflect.DeepEqual(got, []string{"llvm"}) {
		t.Fatalf("rust-cross layers = %v", got)
	}
	if got := byID["rust-cross"].Ref().Pins[profiles.LayerPinPrefix+"llvm"]; got == "" {
		t.Fatal("the llvm layer is not in the key pins of rust-cross")
	}
	if len(byID[profiles.BaseProfileID].Layers) != 0 || len(byID["node-web"].Layers) != 0 {
		t.Fatal("only rust-cross adds a layer")
	}
}

// CRSP456 (runners R5.183, owner decision D200): the services of the profile a
// repository resolves to reach the pool start; a base-profile repository and
// one that chose nothing get none.
func TestProfileServicesReachThePoolStart(t *testing.T) {
	ctx := context.Background()
	db, err := store.OpenForTests(ctx, t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = db.Close() })
	ps := db.Profiles()
	if err := profiles.Seed(ctx, ps); err != nil {
		t.Fatal(err)
	}
	with := profiles.Profile{ID: "with-services", Kind: registry.KindStandard, Title: "With services", BaseName: profiles.DefaultBase,
		Services: []profiles.Service{{Name: "redis"}, {Name: "mysql"}}}
	if err := ps.Put(ctx, with); err != nil {
		t.Fatal(err)
	}
	if err := ps.SetRepositoryProfile(ctx, "luis-mc/api", "with-services"); err != nil {
		t.Fatal(err)
	}
	if err := ps.SetRepositoryProfile(ctx, "luis-mc/app", profiles.BaseProfileID); err != nil {
		t.Fatal(err)
	}
	pool := profilePoolSettings(&profiles.Resolver{Store: ps}, namesByID{1: "luis-mc/api", 2: "luis-mc/app", 3: "luis-mc/unchosen"})

	got, err := pool(ctx, runners.Scope{Kind: "repository", RepositoryID: 1})
	if err != nil {
		t.Fatal(err)
	}
	var names []string
	for _, s := range got.Services {
		names = append(names, s.Name)
	}
	if !reflect.DeepEqual(names, []string{"redis", "mysql"}) {
		t.Fatalf("services of the repository = %v", names)
	}
	for _, id := range []int64{2, 3} {
		none, err := pool(ctx, runners.Scope{Kind: "repository", RepositoryID: id})
		if err != nil {
			t.Fatal(err)
		}
		if len(none.Services) != 0 {
			t.Fatalf("repository %d services = %v, want none", id, none.Services)
		}
	}
}

type namesWithPolicy struct {
	namesByID
	on map[int64]bool
}

func (n namesWithPolicy) GetPolicy(_ context.Context, id int64) (repos.Policy, error) {
	return repos.Policy{JobDatabase: n.on[id]}, nil
}

// R5.205 (CRSP652, LOOK444): the rule "A database for each job" is still given
// to a native runner (JobDatabase); it no longer opens a database for a job in
// a container, which gets one from what its workflow asks for (D778).
func TestJobDatabaseRuleGivesTheRunnerADatabase(t *testing.T) {
	ctx := context.Background()
	db, err := store.OpenForTests(ctx, t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = db.Close() })
	if err := profiles.Seed(ctx, db.Profiles()); err != nil {
		t.Fatal(err)
	}
	pool := profilePoolSettings(&profiles.Resolver{Store: db.Profiles()},
		namesWithPolicy{namesByID{1: "luis-mc/lan-link", 2: "luis-mc/app"}, map[int64]bool{1: true}})
	on, err := pool(ctx, runners.Scope{Kind: "repository", RepositoryID: 1})
	if err != nil || !on.JobDatabase || on.Database != nil {
		t.Fatalf("rule on: %+v %v", on, err)
	}
	off, err := pool(ctx, runners.Scope{Kind: "repository", RepositoryID: 2})
	if err != nil || off.JobDatabase || off.Database != nil {
		t.Fatalf("rule off: %+v %v", off, err)
	}
}
