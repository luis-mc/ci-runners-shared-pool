// Package poollayers adds an optional image layer to a running Linux pool
// (CRSP522, runners R5.32, R5.44, R5.50). Each layer has one route:
//
//   - files: the layer's content is files (browser builds and the shared
//     libraries they load). They are unpacked into the pool's persistent
//     dependency volume (/deps) without root, and each runner reaches them by
//     its environment (LD_LIBRARY_PATH, PLAYWRIGHT_BROWSERS_PATH) set in its
//     env file. Only the runners that need the new environment restart, one at
//     a time, each after its job: never the whole container, never a job in
//     flight. No image rebuild.
//   - image: the layer needs root-level system changes (apt packages the job
//     calls directly, cross-compilers, anything outside a prefix). It is
//     turned on for the image and reaches the pool by the rebuild with drain
//     (runners R5.35).
//
// A scan never turns a layer on: only a press (addRepositoryNeedLayer) or the
// Automatic mode does, and Automatic starts an image rebuild only while the
// pool is idle. A Playwright version is never lowered (R5.44, NeverLower).
package poollayers

import (
	"context"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/audit"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/needs"
)

// Route is how one layer reaches a running pool, and why (the table of
// runners R5.32).
type Route struct {
	Layer string
	Route string // needs.RouteFiles or needs.RouteImage
	Why   string
}

// Routes is the route of every optional layer. The ids are runners.KnownLayers
// names (the Images tab calls the browsers layer "playwright"; NormalLayerID
// maps it).
var Routes = []Route{
	{Layer: "browsers", Route: needs.RouteFiles, Why: "The browsers are files the runner already keeps under /deps/<runner>/playwright; the shared libraries they load are unpacked from their packages into /deps without root and found by LD_LIBRARY_PATH."},
	{Layer: "windows-packaging", Route: needs.RouteImage, Why: "Wine and the .NET SDK install system-wide with apt and register binfmt and fonts outside a prefix."},
	{Layer: "linux-packaging", Route: needs.RouteImage, Why: "dpkg, rpm, SELinux tools and systemd are system packages the job calls directly."},
	{Layer: "llvm", Route: needs.RouteImage, Why: "clang-cl, lld-link and llvm-lib are system packages with alternatives under /usr/bin."},
	{Layer: "kvm", Route: needs.RouteImage, Why: "qemu is a system package and needs the KVM device in the container settings."},
}

// RouteOf returns the route of a layer; an unknown layer has route image, the
// safe one.
func RouteOf(layer string) Route {
	id := NormalLayerID(layer)
	for _, r := range Routes {
		if r.Layer == id {
			return r
		}
	}
	return Route{Layer: id, Route: needs.RouteImage, Why: "unknown layer"}
}

// NormalLayerID maps the Images tab id of a layer to its runners id.
func NormalLayerID(layer string) string {
	if layer == "playwright" {
		return "browsers"
	}
	return layer
}

// Status is one layer on the Linux pools of some machines.
type Status struct {
	Layer string
	Route string
	// State is one of needs.LayerOff, LayerAdding, LayerChecking, LayerOn,
	// LayerCheckFailed, LayerWaitsIdle.
	State             string
	Reason            string
	PlaywrightVersion string
	// RunnersRestarted of RunnersTotal runners run with the new environment
	// (route files).
	RunnersRestarted, RunnersTotal int
	// Build is the image build that brings the layer, while one runs (route
	// image, CRSP629).
	Build *needs.LayerBuild
}

// Adder adds layers to running pools. The wiring implements it over the
// machines, the agent link and the image settings; tests use a fake.
type Adder interface {
	// Status of a layer on the Linux pools of the machines.
	Status(ctx context.Context, layer string, machineIDs []string) (Status, error)
	// Add starts adding a layer: route files installs the files and restarts
	// the runners that need the new environment one at a time after their
	// job; route image turns the layer on for the image and starts the
	// rebuild with drain. It returns at once with the state it reached.
	Add(ctx context.Context, actor audit.Actor, layer string, machineIDs []string) (Status, error)
	// Idle says whether no job runs on the pools of the machines (Automatic
	// mode starts an image rebuild only then).
	Idle(ctx context.Context, machineIDs []string) (bool, error)
}
