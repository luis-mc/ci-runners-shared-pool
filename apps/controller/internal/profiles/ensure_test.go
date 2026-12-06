package profiles

import (
	"context"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/registry"
)

// R5.204: the postgres service goes on a profile of the repository's own; a
// standard profile is never changed, and a second call changes nothing.
func TestEnsureServiceCopiesStandardProfileOnce(t *testing.T) {
	ctx := context.Background()
	st := seeded(t)
	if err := st.SetRepositoryProfile(ctx, "luis-mc/lan-link", "go"); err != nil {
		t.Fatal(err)
	}
	sv := Services{Store: st, Resolver: &Resolver{Store: st}}
	if has, err := sv.Has(ctx, "luis-mc/lan-link", "postgres"); err != nil || has {
		t.Fatalf("has %v %v", has, err)
	}
	changed, err := sv.Ensure(ctx, "luis-mc/Lan-Link", "postgres")
	if err != nil || !changed {
		t.Fatalf("ensure %v %v", changed, err)
	}
	got, _ := sv.Resolver.Pick(ctx, "luis-mc/lan-link", nil)
	if got.Kind != registry.KindCustom || got.Repository != "luis-mc/lan-link" || !hasService(got.Services, "postgres") {
		t.Fatalf("picked %+v", got)
	}
	if len(got.Toolchains) != 1 || got.Toolchains[0].Tool != "go" {
		t.Fatalf("the copy keeps the toolchains: %+v", got.Toolchains)
	}
	std, _ := st.Get(ctx, "go")
	if hasService(std.Services, "postgres") {
		t.Fatal("the standard profile was changed")
	}
	if changed, err := sv.Ensure(ctx, "luis-mc/lan-link", "postgres"); err != nil || changed {
		t.Fatalf("second call changed %v %v", changed, err)
	}
	if has, _ := sv.Has(ctx, "luis-mc/lan-link", "postgres"); !has {
		t.Fatal("Has says no after Ensure")
	}
}

func TestEnsureServiceOnARepositoryWithNoProfileUsesBase(t *testing.T) {
	ctx := context.Background()
	st := seeded(t)
	sv := Services{Store: st, Resolver: &Resolver{Store: st}}
	if changed, err := sv.Ensure(ctx, "luis-mc/x", "postgres"); err != nil || !changed {
		t.Fatalf("%v %v", changed, err)
	}
	got, _ := sv.Resolver.Pick(ctx, "luis-mc/x", nil)
	if got.BaseName != DefaultBase || !hasService(got.Services, "postgres") {
		t.Fatalf("%+v", got)
	}
	if _, err := sv.Ensure(ctx, "luis-mc/x", "nonsense"); err == nil {
		t.Fatal("an unknown service is refused")
	}
}
