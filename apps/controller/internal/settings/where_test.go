package settings

import (
	"context"
	"reflect"
	"testing"
)

// LOOK445: the rule for a system no machine offers, the labeled place and the labels of each system.
func TestWhereJobsRunRowsRoundTrip(t *testing.T) {
	s, _ := setup(t)
	ctx := context.Background()
	got, err := s.Get(ctx)
	if err != nil || got.OverflowMissingSystem != MissingFail {
		t.Fatalf("default %q %v", got.OverflowMissingSystem, err)
	}
	send := MissingSend
	targets := []OverflowTarget{
		{Kind: TargetGitHubHosted, Enabled: true, SystemLabels: map[string]string{"linux": " big-linux ", "windows": ""}},
		{Kind: TargetLabeled, Enabled: true, Label: "linux-big", PriceUSDPerMinute: 0.01},
	}
	if _, err := s.Update(ctx, owner, Patch{OverflowMissingSystem: &send, OverflowTargets: &targets}); err != nil {
		t.Fatal(err)
	}
	got, _ = s.Get(ctx)
	if got.OverflowMissingSystem != MissingSend || len(got.OverflowTargets) != 2 {
		t.Fatalf("%+v", got)
	}
	if want := map[string]string{"linux": "big-linux"}; !reflect.DeepEqual(got.OverflowTargets[0].SystemLabels, want) {
		t.Fatalf("labels %v", got.OverflowTargets[0].SystemLabels)
	}
}

func TestWhereJobsRunRowsRefuseBadValues(t *testing.T) {
	s, _ := setup(t)
	ctx := context.Background()
	bad := "maybe"
	if _, err := s.Update(ctx, owner, Patch{OverflowMissingSystem: &bad}); err == nil {
		t.Fatal("bad missing_system accepted")
	}
	for _, ts := range [][]OverflowTarget{
		{{Kind: TargetLabeled, Enabled: true}},
		{{Kind: TargetGitHubHosted, SystemLabels: map[string]string{"linux": "a b"}}},
		{{Kind: TargetGitHubHosted, SystemLabels: map[string]string{"plan9": "x"}}},
	} {
		if _, err := s.Update(ctx, owner, Patch{OverflowTargets: &ts}); err == nil {
			t.Fatalf("accepted %+v", ts)
		}
	}
}
