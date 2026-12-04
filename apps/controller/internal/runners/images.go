package runners

import (
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"sort"
	"strings"
	"time"
)

// DefaultKeepImages is how many images per OS a machine keeps (runners R5.33;
// a setting, open question 3).
const DefaultKeepImages = 3

// ImageKeyInput is what makes one image: its base, its layers and the pinned
// versions (runners R5.33).
type ImageKeyInput struct {
	Base   string
	Layers []string
	// Pins maps a tool name to its pinned version, such as the Actions runner.
	Pins map[string]string
	// Extras are the pool's extra distribution packages (R5.51). No names
	// leave the key as it was, so existing images stay valid.
	Extras []string
	// Build is the hash of the image build files (the Dockerfile and the
	// layer files embedded in crsp). A crsp update that fixes a build file
	// gives another key, so the fixed image is built, not the old tag reused
	// (IMG6). Empty leaves the key as it was.
	Build string
	// Arch is the CPU architecture of the image ("amd64", "arm64"). Empty
	// leaves the key as it was.
	Arch string
}

// ImageKey is the key of an image. The same base, the same layers (in any
// order, repeats ignored) and the same pins give the same key, so a machine
// builds each key once and reuses it. Any change gives another key.
func ImageKey(in ImageKeyInput) string {
	layers := NormalizeLayers(in.Layers)
	pins := make([]string, 0, len(in.Pins))
	for k, v := range in.Pins {
		pins = append(pins, k+"="+v)
	}
	sort.Strings(pins)
	parts := []string{"base:" + in.Base, "layers:" + strings.Join(layers, ","), "pins:" + strings.Join(pins, ",")}
	if extras := NormalizeLayers(in.Extras); len(extras) > 0 {
		parts = append(parts, "extras:"+strings.Join(extras, ","))
	}
	if in.Build != "" {
		parts = append(parts, "build:"+in.Build)
	}
	if in.Arch != "" {
		parts = append(parts, "arch:"+in.Arch)
	}
	h := sha256.New()
	for _, part := range parts {
		h.Write([]byte(part))
		h.Write([]byte{0})
	}
	return hex.EncodeToString(h.Sum(nil))[:12]
}

// NormalizeLayers sorts layer names and drops repeats and blanks.
func NormalizeLayers(layers []string) []string {
	seen := map[string]bool{}
	var out []string
	for _, l := range layers {
		l = strings.TrimSpace(l)
		if l != "" && !seen[l] {
			seen[l] = true
			out = append(out, l)
		}
	}
	sort.Strings(out)
	return out
}

// Image is one built image on a machine (runners R5.32: the layer list is
// shown with the size).
type Image struct {
	Key       string
	Tag       string
	OS        string
	Layers    []string
	SizeMB    int64
	CreatedAt time.Time
	// IMG9: what the Images page shows. Version is the crsp version label (empty
	// when the image has none); InUse says a pool container runs on it. State is
	// "building" for a build that runs now and "failed" for the last failed
	// build of the key; both have no size. Since is when the running build began.
	Version string
	InUse   bool
	State   string
	Since   time.Time
	Error   string
}

// Image build states a machine reports besides an image that is there.
const (
	ImageBuilding = "building"
	ImageFailed   = "failed"
)

// SelectPrune says which images to delete: for each OS the newest keep images
// stay, and an older one goes only when no runner uses it (runners R5.33). An
// image that runners use is never in the answer, even when it is old.
func SelectPrune(images []Image, inUse map[string]bool, keep int) []Image {
	if keep < 1 {
		keep = DefaultKeepImages
	}
	byOS := map[string][]Image{}
	for _, im := range images {
		byOS[im.OS] = append(byOS[im.OS], im)
	}
	var del []Image
	for _, list := range byOS {
		sort.SliceStable(list, func(i, j int) bool { return list[i].CreatedAt.After(list[j].CreatedAt) })
		for i, im := range list {
			if i >= keep && !inUse[im.Key] {
				del = append(del, im)
			}
		}
	}
	sort.Slice(del, func(i, j int) bool { return del[i].Key < del[j].Key })
	return del
}

// Disk rules of the image cache (IMG6, runners R5.33). The images of a machine
// share a budget; a build below the floor is not started.
const (
	// DefaultDiskBudgetPercent is the share of the disk the images may take,
	// of the free disk plus what the images already take.
	DefaultDiskBudgetPercent = 20
	// DefaultDiskFloorMB is the free disk below which no image is built.
	DefaultDiskFloorMB int64 = 8 * 1024
)

// DiskBudgetMB is the room the images may take: percent of the free disk plus
// the room the images take now, so pruning does not move the budget it is
// measured against. percent <= 0 takes DefaultDiskBudgetPercent.
func DiskBudgetMB(freeMB, imagesMB int64, percent int) int64 {
	if percent <= 0 {
		percent = DefaultDiskBudgetPercent
	}
	return (freeMB + imagesMB) * int64(percent) / 100
}

// BuildAllowed says whether a build may start with freeMB of disk free, and
// why not when it may not. floorMB <= 0 takes DefaultDiskFloorMB.
func BuildAllowed(freeMB, floorMB int64) (bool, string) {
	if floorMB <= 0 {
		floorMB = DefaultDiskFloorMB
	}
	if freeMB < floorMB {
		return false, fmt.Sprintf("the image was not built: %d MB of disk is free and the floor is %d MB; free disk space and it is built again", freeMB, floorMB)
	}
	return true, ""
}

// SelectPruneBudget is SelectPrune plus the disk budget: after the count rule,
// the oldest images that no runner uses go until the images fit in budgetMB.
// An image in use and the protect keys (a build aside that waits for its swap)
// are never in the answer. budgetMB <= 0 means no budget.
func SelectPruneBudget(images []Image, inUse map[string]bool, keep int, budgetMB int64, protect map[string]bool) []Image {
	guard := map[string]bool{}
	for k := range inUse {
		guard[k] = true
	}
	for k := range protect {
		guard[k] = true
	}
	del := SelectPrune(images, guard, keep)
	gone := map[string]bool{}
	for _, d := range del {
		gone[d.Key] = true
	}
	if budgetMB > 0 {
		var total int64
		var left []Image
		for _, im := range images {
			if !gone[im.Key] {
				total += im.SizeMB
				left = append(left, im)
			}
		}
		sort.SliceStable(left, func(i, j int) bool { return left[i].CreatedAt.Before(left[j].CreatedAt) })
		for _, im := range left {
			if total <= budgetMB {
				break
			}
			if guard[im.Key] {
				continue
			}
			gone[im.Key] = true
			del = append(del, im)
			total -= im.SizeMB
		}
	}
	sort.Slice(del, func(i, j int) bool { return del[i].Key < del[j].Key })
	return del
}
