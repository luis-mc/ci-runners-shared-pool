package api

import (
	"slices"
	"sort"
	"strings"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api/gen"
)

// ReportedImage is one image row a machine's agent reported (IMG9).
type ReportedImage struct {
	Key       string
	Layers    []string
	Version   string
	SizeBytes int64
	CreatedAt time.Time
	InUse     bool
	// BuildState is "building", "failed" or empty for an image that is there.
	BuildState string
	Since      time.Time
	Error      string
}

// ImageHost reads the images a machine reported and tells its agent to act on
// them. Nil leaves the images without a list and without actions.
type ImageHost interface {
	// MachineImages is the last list; known is false when none was reported.
	MachineImages(machineID string) (imgs []ReportedImage, known bool)
	// CanAct says the agent understands the actions.
	CanAct(machineID string) bool
	// Send tells the agent; it does not wait.
	Send(machineID, action string, layers, extras []string) error
}

const shortKeyLen = 8

func shortKey(k string) string {
	if len(k) > shortKeyLen {
		return k[:shortKeyLen]
	}
	return k
}

func sameSet(a, b []string) bool {
	x, y := slices.Clone(a), slices.Clone(b)
	sort.Strings(x)
	sort.Strings(y)
	return slices.Equal(x, y)
}

// builtImages turns the reported rows into what the Images page shows. chosen
// is the saved layer choice (nil: not known, so layers never make an image
// stale) and version the controller's own version (empty or "dev": versions
// are not compared, as a dev build has none to match).
//
// State, by the first rule that fits: a build that runs is building and one
// that failed is failed; an image a pool container runs on is in_use; the
// newest other image built from the saved layers and this version is ready (the
// pool switches to it when idle, while another image still runs); any other is
// stale when its layers or version differ, else cached.
func builtImages(rows []ReportedImage, chosen []string, version string, haveChoice bool) []gen.ImageBuilt {
	var building, there, failed []ReportedImage
	for _, r := range rows {
		switch r.BuildState {
		case "building":
			building = append(building, r)
		case "failed":
			failed = append(failed, r)
		default:
			there = append(there, r)
		}
	}
	sort.SliceStable(there, func(i, j int) bool { return there[i].CreatedAt.After(there[j].CreatedAt) })
	anyInUse := false
	for _, r := range there {
		anyInUse = anyInUse || r.InUse
	}
	versionKnown := version != "" && version != "dev"
	out := make([]gen.ImageBuilt, 0, len(rows))
	mk := func(r ReportedImage, st gen.ImageBuiltState) gen.ImageBuilt {
		b := gen.ImageBuilt{Key: r.Key, ShortId: shortKey(r.Key), Layers: append([]string{}, r.Layers...), SizeBytes: r.SizeBytes, State: st}
		if b.Layers == nil {
			b.Layers = []string{}
		}
		if r.Version != "" {
			v := r.Version
			b.Version = &v
		}
		if !r.CreatedAt.IsZero() {
			t := r.CreatedAt
			b.BuiltAt = &t
		}
		return b
	}
	for _, r := range building {
		b := mk(r, gen.ImageBuiltStateBuilding)
		if !r.Since.IsZero() {
			t := r.Since
			b.BuildingSince = &t
		}
		out = append(out, b)
	}
	readyTaken := false
	for _, r := range there {
		current := (!haveChoice || sameSet(r.Layers, chosen)) && (!versionKnown || r.Version == "" || strings.TrimPrefix(r.Version, "v") == strings.TrimPrefix(version, "v"))
		switch {
		case r.InUse:
			out = append(out, mk(r, gen.ImageBuiltStateInUse))
		case current && !readyTaken:
			readyTaken = true
			b := mk(r, gen.ImageBuiltStateReady)
			sw := anyInUse
			b.SwitchesWhenIdle = &sw
			out = append(out, b)
		case !current:
			out = append(out, mk(r, gen.ImageBuiltStateStale))
		default:
			out = append(out, mk(r, gen.ImageBuiltStateCached))
		}
	}
	for _, r := range failed {
		b := mk(r, gen.ImageBuiltStateFailed)
		if r.Error != "" {
			e := r.Error
			b.Error = &e
		}
		out = append(out, b)
	}
	return out
}
