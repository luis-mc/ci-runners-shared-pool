package routing

import "testing"

// LOOK433 (port T7): the Review lines come from the machines in the pool and their capacity.

func ciBox(id string, ready bool) PlaceMachine {
	return PlaceMachine{ID: id, Name: id, OS: "linux", Ready: ready, LinuxContainers: true,
		Whole: Size{16, 64}, Budget: Size{9, 54}, Slots: 4}
}

func thisPC(ready bool) PlaceMachine {
	return PlaceMachine{ID: "pc", Name: "This PC", OS: "windows", Ready: ready, Desktop: true, LinuxContainers: true,
		Whole: Size{8, 32}, Budget: Size{4, 16}, Slots: 2}
}

func line(t *testing.T, p Placement, id string) ReviewItem {
	t.Helper()
	for _, it := range p.Items {
		if it.ID == id {
			return it
		}
	}
	t.Fatalf("no line %q in %+v", id, p.Items)
	return ReviewItem{}
}

func TestPlaceCIOnlyMachineBeforeDesktopPC(t *testing.T) {
	p := Place([]PlaceNeed{{OS: "linux", Size: "small", Jobs: 3}, {OS: "linux", Size: "medium", Jobs: 2}},
		[]PlaceMachine{thisPC(true), ciBox("srv", true)}, false)
	it := line(t, p, "linux:srv")
	if it.Jobs != 5 || it.NotReady || it.Interim != nil || it.UpTo != 4 || len(it.Sizes) != 2 {
		t.Fatalf("line %+v", it)
	}
	if len(p.Spare) != 1 || p.Spare[0].ID != "pc" {
		t.Fatalf("spare %+v, want This PC", p.Spare)
	}
}

func TestPlaceDesktopKeepsToItsBudget(t *testing.T) {
	// Large is 8 CPUs: the desktop's budget is 4, so only the CI-only machine holds it, and with none it is too_large.
	p := Place([]PlaceNeed{{OS: "linux", Size: "large", Jobs: 1}}, []PlaceMachine{thisPC(true)}, false)
	it := line(t, p, "linux_large")
	if it.Kind != KindTooLarge || it.Largest == nil || it.Largest.Machine != "This PC" {
		t.Fatalf("line %+v", it)
	}
	// A CI-only machine lends all it has to one job: 8 CPUs whole holds Large although its budget is 6.
	box := ciBox("srv", true)
	box.Whole, box.Budget = Size{8, 16}, Size{6, 12}
	p = Place([]PlaceNeed{{OS: "linux", Size: "large", Jobs: 1}}, []PlaceMachine{box}, false)
	if line(t, p, "linux:srv").Kind != KindLinux {
		t.Fatal("CI-only machine should hold Large")
	}
}

func TestPlaceNotReadyRunsOnInterimMachine(t *testing.T) {
	// D808: srv is planned but still joining; This PC is Ready and holds Small, so it runs them meanwhile.
	p := Place([]PlaceNeed{{OS: "linux", Size: "small", Jobs: 2}}, []PlaceMachine{thisPC(true), ciBox("srv", false)}, false)
	it := line(t, p, "linux:srv")
	if !it.NotReady || it.Interim == nil || it.Interim.ID != "pc" {
		t.Fatalf("line %+v, want not ready with interim This PC", it)
	}
	if len(p.Spare) != 0 {
		t.Fatalf("spare %+v: the interim machine has jobs", p.Spare)
	}
	// No Ready machine holds the size: no interim, the line waits.
	p = Place([]PlaceNeed{{OS: "linux", Size: "large", Jobs: 1}}, []PlaceMachine{thisPC(true), ciBox("srv", false)}, false)
	if it := line(t, p, "linux:srv"); !it.NotReady || it.Interim != nil {
		t.Fatalf("line %+v, want not ready without interim", it)
	}
}

func TestPlaceKVMOnlyOnKVMMachine(t *testing.T) {
	kvmBox := ciBox("kvm", true)
	kvmBox.KVM = true
	p := Place([]PlaceNeed{{OS: "linux", Size: "medium", Jobs: 2}, {OS: "linux", Size: "medium", KVM: true, Jobs: 1}},
		[]PlaceMachine{ciBox("srv", true), kvmBox}, false)
	if it := line(t, p, "linux:kvm:kvm"); !it.KVM || it.Jobs != 1 {
		t.Fatalf("kvm line %+v", it)
	}
	if it := line(t, p, "linux:srv"); it.Jobs != 2 {
		t.Fatalf("plain line %+v", it)
	}
	// No KVM machine: one needs_kvm line naming the machine to turn it on for.
	p = Place([]PlaceNeed{{OS: "linux", Size: "medium", KVM: true, Jobs: 1}}, []PlaceMachine{ciBox("srv", true)}, false)
	if it := line(t, p, "linux:kvm"); it.Kind != KindNeedsKVM || !it.NeedsKVM || it.Machine == nil || it.Machine.ID != "srv" {
		t.Fatalf("needs_kvm line %+v", it)
	}
}

func TestPlaceKeptRunners(t *testing.T) {
	win := PlaceMachine{ID: "win", Name: "winbuild", OS: "windows", Whole: Size{16, 32}, Budget: Size{8, 16}}
	mac := PlaceMachine{ID: "mac", Name: "macmini", OS: "macos", Ready: true, Whole: Size{8, 16}, Budget: Size{6, 12}, KeptRunners: 2}
	needs := []PlaceNeed{{OS: "windows", Size: "medium", Jobs: 2}, {OS: "macos", Size: "small", Jobs: 1}}
	p := Place(needs, []PlaceMachine{win, mac}, false)
	if it := line(t, p, "windows"); it.Kind != KindKeptReady || !it.New || !it.NotReady || it.Machine.ID != "win" {
		t.Fatalf("windows line %+v", it)
	}
	if it := line(t, p, "macos"); it.Kind != KindKeptReady || it.New || it.NotReady {
		t.Fatalf("macos line %+v", it)
	}
	if p := Place(needs, []PlaceMachine{mac}, false); line(t, p, "windows").Kind != KindNoMachine {
		t.Fatal("want no_machine for Windows")
	}
	if p := Place(needs, []PlaceMachine{win, mac}, true); line(t, p, "windows").Kind != KindPublicKept {
		t.Fatal("want public_kept for a public repository")
	}
}

func TestPlaceHostedAndCantTell(t *testing.T) {
	p := Place([]PlaceNeed{{Hosted: "ubuntu-latest", Jobs: 2}, {Unresolved: "${{ inputs.os }}", Jobs: 1}}, nil, false)
	if it := line(t, p, "hosted"); it.Kind != KindHostedLabel || it.Label != "ubuntu-latest" || it.Jobs != 2 {
		t.Fatalf("hosted %+v", it)
	}
	if it := line(t, p, "cant_tell"); it.What != "${{ inputs.os }}" {
		t.Fatalf("cant_tell %+v", it)
	}
	// No Linux host at all: one linux line with up_to 0.
	p = Place([]PlaceNeed{{OS: "linux", Jobs: 1}}, nil, false)
	if it := line(t, p, "linux"); it.UpTo != 0 || it.Machine != nil {
		t.Fatalf("linux %+v", it)
	}
}
