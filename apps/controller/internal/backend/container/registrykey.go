package container

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"io/fs"
	"regexp"
	"slices"
	"sort"
	"strings"
	"sync"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/registry"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/registry/keys"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runners"
)

// The profile ids of the standard images (internal/profiles). The agent knows
// the layers of an image, not the profile of a repository: the one layer set
// that only a standard profile adds is named after it, every other is "base".
const (
	keyProfileBase = "base"
	keyProfileRust = "rust-cross"
)

var pinnedFrom = regexp.MustCompile(`(?m)^FROM\s+(\S+?)@(sha256:[0-9a-f]{64})`)

// baseOf reads the pinned base image of the build files: its name and digest,
// both empty when the Dockerfile pins none.
func baseOf(assets fs.FS) (ref, digest string) {
	body, err := fs.ReadFile(assets, "linux-base/Dockerfile")
	if err != nil {
		return "", ""
	}
	m := pinnedFrom.FindStringSubmatch(string(body))
	if m == nil {
		return "", ""
	}
	return m[1], m[2]
}

// keyInput is what makes the image of a spec, in the form the registry hashes
// (registry R5.21). The stack hash covers what goes into the build here: the
// build files, the layers and the extra packages. False when the config pins
// no base digest or the arch has no registry name.
func (b *Backend) keyInput(spec backend.ImageSpec) (registry.KeyInput, bool) {
	if b.cfg.BaseDigest == "" {
		return registry.KeyInput{}, false
	}
	arch := normArch(spec.Arch)
	if arch != "amd64" && arch != "arm64" {
		return registry.KeyInput{}, false
	}
	layers := runners.NormalizeLayers(spec.Layers)
	sum := sha256.Sum256([]byte("base:" + b.cfg.BaseName + "\x00build:" + b.buildHash +
		"\x00layers:" + strings.Join(layers, ",") + "\x00extras:" + strings.Join(runners.NormalizeLayers(spec.Extras), ",")))
	profile := keyProfileBase
	if slices.Equal(layers, []string{"llvm"}) {
		profile = keyProfileRust
	}
	return registry.KeyInput{Profile: profile, StackHash: hex.EncodeToString(sum[:]), Arch: arch,
		BaseDigest: b.cfg.BaseDigest, Pins: b.cfg.Pins}, true
}

// imageDetails is the production Config.RegistryRequest: the key details of the
// image of a spec.
func (b *Backend) imageDetails(spec backend.ImageSpec) RegistryRequest {
	in, ok := b.keyInput(spec)
	if !ok {
		return RegistryRequest{}
	}
	js, err := registry.CanonicalJSON(in)
	if err != nil {
		return RegistryRequest{}
	}
	return RegistryRequest{KeyInputJSON: string(js), Arch: in.Arch}
}

// registryLabels are the build arguments for the labels the controller checks
// before it offers a pushed image (registry R5.7). A machine's image is a
// standard one: no repository and no commit.
func (b *Backend) registryLabels(spec backend.ImageSpec, key string) []string {
	in, ok := b.keyInput(spec)
	if !ok {
		return nil
	}
	set := keys.LabelsFor(registry.Key(key), in, registry.ProfileRef{BaseName: b.cfg.BaseRef}, "", "")
	names := make([]string, 0, len(set))
	for n := range set {
		names = append(names, n)
	}
	sort.Strings(names)
	var args []string
	for _, n := range names {
		args = append(args, "--label", n+"="+set[n])
	}
	return args
}

// ControllerCAs is where the agent puts the way to get the controller's CA once
// it knows the pinned fingerprint of its controller (registry R5.12).
var ControllerCAs = &CASlot{}

// CASlot forwards to the source set into it.
type CASlot struct {
	mu sync.RWMutex
	f  func(context.Context, string) ([]byte, error)
}

// Set puts the source into the slot.
func (s *CASlot) Set(f func(context.Context, string) ([]byte, error)) {
	s.mu.Lock()
	s.f = f
	s.mu.Unlock()
}

// Get is a Config.ControllerCA.
func (s *CASlot) Get(ctx context.Context, host string) ([]byte, error) {
	s.mu.RLock()
	f := s.f
	s.mu.RUnlock()
	if f == nil {
		return nil, errors.New("the agent has no controller CA yet")
	}
	return f(ctx, host)
}
