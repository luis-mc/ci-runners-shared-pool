package container

import (
	"errors"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend"
)

func TestPackageFailureNamesThePackage(t *testing.T) {
	cause := errors.New("build failed (exit 1)")
	cases := []struct {
		name, log, want string
	}{
		{"package", "#7 3.1 E: Unable to locate package nosuchpkg\n#7 ERROR\nCRSP_PACKAGE_FAILED: nosuchpkg\n", "the package nosuchpkg did not install"},
		{"echoed command first", "#10 [3/4] RUN apt-get update || { echo \"CRSP_PACKAGE_FAILED: apt-get update (x)\" >&2; }; apt-get install \"$n\" || { echo \"CRSP_PACKAGE_FAILED: $n\"; }\n#10 7.350 CRSP_PACKAGE_FAILED: nosuchpkg\n#10 ERROR", "the package nosuchpkg did not install"},
		{"index", "CRSP_PACKAGE_FAILED: apt-get update (the package index could not be read)", "package list could not be read"},
		{"self-check", "dpkg: package gnupg is not installed\nCRSP_PACKAGE_FAILED: gnupg", "the package gnupg did not install"},
	}
	for _, c := range cases {
		err := PackageFailure(c.log, cause)
		if err == nil || !strings.Contains(err.Error(), c.want) || !errors.Is(err, cause) {
			t.Errorf("%s: %v", c.name, err)
		}
		if err != nil && !strings.Contains(err.Error(), "tools layer") {
			t.Errorf("%s: no plain words: %v", c.name, err)
		}
	}
	if got := PackageFailure("some other failure", cause); got != cause {
		t.Fatalf("other failures stay as they were: %v", got)
	}
	if PackageFailure("CRSP_PACKAGE_FAILED: x", nil) != nil {
		t.Fatal("no error stays no error")
	}
}

// TestExtrasBuildAsLastLayer: a pool with extra packages builds the base under
// its own tag, then the extra-packages layer on it, then removes only that tag.
func TestExtrasBuildAsLastLayer(t *testing.T) {
	r, root := stagedRig(t)
	img, err := r.b.PrepareImage(t.Context(), backend.ImageSpec{OS: "linux", Layers: []string{"node"}, Extras: []string{"rpm", "gnupg"}})
	if err != nil {
		t.Fatal(err)
	}
	key := keyOf(img.ID)
	out := r.f.text()
	base := ImageTag(key) + "-base"
	if !strings.Contains(out, "-t "+base+" ") {
		t.Fatalf("the base is not built under its own tag:\n%s", out)
	}
	layerCtx := filepath.Join(root, key, "layers", "extra-packages")
	if !strings.Contains(out, "--build-arg BASE_IMAGE="+base+" --build-arg EXTRA_PACKAGES=gnupg rpm "+layerCtx) {
		t.Fatalf("the layer does not build on the base:\n%s", out)
	}
	if !strings.Contains(out, "-t "+ImageTag(key)+" --label") || !strings.Contains(out, "docker rmi "+base) {
		t.Fatalf("final tag or cleanup missing:\n%s", out)
	}
	if _, ok := r.f.images[base]; ok {
		t.Fatal("the intermediate tag stays")
	}
	if _, ok := r.f.images[ImageTag(key)]; !ok {
		t.Fatal("the final image is missing")
	}
	if _, err := os.Stat(filepath.Join(root, key)); !os.IsNotExist(err) {
		t.Fatalf("build folder stays: %v", err)
	}
}

// TestNoExtrasNoExtraBuild: with no extra packages the base is the image, as before.
func TestNoExtrasNoExtraBuild(t *testing.T) {
	r, _ := stagedRig(t)
	r.image("node")
	if out := r.f.text(); strings.Contains(out, "-base --label") || strings.Contains(out, "docker rmi") {
		t.Fatalf("extra build without extras:\n%s", out)
	}
}

// TestExtrasKeyedBySet: the same set gives the same image (built once, shared by
// every repository with it); another set gives another image.
func TestExtrasKeyedBySet(t *testing.T) {
	r, _ := stagedRig(t)
	a := r.b.KeyFor(backend.ImageSpec{OS: "linux", Extras: []string{"rpm", "gnupg"}})
	b := r.b.KeyFor(backend.ImageSpec{OS: "linux", Extras: []string{"gnupg", "rpm", "rpm"}})
	c := r.b.KeyFor(backend.ImageSpec{OS: "linux", Extras: []string{"rpm"}})
	n := r.b.KeyFor(backend.ImageSpec{OS: "linux"})
	if a != b || a == c || a == n {
		t.Fatalf("keys: %s %s %s %s", a, b, c, n)
	}
}

// TestFailedLayerBuildNamesThePackage: a build that fails on a package ends the
// job's runner start with a plain message that names it, not a silent missing tool.
func TestFailedLayerBuildNamesThePackage(t *testing.T) {
	lines := append(append([]string{}, scripted[:5]...),
		"#9 [stage-1 3/4] RUN set -eu; for n in rpm nosuchpkg; do apt-get install ...",
		"#9 2.0 E: Unable to locate package nosuchpkg",
		"#9 2.1 CRSP_PACKAGE_FAILED: nosuchpkg",
		"#9 ERROR: process did not complete successfully: exit code: 1")
	r := streamRig(t, &streamCmd{lines: lines}, &fakeSink{})
	r.f.failBuild = "exit code: 1"
	_, err := r.b.PrepareImage(t.Context(), backend.ImageSpec{OS: "linux", Layers: []string{"node"}, Extras: []string{"nosuchpkg", "rpm"}})
	if err == nil || !strings.Contains(err.Error(), "the package nosuchpkg did not install") {
		t.Fatalf("error: %v", err)
	}
}
