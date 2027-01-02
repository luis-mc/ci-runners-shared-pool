package container

import (
	"context"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"sort"
	"strconv"
	"strings"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend"
	agentv1 "github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/gen/agent/v1"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/registry"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/registry/builds"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runners"
)

// ImageRepo is the repository name of every pool image: `crsp-pool:<key>`.
const ImageRepo = "crsp-pool"

const (
	labelLayers = "crsp.layers"
	labelOS     = "crsp.os"
	// LabelVersion is the crsp version that built the image (IMG6, IMG9: one
	// label for the Images page and for the build files).
	LabelVersion = "crsp.version"
	// labelBuild and labelArch say from which build files and for which CPU the
	// image was built (IMG6).
	labelBuild  = "crsp.build"
	labelArch   = "crsp.arch"
	labelExtras = "crsp.extras"
)

// ImageTag is the tag of an image key.
func ImageTag(key string) string { return ImageRepo + ":" + key }

// KeyFor is the image key of a spec on this machine: the base, the layers and
// the pinned versions, the hash of the build files and the arch (runners
// R5.33, IMG6). With a pinned base digest it is the registry's key of the same
// things (registry R5.21), so one key names the image everywhere.
func (b *Backend) KeyFor(spec backend.ImageSpec) string {
	if in, ok := b.keyInput(spec); ok {
		if k, err := registry.ComputeKey(in); err == nil {
			return k.String()
		}
	}
	return runners.ImageKey(runners.ImageKeyInput{Base: b.cfg.BaseName, Layers: spec.Layers, Pins: b.cfg.Pins, Extras: spec.Extras,
		Build: b.buildHash, Arch: normArch(spec.Arch)})
}

// PrepareImage implements backend.Backend. A machine builds each key once and
// reuses it (runners R5.33): when the image of the key is there, nothing is
// built. The build runs aside; no running pool container is touched.
func (b *Backend) PrepareImage(ctx context.Context, spec backend.ImageSpec) (backend.ImageRef, error) {
	if spec.OS != "" && spec.OS != "linux" {
		return backend.ImageRef{}, fmt.Errorf("the container backend builds Linux images only, not %s", spec.OS)
	}
	req := b.registryRequest(spec)
	key := req.Key
	tag := ImageTag(key)
	ctl := b.controller()
	force := b.takeForce(key)
	if mb, ok, err := b.imageSize(ctx, tag); err != nil {
		return backend.ImageRef{}, err
	} else if ok && !force {
		b.log("prepare image", "image "+key+" is there; not built again")
		if ctl != nil {
			b.pullReport(ctl, nextID("pull"), req, "", agentv1.PullReport_SOURCE_LOCAL, agentv1.PullReport_STATE_DONE, 0, 0, 0, "")
		}
		return backend.ImageRef{ID: tag, SizeMB: mb}, nil
	}
	// Not here: ask the controller (registry R5.13). A controller that does
	// not answer is waited for; the build is only for a clear "not found".
	// A rebuild the owner asked for builds here, without the registry copy.
	var stage *agentv1.EnsureImageAnswer
	// skipped says why a built image will not be pushed; it is logged.
	skipped := skipNoRegistry
	switch {
	case ctl == nil:
	case force:
		skipped = skipRebuild
	case req.KeyInputJSON == "":
		skipped = skipNoDetails
	default:
		skipped = skipNoName
	}
	if ctl != nil && !force {
		ans, err := b.ask(ctx, ctl, req)
		if err != nil {
			return backend.ImageRef{}, err
		}
		if ans.GetOutcome() == agentv1.EnsureImageAnswer_OUTCOME_FOUND {
			skipped = skipHeld
			perr := b.pull(ctx, ctl, req, ans, tag)
			if perr == nil {
				if mb, ok, err := b.imageSize(ctx, tag); err == nil && ok {
					return backend.ImageRef{ID: tag, SizeMB: mb}, nil
				}
				perr = errors.New("the pulled image cannot be read")
			}
			if ctx.Err() != nil {
				return backend.ImageRef{}, ctx.Err()
			}
			b.log("prepare image", pullFailOpen+b.redact(perr.Error())+pullFailClose)
		} else {
			if ans.GetOutcome() == agentv1.EnsureImageAnswer_OUTCOME_NOT_FOUND {
				// The controller said the registry has no such image (R5.71).
				m := builds.MetaFrom(ctx)
				m.Reason = "not_in_registry"
				ctx = builds.WithMeta(ctx, m)
			}
			if ans.GetStagingName() != "" {
				stage = ans
			}
		}
	}
	// One build per machine at a time (decision D20): a second asker waits, then
	// finds the image built by the first.
	release, err := b.buildGate.Acquire(ctx)
	if err != nil {
		return backend.ImageRef{}, err
	}
	defer release()
	if mb, ok, err := b.imageSize(ctx, tag); err == nil && ok && !force {
		b.log("prepare image", "image "+key+" was built while this one waited")
		return backend.ImageRef{ID: tag, SizeMB: mb}, nil
	}
	if err := b.checkDisk(ctx); err != nil {
		b.log("prepare image", err.Error())
		return backend.ImageRef{}, err
	}
	buildStart := b.now()
	dockerfile, buildContext := b.cfg.Dockerfile, b.cfg.BuildContext
	stagedDir := ""
	if dockerfile == "" || buildContext == "" {
		if b.cfg.Assets == nil {
			return backend.ImageRef{}, fmt.Errorf("no Dockerfile is set to build image %s", key)
		}
		dir, err := b.stageBuild(ctx, key, normArch(spec.Arch))
		if err != nil {
			return backend.ImageRef{}, err
		}
		defer func() { _ = os.RemoveAll(dir) }()
		stagedDir = dir
		buildContext = filepath.Join(dir, "linux-base")
		dockerfile = filepath.Join(buildContext, "Dockerfile")
	}
	layers := strings.Join(runners.NormalizeLayers(spec.Layers), ",")
	extras := runners.NormalizeLayers(spec.Extras)
	b.log("prepare image", "building image "+key+" with layers ["+layers+"]")
	// The extra packages are the last layer (runners R5.51, CRSP860): the base is
	// built under a tag of its own and the layer builds on it, so the base never
	// grows and docker's cache shares the base between every package set.
	finalTag, extraDir := tag, ""
	if len(extras) > 0 && stagedDir != "" {
		extraDir = filepath.Join(stagedDir, "layers", "extra-packages")
		finalTag = tag + "-base"
	}
	labels := []string{
		"--label", LabelImage + "=" + key, "--label", labelLayers + "=" + layers, "--label", labelOS + "=linux",
		"--label", labelBuild + "=" + b.buildHash, "--label", labelArch + "=" + normArch(spec.Arch),
		"--label", labelExtras + "=" + strings.Join(extras, ",")}
	if v := strings.TrimPrefix(strings.TrimSpace(ProductVersion), "v"); v != "" && v != "dev" {
		labels = append(labels, "--label", LabelVersion+"="+v)
	}
	labels = append(labels, b.registryLabels(spec, key)...)
	args := append([]string{"build", "-t", finalTag}, labels...)
	// The release publishes the base image (IMG9, D218): pull it and build only
	// the layers on top. A missing image or a failed pull builds the base here.
	if ref := b.pullPublishedBase(ctx, normArch(spec.Arch)); ref != "" {
		args = append(args, "--build-arg", "BASE_IMAGE="+ref)
	}
	args = append(args,
		"--build-arg", "CRSP_LAYERS="+layers, "--build-arg", "EXTRA_PACKAGES="+strings.Join(extras, " "), "-f", dockerfile, buildContext)
	if force {
		args = append(args[:1], append([]string{"--no-cache"}, args[1:]...)...)
	}
	b.buildStarted(key)
	mb, err := b.streamBuild(ctx, spec, key, finalTag, args)
	if err == nil && extraDir != "" {
		xargs := append([]string{"build", "-t", tag}, labels...)
		xargs = append(xargs, "--build-arg", "BASE_IMAGE="+finalTag, "--build-arg", "EXTRA_PACKAGES="+strings.Join(extras, " "), extraDir)
		if force {
			xargs = append(xargs[:1], append([]string{"--no-cache"}, xargs[1:]...)...)
		}
		mb, err = b.streamBuild(ctx, spec, key, tag, xargs)
	}
	if extraDir != "" {
		// Only the intermediate tag this build made is removed; its layers stay in
		// the final image.
		if res, rerr := b.run(context.WithoutCancel(ctx), "rmi", finalTag); rerr != nil || res.ExitCode != 0 {
			b.log("prepare image", "the intermediate tag "+finalTag+" stays; it is removed with the next image clean")
		}
	}
	b.buildEnded(key, err)
	if err != nil {
		return backend.ImageRef{}, err
	}
	b.cleanBuilderCache(ctx)
	if ctl != nil {
		b.pullReport(ctl, nextID("pull"), req, "", agentv1.PullReport_SOURCE_BUILT, agentv1.PullReport_STATE_DONE, 0, 0, b.now().Sub(buildStart).Seconds(), "")
		if stage != nil {
			b.pushAsync(ctx, ctl, req, stage, tag, b.now().Sub(buildStart))
		}
	}
	if stage == nil {
		b.log("push image", pushSkipText+skipped)
	}
	return backend.ImageRef{ID: tag, SizeMB: mb}, nil
}

// pullPublishedBase pulls the base image the release published, and returns its
// reference, or "" when there is none or the pull fails (the base is then built
// here, as before).
func (b *Backend) pullPublishedBase(ctx context.Context, arch string) string {
	if b.cfg.PublishedBase == nil {
		return ""
	}
	ref := b.cfg.PublishedBase(arch)
	if ref == "" || ValidateImageRef(ref) != nil {
		return ""
	}
	res, err := b.run(ctx, "pull", ref)
	if err != nil || res.ExitCode != 0 {
		b.log("prepare image", "the published base "+ref+" is not available; the base is built here")
		return ""
	}
	b.log("prepare image", "using the published base "+ref)
	return ref
}

func (b *Backend) imageSize(ctx context.Context, tag string) (mb int64, ok bool, err error) {
	res, err := b.run(ctx, "image", "inspect", "--format", "{{.Size}}", tag)
	if err != nil {
		return 0, false, err
	}
	if res.ExitCode != 0 {
		if strings.Contains(strings.ToLower(res.Stderr), "no such image") || strings.Contains(strings.ToLower(res.Stderr), "no such object") {
			return 0, false, nil
		}
		return 0, false, fmt.Errorf("image inspect: %s", b.redact(strings.TrimSpace(res.Stderr)))
	}
	n, perr := strconv.ParseInt(strings.TrimSpace(res.Stdout), 10, 64)
	if perr != nil {
		return 0, false, fmt.Errorf("image inspect: bad size %q", strings.TrimSpace(res.Stdout))
	}
	return n / (1 << 20), true, nil
}

// ListImages lists the images this backend built, with their layers, size and
// version label, whether a pool container runs on each, the builds that run now
// and the last failed build of a key (runners R5.32, IMG9).
func (b *Backend) ListImages(ctx context.Context) ([]runners.Image, error) {
	res, err := b.run(ctx, "image", "ls", "--filter", "label="+LabelImage, "--format", "{{.Repository}}:{{.Tag}}")
	if err != nil {
		return nil, err
	}
	if res.ExitCode != 0 {
		return nil, fmt.Errorf("image ls: %s", b.redact(strings.TrimSpace(res.Stderr)))
	}
	inUse := b.keysInUse(ctx)
	var out []runners.Image
	have := map[string]bool{}
	for _, tag := range strings.Fields(res.Stdout) {
		if !strings.HasPrefix(tag, ImageRepo+":") {
			continue
		}
		r, err := b.run(ctx, "image", "inspect", "--format",
			`{{.Size}}|{{.Created}}|{{index .Config.Labels "`+labelLayers+`"}}|{{index .Config.Labels "`+LabelVersion+`"}}`, tag)
		if err != nil {
			return nil, err
		}
		if r.ExitCode != 0 {
			continue // removed while we looked
		}
		f := strings.SplitN(strings.TrimSpace(r.Stdout), "|", 4)
		if len(f) < 3 {
			continue
		}
		size, _ := strconv.ParseInt(f[0], 10, 64)
		at, _ := time.Parse(time.RFC3339Nano, f[1])
		im := runners.Image{Key: keyOf(tag), Tag: tag, OS: "linux", SizeMB: size / (1 << 20), CreatedAt: at}
		im.InUse = inUse[im.Key]
		if f[2] != "" {
			im.Layers = strings.Split(f[2], ",")
		}
		if len(f) == 4 && f[3] != "<no value>" {
			im.Version = f[3]
		}
		have[im.Key] = true
		out = append(out, im)
	}
	return append(out, b.buildRows(have)...), nil
}

// keysInUse is the set of image keys a pool container runs on. When the engine
// cannot say, nothing is marked in use (the page then shows no "In use").
func (b *Backend) keysInUse(ctx context.Context) map[string]bool {
	res, err := b.run(ctx, "ps", "-a", "--filter", "label="+LabelPool, "--format", `{{.Image}}`)
	set := map[string]bool{}
	if err != nil || res.ExitCode != 0 {
		return set
	}
	for _, tag := range strings.Fields(res.Stdout) {
		set[keyOf(tag)] = true
	}
	return set
}

// buildRows are the rows of builds that run now and of the last failure of a
// key that has no image: a build that replaces an image shows beside it.
func (b *Backend) buildRows(have map[string]bool) []runners.Image {
	b.mu.Lock()
	defer b.mu.Unlock()
	var out []runners.Image
	for k, at := range b.building {
		out = append(out, runners.Image{Key: k, Tag: ImageTag(k), OS: "linux", State: runners.ImageBuilding, Since: at})
	}
	for k, f := range b.failed {
		if _, running := b.building[k]; running || have[k] {
			continue
		}
		out = append(out, runners.Image{Key: k, Tag: ImageTag(k), OS: "linux", State: runners.ImageFailed, Since: f.At, Error: f.Err})
	}
	sort.Slice(out, func(i, j int) bool { return out[i].Key < out[j].Key })
	return out
}

func (b *Backend) buildStarted(key string) {
	b.mu.Lock()
	defer b.mu.Unlock()
	if b.building == nil {
		b.building = map[string]time.Time{}
	}
	b.building[key] = b.now()
}

// buildEnded forgets the running build; a failure is kept (redacted, short) for
// the page until the key builds again.
func (b *Backend) buildEnded(key string, err error) {
	b.mu.Lock()
	defer b.mu.Unlock()
	delete(b.building, key)
	if err == nil {
		delete(b.failed, key)
		return
	}
	if b.failed == nil {
		b.failed = map[string]failedBuild{}
	}
	msg := b.redact(strings.TrimSpace(err.Error()))
	if r := []rune(msg); len(r) > 300 {
		msg = string(r[:300])
	}
	b.failed[key] = failedBuild{At: b.now(), Err: msg}
}

func (b *Backend) takeForce(key string) bool {
	b.mu.Lock()
	defer b.mu.Unlock()
	f := b.forceRebuild[key]
	delete(b.forceRebuild, key)
	return f
}

// RebuildImage builds the image of the spec now, without the build cache,
// beside the running one: a pool container that runs on the old image keeps it
// and switches when idle (IMG9). A build that fails leaves the old image.
func (b *Backend) RebuildImage(ctx context.Context, spec backend.ImageSpec) error {
	key := b.KeyFor(spec)
	b.mu.Lock()
	if b.forceRebuild == nil {
		b.forceRebuild = map[string]bool{}
	}
	b.forceRebuild[key] = true
	b.mu.Unlock()
	_, err := b.PrepareImage(ctx, spec)
	b.takeForce(key)
	return err
}

// DeleteUnusedImages deletes every image no pool container runs on, except the
// newest (IMG9). It returns the keys it deleted.
func (b *Backend) DeleteUnusedImages(ctx context.Context) ([]string, error) {
	return b.PruneImages(ctx, 1)
}

// cleanBuilderCache drops the build cache after a build, so the layers of a
// finished build do not fill the disk (IMG6), and holds what is left to
// BuildCacheCap. A failure only goes to the log.
func (b *Backend) cleanBuilderCache(ctx context.Context) {
	res, err := b.run(ctx, "builder", "prune", "--force")
	if err != nil || res.ExitCode != 0 {
		b.log("prepare image", "the build cache was not cleaned")
	}
	b.capBuildCache(ctx)
}

// protect keeps an image key out of PruneImages until the returned func runs.
func (b *Backend) protect(key string) func() {
	b.protMu.Lock()
	b.protected[key]++
	b.protMu.Unlock()
	return func() {
		b.protMu.Lock()
		if b.protected[key]--; b.protected[key] <= 0 {
			delete(b.protected, key)
		}
		b.protMu.Unlock()
	}
}

// PruneImages keeps the newest keep images per OS (0: the configured count)
// and deletes older ones that no pool container uses (runners R5.33). With a
// disk reading it also deletes the oldest unused images until the images fit
// the disk budget (IMG6). An image that a container uses, or that waits for
// its swap, is never deleted. It returns the keys it deleted. It also removes
// the old release images (pruneReleaseImages), which have no key.
func (b *Backend) PruneImages(ctx context.Context, keep int) ([]string, error) {
	if keep < 1 {
		keep = b.cfg.KeepImages
	}
	listed, err := b.ListImages(ctx)
	if err != nil {
		return nil, err
	}
	var imgs []runners.Image
	for _, im := range listed {
		if im.State == "" { // a build that runs or failed is not an image to delete
			imgs = append(imgs, im)
		}
	}
	res, err := b.run(ctx, "ps", "-a", "--filter", "label="+LabelPool, "--format", `{{.Image}}`)
	if err != nil {
		return nil, err
	}
	if res.ExitCode != 0 {
		// Fail closed: an image may be in use.
		return nil, fmt.Errorf("ps: %s", b.redact(strings.TrimSpace(res.Stderr)))
	}
	inUse := map[string]bool{}
	for _, tag := range strings.Fields(res.Stdout) {
		inUse[keyOf(tag)] = true
	}
	// The persistent pool is not labelled as a job pool: ask for it too.
	pres, err := b.run(ctx, "ps", "-a", "--filter", "label="+LabelPersistent, "--format", `{{.Image}}`)
	if err != nil {
		return nil, err
	}
	if pres.ExitCode != 0 {
		return nil, fmt.Errorf("ps: %s", b.redact(strings.TrimSpace(pres.Stderr)))
	}
	for _, tag := range strings.Fields(pres.Stdout) {
		inUse[keyOf(tag)] = true
	}
	b.protMu.Lock()
	protect := map[string]bool{}
	for k := range b.protected {
		protect[k] = true
	}
	b.protMu.Unlock()
	var budget int64
	if free, ok := b.diskFreeMB(ctx); ok {
		var used int64
		for _, im := range imgs {
			used += im.SizeMB
		}
		budget = runners.DiskBudgetMB(free, used, b.cfg.DiskBudgetPercent)
	}
	var gone []string
	for _, im := range runners.SelectPruneBudget(imgs, inUse, keep, budget, protect) {
		r, err := b.run(ctx, "rmi", im.Tag)
		if err != nil {
			return gone, err
		}
		if r.ExitCode == 0 {
			gone = append(gone, im.Key)
		}
	}
	if err := b.pruneReleaseImages(ctx); err != nil {
		return gone, fmt.Errorf("release images: %w", err)
	}
	return gone, nil
}
