package container

import (
	"context"
	"fmt"
	"regexp"
	"slices"
	"strings"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/update/lifecycle"
)

// The published base images and the Docker daemon images of older crsp versions
// do not stay on the disk (CRSP973, CRSP946). Of each of these repositories the
// machine keeps the current image and the previous one, and every image a
// container uses. An image of any other repository is not crsp's and is never
// looked at.

// dockerdLocalRepo is the repository of the daemon image's local tag.
const dockerdLocalRepo = "crsp-dockerd"

var (
	releaseTagRe = regexp.MustCompile(`^v?\d+\.\d+\.\d+$`)
	dockerdKeyRe = regexp.MustCompile(`^[0-9a-f]{12}$`)
)

type releaseImage struct {
	tag, id string
	at      time.Time
}

// pruneReleaseImages removes the release images that are neither current,
// previous nor in use. It fails closed: when the engine cannot say what is in
// use, nothing is removed.
func (b *Backend) pruneReleaseImages(ctx context.Context) error {
	res, err := b.run(ctx, "image", "ls", "--no-trunc", "--format", "{{.Repository}}|{{.Tag}}|{{.ID}}|{{.CreatedAt}}")
	if err != nil {
		return err
	}
	if res.ExitCode != 0 {
		return fmt.Errorf("image ls: %s", b.redact(strings.TrimSpace(res.Stderr)))
	}
	repos := map[string][]releaseImage{}
	for _, line := range strings.Split(res.Stdout, "\n") {
		f := strings.SplitN(strings.TrimSpace(line), "|", 4)
		if len(f) != 4 || !isReleaseImage(f[0], f[1]) {
			continue
		}
		at, _ := time.Parse("2006-01-02 15:04:05 -0700 MST", f[3])
		repos[f[0]] = append(repos[f[0]], releaseImage{tag: f[1], id: strings.TrimPrefix(f[2], "sha256:"), at: at})
	}
	if len(repos) == 0 {
		return nil
	}
	// Every container, crsp's or not, running or stopped.
	ps, err := b.run(ctx, "ps", "-a", "--no-trunc", "--format", "{{.Image}}")
	if err != nil {
		return err
	}
	if ps.ExitCode != 0 {
		return fmt.Errorf("ps: %s", b.redact(strings.TrimSpace(ps.Stderr)))
	}
	used := strings.Fields(ps.Stdout)
	version := strings.TrimPrefix(strings.TrimSpace(ProductVersion), "v")
	dockerd, kerr := b.dockerdKey()
	if kerr != nil {
		dockerd = ""
	}
	for repo, images := range repos {
		current, order := version, func(x, y releaseImage) int { // newest version first
			switch {
			case lifecycle.VersionLess(y.tag, x.tag):
				return -1
			case lifecycle.VersionLess(x.tag, y.tag):
				return 1
			}
			return 0
		}
		if repo == dockerdLocalRepo {
			// The tag is a hash of the files, so the age of the image orders it.
			current, order = dockerd, func(x, y releaseImage) int { return y.at.Compare(x.at) }
		}
		slices.SortStableFunc(images, order)
		// One previous image beside the current one; with no known current
		// (a build that is not a release) the two newest stay.
		keep := 2
		if releaseTagRe.MatchString(current) || dockerdKeyRe.MatchString(current) {
			keep = 1
		}
		for _, im := range images {
			if strings.TrimPrefix(im.tag, "v") == current {
				continue
			}
			if keep > 0 {
				keep--
				continue
			}
			ref := repo + ":" + im.tag
			if slices.ContainsFunc(used, func(u string) bool { return u == ref || strings.HasPrefix(im.id, strings.TrimPrefix(u, "sha256:")) }) {
				continue
			}
			// No --force: the engine refuses an image a container uses.
			r, err := b.run(ctx, "rmi", ref)
			if err != nil {
				return err
			}
			if r.ExitCode == 0 {
				b.log("prepare image", "removed the old image "+ref)
			}
		}
	}
	return nil
}

// isReleaseImage says whether repo:tag is a published base or daemon image of
// crsp, or the local tag of a daemon image.
func isReleaseImage(repo, tag string) bool {
	if repo == dockerdLocalRepo {
		return dockerdKeyRe.MatchString(tag)
	}
	for _, arch := range []string{"-amd64", "-arm64"} {
		if repo == PublishedBaseRepo+arch || repo == PublishedDockerdRepo+arch {
			return releaseTagRe.MatchString(tag)
		}
	}
	return false
}

// BuildCacheCap is the most the build cache of the engine keeps (CRSP973).
const BuildCacheCap = "5GB"

// capBuildCache removes the least recently used build cache over the cap.
// Engines older than buildx's --max-used-space take --keep-storage.
func (b *Backend) capBuildCache(ctx context.Context) {
	for _, flag := range []string{"--max-used-space", "--keep-storage"} {
		res, err := b.run(ctx, "builder", "prune", "--force", "--all", flag, BuildCacheCap)
		if err == nil && res.ExitCode == 0 {
			return
		}
	}
	b.log("prepare image", "the build cache was not capped")
}
