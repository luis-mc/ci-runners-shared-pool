package container

import (
	"context"
	"strings"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runners"
)

func spec(layers ...string) backend.ImageSpec {
	return backend.ImageSpec{OS: "linux", Layers: layers}
}

// IMG9: the list carries the version label and says which image a pool container runs on.
func TestListImagesCarriesVersionAndUse(t *testing.T) {
	old := ProductVersion
	ProductVersion = "1.4.2"
	t.Cleanup(func() { ProductVersion = old })
	r := newRig(t)
	ctx := context.Background()
	if _, err := r.b.PrepareImage(ctx, spec("node")); err != nil {
		t.Fatal(err)
	}
	if _, err := r.b.PrepareImage(ctx, spec("go")); err != nil {
		t.Fatal(err)
	}
	keyGo := r.b.KeyFor(spec("go"))
	r.f.containers = map[string]*fakeC{"crsp-pool-x": {image: ImageTag(keyGo)}}
	imgs, err := r.b.ListImages(ctx)
	if err != nil || len(imgs) != 2 {
		t.Fatalf("%v %+v", err, imgs)
	}
	for _, im := range imgs {
		if im.Version != "1.4.2" {
			t.Errorf("version of %s: %q", im.Key, im.Version)
		}
		if im.InUse != (im.Key == keyGo) {
			t.Errorf("in use of %s: %v", im.Key, im.InUse)
		}
	}
}

// A build that fails shows as failed with its reason until the key builds again;
// a rebuild builds again even when the image is there, without the cache.
func TestFailedBuildShowsAndRebuildIsForced(t *testing.T) {
	r := newRig(t)
	ctx := context.Background()
	r.f.failBuild = "no space left on device"
	if _, err := r.b.PrepareImage(ctx, spec("node")); err == nil {
		t.Fatal("the build must fail")
	}
	imgs, _ := r.b.ListImages(ctx)
	if len(imgs) != 1 || imgs[0].State != runners.ImageFailed || !strings.Contains(imgs[0].Error, "no space") {
		t.Fatalf("failed row: %+v", imgs)
	}
	r.f.failBuild = ""
	if err := r.b.RebuildImage(ctx, spec("node")); err != nil {
		t.Fatal(err)
	}
	imgs, _ = r.b.ListImages(ctx)
	if len(imgs) != 1 || imgs[0].State != "" {
		t.Fatalf("after the rebuild the image is there: %+v", imgs)
	}
	before := strings.Count(r.f.text(), "docker build --")
	if err := r.b.RebuildImage(ctx, spec("node")); err != nil {
		t.Fatal(err)
	}
	text := r.f.text()
	if strings.Count(text, "docker build --") != before+1 || !strings.Contains(text, "--no-cache") {
		t.Fatalf("a rebuild of an image that is there builds again, without the cache:\n%s", text)
	}
}

// A build that runs shows as building with its start; delete unused keeps the
// newest image and the one a container runs on.
func TestBuildingRowAndDeleteUnused(t *testing.T) {
	r := newRig(t)
	ctx := context.Background()
	for _, l := range []string{"node", "go", "rust"} {
		if _, err := r.b.PrepareImage(ctx, spec(l)); err != nil {
			t.Fatal(err)
		}
	}
	keyNode := r.b.KeyFor(spec("node"))
	r.f.containers = map[string]*fakeC{"crsp-pool-x": {image: ImageTag(keyNode)}}
	r.b.buildStarted("pending")
	imgs, _ := r.b.ListImages(ctx)
	var building int
	for _, im := range imgs {
		if im.State == runners.ImageBuilding && im.Key == "pending" && !im.Since.IsZero() && time.Since(im.Since) < time.Hour*24*365*10 {
			building++
		}
	}
	if len(imgs) != 4 || building != 1 {
		t.Fatalf("rows: %+v", imgs)
	}
	r.b.buildEnded("pending", nil)
	gone, err := r.b.DeleteUnusedImages(ctx)
	if err != nil || len(gone) != 1 {
		t.Fatalf("deleted %v %v", gone, err)
	}
	left, _ := r.b.ListImages(ctx)
	if len(left) != 2 {
		t.Fatalf("the newest and the one in use stay: %+v", left)
	}
}
