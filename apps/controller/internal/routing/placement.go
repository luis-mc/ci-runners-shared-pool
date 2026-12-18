package routing

// LOOK433 (console port T7; D781, D807, D808): where the jobs of one repository run when Turn on is applied. crsp
// places and sizes the runners itself (D781), so the placement is computed from the machines in the pool and their
// capacity, never asked of the person. The fork rule of port T9 lives in its own file.

import (
	"sort"
	"strings"
)

// Size of one job of a size class: container and kept-runner sizes stay Small 2 CPUs/4 GB, Medium 4/8, Large 8/16 (D647).
type Size struct {
	CPUs float64
	GB   float64
}

// SizeOrder is the size classes a Review line names, smallest first.
var SizeOrder = []string{"small", "medium", "large"}

// Sizes is the CPUs and GB one job of each size class needs (D647).
var Sizes = map[string]Size{
	"small":  {CPUs: 2, GB: 4},
	"medium": {CPUs: 4, GB: 8},
	"large":  {CPUs: 8, GB: 16},
}

// PlaceMachine is one machine of the pool as the placement sees it. The caller reads it from the machines API
// (Machine: join_state, kvm, is_controller, facts and settings), never from a join's internals.
type PlaceMachine struct {
	ID, Name string
	OS       string // linux, windows, macos
	// Ready is the machine's join_state ready (a machine that joined before join_state existed reads ready).
	Ready bool
	// Desktop is a PC a person also works at (This PC): it keeps to its CI budget and is picked after a machine that
	// only runs CI (D781).
	Desktop bool
	// KVM says the machine has /dev/kvm, so it takes the jobs that ask for it (the Android emulator).
	KVM bool
	// LinuxContainers says Linux jobs run here in fresh containers: a Linux machine, or a Windows machine whose engine
	// runs Linux containers, with the machine's switch on (D87, D91).
	LinuxContainers bool
	// Whole is the machine's CPUs and GB; Budget is its CI budget.
	Whole, Budget Size
	// Slots is how many jobs run here at once.
	Slots int
	// KeptRunners is how many persistent (non-container) runners the machine has now.
	KeptRunners int
}

// fits says whether one job of the size runs on the machine. A machine that only runs CI lends all it has to one job;
// a desktop PC keeps to its CI budget (LOOK422 N3).
func (m PlaceMachine) fits(size string) bool {
	z, ok := Sizes[size]
	if !ok {
		z = Sizes["medium"]
	}
	if z.CPUs <= m.Budget.CPUs && z.GB <= m.Budget.GB {
		return true
	}
	return !m.Desktop && z.CPUs <= m.Whole.CPUs && z.GB <= m.Whole.GB
}

// PlaceNeed is one group of a repository's jobs: what they ask a runner for and how many jobs ask it.
type PlaceNeed struct {
	OS   string // linux, windows, macos; "" when the scan cannot tell
	Size string // small, medium, large; "" is medium
	KVM  bool   // the jobs ask for the label kvm
	Jobs int
	// Hosted is the GitHub-hosted label the jobs name; such jobs keep it.
	Hosted string
	// Unresolved is what the scan could not read (a runs-on expression).
	Unresolved string
}

// MachineRef names a machine of a Review line.
type MachineRef struct{ ID, Name string }

// SizeJobs is the jobs of one size.
type SizeJobs struct {
	Size string
	Jobs int
}

// Largest is the largest budget of the pool, for a too_large line (D649).
type Largest struct {
	Machine  string
	CPUs, GB float64
}

// Review item kinds (the PoolReviewItemKind enum).
const (
	KindLinux       = "linux"
	KindKeptReady   = "kept_ready"
	KindNeedsKVM    = "needs_kvm"
	KindNoMachine   = "no_machine"
	KindPublicKept  = "public_kept"
	KindTooLarge    = "too_large"
	KindHostedLabel = "hosted_label"
	KindCantTell    = "cant_tell"
)

// ReviewItem is one line of the Review of Turn on; the fields each kind sets are named in the contract.
type ReviewItem struct {
	ID, Kind string
	Jobs     int
	OS       string
	Sizes    []SizeJobs
	Machine  *MachineRef
	UpTo     int
	// New: a kept_ready runner crsp sets up at Turn on (the machine has none yet).
	New bool
	// NotReady: the line's machine is not Ready yet (contract ready:false, D807).
	NotReady bool
	// Interim is the Ready machine that runs the jobs until Machine is Ready (D808).
	Interim  *MachineRef
	KVM      bool
	NeedsKVM bool
	Size     string
	Largest  *Largest
	Label    string
	What     string
}

// Placement is the Review lines of one repository and the Ready machines that get no job.
type Placement struct {
	Items []ReviewItem
	// Spare is the Ready machines that no line names (as its machine or its interim machine).
	Spare []MachineRef
}

// ciFirst orders machines that only run CI before a desktop PC, keeping the given order otherwise (D781).
func ciFirst(list []PlaceMachine) []PlaceMachine {
	out := append([]PlaceMachine(nil), list...)
	sort.SliceStable(out, func(i, j int) bool { return !out[i].Desktop && out[j].Desktop })
	return out
}

// placeOf is the machine the plan picks for a size: a CI-only machine first, a desktop PC after it; the first of them
// that holds the size.
func placeOf(list []PlaceMachine, size string) (PlaceMachine, bool) {
	for _, m := range ciFirst(list) {
		if m.fits(size) {
			return m, true
		}
	}
	return PlaceMachine{}, false
}

// interimOf is the Ready machine that runs the jobs while their planned machine is not Ready (D808): one of the list
// (the machines of the jobs' system) that holds every size, a KVM machine for KVM jobs, CI-only first.
func interimOf(list []PlaceMachine, planned PlaceMachine, sizes []string, kvm bool) *MachineRef {
	if planned.Ready {
		return nil
	}
	for _, m := range ciFirst(list) {
		if m.ID == planned.ID || !m.Ready || (kvm && !m.KVM) {
			continue
		}
		all := true
		for _, z := range sizes {
			all = all && m.fits(z)
		}
		if all {
			return &MachineRef{ID: m.ID, Name: m.Name}
		}
	}
	return nil
}

// largestOf is the largest budget of a list, by CPUs.
func largestOf(list []PlaceMachine) *Largest {
	if len(list) == 0 {
		return nil
	}
	best := list[0]
	for _, m := range list[1:] {
		if m.Budget.CPUs > best.Budget.CPUs {
			best = m
		}
	}
	return &Largest{Machine: best.Name, CPUs: best.Budget.CPUs, GB: best.Budget.GB}
}

func sizeOf(s string) string {
	if _, ok := Sizes[s]; ok {
		return s
	}
	return "medium"
}

func sum(n map[string]int) int {
	t := 0
	for _, v := range n {
		t += v
	}
	return t
}

func sizesOf(n map[string]int) []string {
	var out []string
	for _, z := range SizeOrder {
		if n[z] > 0 {
			out = append(out, z)
		}
	}
	return out
}

// Place computes the Review lines of a repository from its job needs and the machines of the pool. public is a public
// repository: its Windows and macOS jobs keep their runs-on (a persistent runner never serves a public repository).
func Place(needs []PlaceNeed, pool []PlaceMachine, public bool) Placement {
	var items []ReviewItem
	linux, kvm := map[string]int{}, map[string]int{}
	kept := map[string]map[string]int{"windows": {}, "macos": {}}
	hosted := map[string]int{}
	var hostedOrder []string
	cant, cantWhat := 0, ""
	for _, n := range needs {
		if n.Jobs <= 0 {
			continue
		}
		switch {
		case n.Hosted != "":
			if hosted[n.Hosted] == 0 {
				hostedOrder = append(hostedOrder, n.Hosted)
			}
			hosted[n.Hosted] += n.Jobs
		case n.OS == "linux" && n.KVM:
			kvm[sizeOf(n.Size)] += n.Jobs
		case n.OS == "linux":
			linux[sizeOf(n.Size)] += n.Jobs
		case n.OS == "windows" || n.OS == "macos":
			kept[n.OS][sizeOf(n.Size)] += n.Jobs
		default:
			cant += n.Jobs
			if cantWhat == "" {
				cantWhat = n.Unresolved
			}
		}
	}
	if sum(linux)+sum(kvm) > 0 {
		items = append(items, placeLinux(linux, kvm, pool)...)
	}
	for _, os := range []string{"windows", "macos"} {
		if it := placeKept(os, kept[os], pool, public); len(it) > 0 {
			items = append(items, it...)
		}
	}
	for _, l := range hostedOrder {
		id := "hosted"
		if len(hostedOrder) > 1 {
			id = "hosted:" + l
		}
		items = append(items, ReviewItem{ID: id, Kind: KindHostedLabel, Jobs: hosted[l], Label: l})
	}
	if cant > 0 {
		items = append(items, ReviewItem{ID: "cant_tell", Kind: KindCantTell, Jobs: cant, What: cantWhat})
	}
	return Placement{Items: items, Spare: spareOf(items, pool)}
}

// placeLinux places the Linux jobs on the machines that run Linux containers; KVM jobs apart, only on a KVM machine
// (R3-6). A size no host holds is one too_large line; KVM jobs no KVM machine holds are one needs_kvm line.
func placeLinux(plain, kvm map[string]int, pool []PlaceMachine) []ReviewItem {
	var hosts []PlaceMachine
	for _, m := range pool {
		if m.LinuxContainers {
			hosts = append(hosts, m)
		}
	}
	if len(hosts) == 0 {
		all := map[string]int{}
		for z, n := range plain {
			all[z] += n
		}
		for z, n := range kvm {
			all[z] += n
		}
		return []ReviewItem{{ID: "linux", Kind: KindLinux, Jobs: sum(all), Sizes: []SizeJobs{}, UpTo: 0}}
	}
	var placed, after []ReviewItem
	by := map[string]map[string]int{}
	var order []string
	for _, z := range SizeOrder {
		n := plain[z]
		if n == 0 {
			continue
		}
		m, ok := placeOf(hosts, z)
		if !ok {
			after = append(after, ReviewItem{ID: "linux_" + z, Kind: KindTooLarge, OS: "linux", Size: z, Jobs: n, Largest: largestOf(hosts)})
			continue
		}
		if by[m.ID] == nil {
			by[m.ID] = map[string]int{}
			order = append(order, m.ID)
		}
		by[m.ID][z] += n
	}
	for _, id := range order {
		m := find(hosts, id)
		placed = append(placed, linuxLine("linux:"+m.ID, m, by[id], interimOf(hosts, m, sizesOf(by[id]), false), false))
	}
	var kvmHosts []PlaceMachine
	for _, m := range hosts {
		if m.KVM {
			kvmHosts = append(kvmHosts, m)
		}
	}
	for _, z := range SizeOrder {
		n := kvm[z]
		if n == 0 {
			continue
		}
		if m, ok := placeOf(kvmHosts, z); ok {
			after = append(after, linuxLine("linux:kvm:"+m.ID, m, map[string]int{z: n}, interimOf(kvmHosts, m, []string{z}, true), true))
			continue
		}
		it := ReviewItem{ID: "linux:kvm", Kind: KindNeedsKVM, Jobs: n, NeedsKVM: true}
		if m, ok := placeOf(hosts, z); ok {
			it.Machine = &MachineRef{ID: m.ID, Name: m.Name}
		}
		after = append(after, it)
	}
	return append(placed, after...)
}

func linuxLine(id string, m PlaceMachine, by map[string]int, interim *MachineRef, kvm bool) ReviewItem {
	it := ReviewItem{ID: id, Kind: KindLinux, Jobs: sum(by), Machine: &MachineRef{ID: m.ID, Name: m.Name}, UpTo: m.Slots,
		NotReady: !m.Ready, Interim: interim, KVM: kvm}
	for _, z := range sizesOf(by) {
		it.Sizes = append(it.Sizes, SizeJobs{Size: z, Jobs: by[z]})
	}
	return it
}

// placeKept places a Windows or macOS repository's jobs on one persistent runner's machine (D781): the machine that
// holds the largest size, CI-only first. A public repository keeps its runs-on; a size no machine holds is too_large.
func placeKept(os string, need map[string]int, pool []PlaceMachine, public bool) []ReviewItem {
	if sum(need) == 0 {
		return nil
	}
	if public {
		return []ReviewItem{{ID: os, Kind: KindPublicKept, Jobs: sum(need), OS: os}}
	}
	var fit []PlaceMachine
	for _, m := range pool {
		if m.OS == os {
			fit = append(fit, m)
		}
	}
	if len(fit) == 0 {
		return []ReviewItem{{ID: os, Kind: KindNoMachine, Jobs: sum(need), OS: os}}
	}
	var out []ReviewItem
	keep := map[string]int{}
	for _, z := range SizeOrder {
		n := need[z]
		if n == 0 {
			continue
		}
		held := false
		for _, m := range fit {
			held = held || m.fits(z)
		}
		if held {
			keep[z] = n
			continue
		}
		out = append(out, ReviewItem{ID: os + "_" + z, Kind: KindTooLarge, OS: os, Size: z, Jobs: n, Largest: largestOf(fit)})
	}
	if sum(keep) == 0 {
		return out
	}
	sz := sizesOf(keep)
	host, ok := placeOf(fit, sz[len(sz)-1])
	if !ok {
		host = fit[0]
	}
	line := ReviewItem{ID: os, Kind: KindKeptReady, Jobs: sum(keep), OS: os, Machine: &MachineRef{ID: host.ID, Name: host.Name},
		New: host.KeptRunners == 0, NotReady: !host.Ready}
	// D808: while the planned machine is not Ready, a Ready machine of the system that already has a runner takes them.
	var running []PlaceMachine
	for _, m := range fit {
		if m.KeptRunners > 0 {
			running = append(running, m)
		}
	}
	line.Interim = interimOf(running, host, sz, false)
	return append([]ReviewItem{line}, out...)
}

func find(list []PlaceMachine, id string) PlaceMachine {
	for _, m := range list {
		if m.ID == id {
			return m
		}
	}
	return PlaceMachine{}
}

// spareOf is the Ready machines that no line names (R3-8): they take no job of this repository now.
func spareOf(items []ReviewItem, pool []PlaceMachine) []MachineRef {
	used := map[string]bool{}
	for _, it := range items {
		if it.Machine != nil && !it.NotReady {
			used[it.Machine.ID] = true
		}
		if it.Interim != nil {
			used[it.Interim.ID] = true
		}
	}
	out := []MachineRef{}
	for _, m := range pool {
		if m.Ready && !used[m.ID] {
			out = append(out, MachineRef{ID: m.ID, Name: m.Name})
		}
	}
	return out
}

// HasKVMLabel says a job's labels ask for KVM (the Android emulator).
func HasKVMLabel(labels []string) bool {
	for _, l := range labels {
		if strings.EqualFold(l, "kvm") {
			return true
		}
	}
	return false
}
