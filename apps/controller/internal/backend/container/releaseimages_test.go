package container

import (
	"context"
	"slices"
	"strings"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend"
	"github.com/luis-mc/ci-runners-shared-pool/images"
)

// CRSP973, CRSP946
func TestPruneReleaseImagesKeepsCurrentPreviousInUseAndForeign(t *testing.T) {
	old := ProductVersion
	ProductVersion = "v0.10.0"
	t.Cleanup(func() { ProductVersion = old })
	r := newRig(t)
	at := func(day int) fakeImg { return fakeImg{at: time.Date(2026, 12, day, 0, 0, 0, 0, time.UTC)} }
	base, daemon := PublishedBaseRepo+"-amd64:", PublishedDockerdRepo+"-amd64:"
	kept := []string{
		base + "0.10.0", base + "0.9.0", // current and previous; 9 is older than 10
		base + "0.2.0", // a container runs on it
		base + "mine",  // not a release tag
		daemon + "0.10.0", daemon + "0.9.0",
		"crsp-dockerd:aaaaaaaaaaaa", "crsp-dockerd:bbbbbbbbbbbb", // no current key: the two newest
		"ghcr.io/someone/linux-base-amd64:0.1.0", "ubuntu:24.04", "my/crsp-dockerd:cccccccccccc", "crsp-dockerd:latest",
	}
	gone := []string{base + "0.1.0", base + "0.8.0", daemon + "0.8.0", "crsp-dockerd:dddddddddddd"}
	for i, ref := range append(slices.Clone(kept), gone...) {
		r.f.images[ref] = at(20 - i)
	}
	r.f.containers["someones"] = &fakeC{image: base + "0.2.0", args: []string{}}
	if _, err := r.b.PruneImages(context.Background(), 0); err != nil {
		t.Fatal(err)
	}
	for _, ref := range kept {
		if _, ok := r.f.images[ref]; !ok {
			t.Errorf("%s was removed", ref)
		}
	}
	for _, ref := range gone {
		if _, ok := r.f.images[ref]; ok {
			t.Errorf("%s was kept", ref)
		}
	}
	if strings.Contains(r.f.text(), "rmi --force") || strings.Contains(r.f.text(), "rmi -f") {
		t.Fatal("an image was forced away")
	}
}

// With a pool's daemon key known, it and one other stay.
func TestPruneReleaseImagesKeepsTheCurrentDaemonKey(t *testing.T) {
	r := newRig(t, func(c *Config) { c.Assets = images.FS })
	key, err := r.b.dockerdKey()
	if err != nil {
		t.Fatal(err)
	}
	at := func(day int) fakeImg { return fakeImg{at: time.Date(2026, 12, day, 0, 0, 0, 0, time.UTC)} }
	current, previous, older := DockerdImageTag(key), "crsp-dockerd:111111111111", "crsp-dockerd:222222222222"
	r.f.images[current], r.f.images[previous], r.f.images[older] = at(1), at(9), at(8)
	if err := r.b.pruneReleaseImages(context.Background()); err != nil {
		t.Fatal(err)
	}
	if len(r.f.images) != 2 || r.f.images[older] != (fakeImg{}) {
		t.Fatalf("%v", r.f.images)
	}
}

// When the engine cannot list the containers, no image is removed.
func TestPruneReleaseImagesFailsClosed(t *testing.T) {
	r := newRig(t)
	for _, v := range []string{"0.1.0", "0.2.0", "0.3.0", "0.4.0"} {
		r.f.images[PublishedBaseRepo+"-amd64:"+v] = fakeImg{}
	}
	r.f.psFail = "daemon down"
	if err := r.b.pruneReleaseImages(context.Background()); err == nil {
		t.Fatal("no error")
	}
	if len(r.f.images) != 4 {
		t.Fatalf("%v", r.f.images)
	}
}

// The build cache is held to the cap after a build; an old engine takes the old flag.
func TestBuildCacheIsCapped(t *testing.T) {
	r := newRig(t)
	if _, err := r.b.PrepareImage(context.Background(), backend.ImageSpec{OS: "linux"}); err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(r.f.text(), "docker builder prune --force --all --max-used-space 5GB") || strings.Contains(r.f.text(), "--keep-storage") {
		t.Fatal(r.f.text())
	}
}
