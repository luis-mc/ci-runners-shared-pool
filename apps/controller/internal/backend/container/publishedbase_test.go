package container

import (
	"context"
	"strings"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend"
)

// IMG9, D218: the reference of the published base is per version and arch; a
// dev build has none.
func TestPublishedBaseRef(t *testing.T) {
	cases := []struct{ version, arch, want string }{
		{"1.4.2", "amd64", PublishedBaseRepo + "-amd64:1.4.2"},
		{"v1.4.2", "arm64", PublishedBaseRepo + "-arm64:1.4.2"},
		{"edge-abc1234", "amd64", PublishedBaseRepo + "-amd64:edge-abc1234"},
		{"dev", "amd64", ""},
		{"", "amd64", ""},
		{"1.4.2", "riscv", ""},
	}
	for _, c := range cases {
		if got := PublishedBaseRef(c.version, c.arch); got != c.want {
			t.Errorf("PublishedBaseRef(%q,%q) = %q, want %q", c.version, c.arch, got, c.want)
		}
		if got := PublishedBaseRef(c.version, c.arch); got != "" && ValidateImageRef(got) != nil {
			t.Errorf("%q is not a valid image reference", got)
		}
	}
}

// The build pulls the published base and builds on it; a failed pull builds the base here.
func TestBuildUsesPublishedBaseWhenPulled(t *testing.T) {
	r := newRig(t, func(c *Config) {
		c.PublishedBase = func(arch string) string { return PublishedBaseRef("1.4.2", arch) }
	})
	if _, err := r.b.PrepareImage(context.Background(), backend.ImageSpec{OS: "linux", Arch: "x64", Layers: []string{"node"}}); err != nil {
		t.Fatal(err)
	}
	text := r.f.text()
	want := "BASE_IMAGE=" + PublishedBaseRepo + "-amd64:1.4.2"
	if !strings.Contains(text, "docker pull "+PublishedBaseRepo+"-amd64:1.4.2") || !strings.Contains(text, want) {
		t.Fatalf("the base is pulled and used:\n%s", text)
	}
}

func TestBuildFallsBackWhenPublishedBaseIsMissing(t *testing.T) {
	r := newRig(t, func(c *Config) {
		c.PublishedBase = func(arch string) string { return PublishedBaseRef("1.4.2", arch) }
	})
	r.f.pullFail = 1
	if _, err := r.b.PrepareImage(context.Background(), backend.ImageSpec{OS: "linux", Arch: "x64", Layers: []string{"node"}}); err != nil {
		t.Fatalf("a missing published base must not fail the build: %v", err)
	}
	if text := r.f.text(); strings.Contains(text, "BASE_IMAGE=") || !strings.Contains(text, "docker build") {
		t.Fatalf("the base is built here:\n%s", text)
	}
}
