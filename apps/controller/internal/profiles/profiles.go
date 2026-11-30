package profiles

import (
	"errors"
	"fmt"
	"regexp"
	"sort"
	"strings"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/jobsvc"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/registry"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runners"
)

// Errors.
var (
	ErrNotFound       = errors.New("profiles: no such profile")
	ErrBadProfile     = errors.New("profiles: bad profile")
	ErrBaseUnresolved = errors.New("profiles: base digest not resolved")
)

// Service is a sidecar started per job (runners R5.183): a built-in by name
// (postgres, mysql, redis, mongodb) or a generic one with image, port and the
// names of the variables that carry its host and port. Services are not part
// of the image key (R5.23).
type Service = jobsvc.Spec

// Profile is base, toolchains, pins, services and the labels that pick it
// (R5.77).
type Profile struct {
	ID         string
	Kind       registry.Kind
	Repository string // owner/repo of a custom profile; empty for a standard one
	Title      string
	BaseName   string
	BaseDigest string // empty until resolved
	Pins       map[string]string
	Toolchains []registry.Toolchain
	Services   []Service
	Labels     []string // runs-on labels that pick it
	Stacks     []string // stack names (DetectStacks) that map to it
	// Layers are the image layers the profile adds on top of the base image
	// (runners R5.50), such as "llvm". Sorted, no repeats.
	Layers  []string
	BuiltIn bool
}

var idRe = regexp.MustCompile(`^[a-z0-9][a-z0-9-]{0,39}$`)

// Validate checks a profile before it is stored.
func (p Profile) Validate() error {
	if !idRe.MatchString(p.ID) {
		return fmt.Errorf("%w: id %q must be lower case letters, digits and dashes", ErrBadProfile, p.ID)
	}
	switch p.Kind {
	case registry.KindStandard:
		if p.Repository != "" {
			return fmt.Errorf("%w: a standard profile has no repository", ErrBadProfile)
		}
	case registry.KindCustom:
		if strings.Count(p.Repository, "/") != 1 {
			return fmt.Errorf("%w: a custom profile needs owner/repo", ErrBadProfile)
		}
	default:
		return fmt.Errorf("%w: kind %q", ErrBadProfile, p.Kind)
	}
	if strings.TrimSpace(p.BaseName) == "" {
		return fmt.Errorf("%w: no base", ErrBadProfile)
	}
	if err := jobsvc.ValidateAll(p.Services); err != nil {
		return fmt.Errorf("%w: %v", ErrBadProfile, err)
	}
	for _, l := range NormalLayers(p.Layers) {
		if _, ok := runners.LayerByName(l); !ok && l != runners.LayerBrowsers {
			return fmt.Errorf("%w: layer %q is not one this release builds", ErrBadProfile, l)
		}
	}
	return nil
}

// NormalLayers returns the layer names sorted, without repeats or blanks.
func NormalLayers(in []string) []string {
	seen := map[string]bool{}
	out := []string{}
	for _, l := range in {
		l = strings.TrimSpace(l)
		if l != "" && !seen[l] {
			seen[l] = true
			out = append(out, l)
		}
	}
	sort.Strings(out)
	return out
}

// LayerPinPrefix starts the key of a layer pin: a profile that adds a layer
// carries one pin per layer, so the layer is part of the image key (R5.23).
const LayerPinPrefix = "layer."

// Ref is what the key needs from the profile (R5.78).
func (p Profile) Ref() registry.ProfileRef {
	pins := make(map[string]string, len(p.Pins))
	for k, v := range p.Pins {
		pins[k] = v
	}
	for _, l := range NormalLayers(p.Layers) {
		pin := "on"
		if ly, ok := runners.LayerByName(l); ok && ly.Release != "" {
			pin = ly.Release
		}
		pins[LayerPinPrefix+l] = pin
	}
	tc := append([]registry.Toolchain(nil), p.Toolchains...)
	sort.Slice(tc, func(i, j int) bool {
		if tc[i].Tool != tc[j].Tool {
			return tc[i].Tool < tc[j].Tool
		}
		return tc[i].Version < tc[j].Version
	})
	return registry.ProfileRef{ID: p.ID, Kind: p.Kind, BaseName: p.BaseName, BaseDigest: p.BaseDigest, Pins: pins, Toolchains: tc}
}
