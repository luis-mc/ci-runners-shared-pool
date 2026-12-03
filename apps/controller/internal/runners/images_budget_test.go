package runners

import (
	"testing"
	"time"
)

func TestImageKeyBuildAndArch(t *testing.T) {
	base := ImageKeyInput{Base: "linux-base", Layers: []string{"node"}}
	again := ImageKeyInput{Base: "linux-base", Layers: []string{"node"}}
	if ImageKey(base) != ImageKey(again) {
		t.Fatal("the key is not stable")
	}
	withBuild := base
	withBuild.Build = "aaaa"
	changed := base
	changed.Build = "aaab"
	arm := withBuild
	arm.Arch = "arm64"
	keys := map[string]bool{ImageKey(base): true, ImageKey(withBuild): true, ImageKey(changed): true, ImageKey(arm): true}
	if len(keys) != 4 {
		t.Fatalf("build hash and arch must each change the key: %v", keys)
	}
}

func TestBuildAllowedAndBudget(t *testing.T) {
	if ok, why := BuildAllowed(1000, 4000); ok || why == "" {
		t.Fatalf("below the floor: %v %q", ok, why)
	}
	if ok, _ := BuildAllowed(4000, 4000); !ok {
		t.Fatal("at the floor a build may start")
	}
	if got := DiskBudgetMB(80, 20, 20); got != 20 {
		t.Fatalf("budget: %d", got)
	}
}

func TestSelectPruneBudgetKeepsInUseAndProtected(t *testing.T) {
	at := func(h int) time.Time { return time.Date(2026, 12, 1, h, 0, 0, 0, time.UTC) }
	imgs := []Image{
		{Key: "old", OS: "linux", SizeMB: 900, CreatedAt: at(1)},
		{Key: "mid", OS: "linux", SizeMB: 900, CreatedAt: at(2)},
		{Key: "aside", OS: "linux", SizeMB: 900, CreatedAt: at(3)},
		{Key: "new", OS: "linux", SizeMB: 900, CreatedAt: at(4)},
	}
	del := SelectPruneBudget(imgs, map[string]bool{"old": true}, 10, 1000, map[string]bool{"aside": true})
	got := map[string]bool{}
	for _, d := range del {
		got[d.Key] = true
	}
	if got["old"] || got["aside"] || !got["mid"] || !got["new"] {
		t.Fatalf("pruned: %v", got)
	}
	if del := SelectPruneBudget(imgs, nil, 10, 0, nil); len(del) != 0 {
		t.Fatalf("no budget and under the count: %v", del)
	}
}
