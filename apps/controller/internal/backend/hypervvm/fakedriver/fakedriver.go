// Package fakedriver is the in-memory hypervvm.Driver that every test uses.
// It starts no hypervisor. A dialled VM runs the real guest side of the
// channel (vmguest.Serve) on a net.Pipe, so the wire path is tested too.
package fakedriver

import (
	"context"
	"errors"
	"fmt"
	"net"
	"path/filepath"
	"sort"
	"strings"
	"sync"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend/hypervvm"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend/hypervvm/vmguest"
)

// Driver is the fake.
type Driver struct {
	mu sync.Mutex

	// Handler is what the guest does with a job; nil returns exit 0.
	Handler vmguest.Handler
	// Free is the free bytes FreeBytes reports; 0 means plenty.
	Free int64
	// HostInfo is what Host reports; the zero value is enabled.
	HostInfo *hypervvm.HostInfo
	// Fail makes a call fail: the key is the method name.
	Fail map[string]error
	// DialFailures is how many Dial calls fail before one works.
	DialFailures int
	// WrongGuestID makes the guest name another VM in its hello.
	WrongGuestID bool

	vms    map[string]*vm
	disks  map[string]string // path -> parent
	Events []string
	// Seen holds every string argument of every call, so a test can check that
	// a secret never reached the driver.
	Seen  []string
	Fence map[string][]hypervvm.FenceRule
	// Sizes and Max are the file size and the maximum size of a disk; a test
	// sets Sizes to grow a cache disk.
	Sizes map[string]int64
	Max   map[string]int64
	next  int
	// Foreign VMs that crsp did not make, listed by List.
	Foreign []hypervvm.VMInfo
}

type vm struct {
	info    hypervvm.VMInfo
	spec    hypervvm.VMSpec
	started bool
}

var _ hypervvm.Driver = (*Driver)(nil)

// New makes an empty fake.
func New() *Driver {
	return &Driver{vms: map[string]*vm{}, disks: map[string]string{}, Fail: map[string]error{}, Fence: map[string][]hypervvm.FenceRule{}, Sizes: map[string]int64{}, Max: map[string]int64{}}
}

func (d *Driver) rec(call string, args ...string) error {
	d.Events = append(d.Events, call+" "+strings.Join(args, " "))
	d.Seen = append(d.Seen, args...)
	if err := d.Fail[call]; err != nil {
		return err
	}
	return nil
}

// Host implements Driver.
func (d *Driver) Host(context.Context) (hypervvm.HostInfo, error) {
	d.mu.Lock()
	defer d.mu.Unlock()
	if err := d.rec("Host"); err != nil {
		return hypervvm.HostInfo{}, err
	}
	if d.HostInfo != nil {
		return *d.HostInfo, nil
	}
	return hypervvm.HostInfo{Enabled: true, SwitchPresent: true}, nil
}

// NewDiff implements Driver.
func (d *Driver) NewDiff(_ context.Context, parent, child string) error {
	d.mu.Lock()
	defer d.mu.Unlock()
	if err := d.rec("NewDiff", parent, child); err != nil {
		return err
	}
	d.disks[child] = parent
	d.Sizes[child] = 4 << 20
	return nil
}

// RemoveDisk implements Driver.
func (d *Driver) RemoveDisk(_ context.Context, path string) error {
	d.mu.Lock()
	defer d.mu.Unlock()
	if err := d.rec("RemoveDisk", path); err != nil {
		return err
	}
	delete(d.disks, path)
	delete(d.Sizes, path)
	return nil
}

// FreeBytes implements Driver.
func (d *Driver) FreeBytes(_ context.Context, dir string) (int64, error) {
	d.mu.Lock()
	defer d.mu.Unlock()
	if err := d.rec("FreeBytes", dir); err != nil {
		return 0, err
	}
	if d.Free == 0 {
		return 1 << 50, nil
	}
	if d.Free < 0 {
		return 0, nil
	}
	return d.Free, nil
}

// NewDisk implements Driver.
func (d *Driver) NewDisk(_ context.Context, path string, maxBytes int64) error {
	d.mu.Lock()
	defer d.mu.Unlock()
	if err := d.rec("NewDisk", path); err != nil {
		return err
	}
	d.disks[path] = ""
	d.Sizes[path] = 1 << 20 // an empty dynamic disk is small
	d.Max[path] = maxBytes
	return nil
}

// DiskBytes implements Driver.
func (d *Driver) DiskBytes(_ context.Context, path string) (int64, error) {
	d.mu.Lock()
	defer d.mu.Unlock()
	if err := d.rec("DiskBytes", path); err != nil {
		return 0, err
	}
	if _, ok := d.disks[path]; !ok {
		return 0, fmt.Errorf("%s: %w", path, hypervvm.ErrNoDisk)
	}
	return d.Sizes[path], nil
}

// ListDisks implements Driver.
func (d *Driver) ListDisks(_ context.Context, dir string) ([]string, error) {
	d.mu.Lock()
	defer d.mu.Unlock()
	if err := d.rec("ListDisks", dir); err != nil {
		return nil, err
	}
	var out []string
	for p := range d.disks {
		if strings.HasSuffix(p, hypervvm.DiskSuffix) && strings.HasPrefix(filepath.Clean(p), filepath.Clean(dir)) {
			out = append(out, p)
		}
	}
	sort.Strings(out)
	return out, nil
}

// AddDisk puts a disk file in the fake, as if an earlier run left it.
func (d *Driver) AddDisk(path string) {
	d.mu.Lock()
	defer d.mu.Unlock()
	d.disks[path] = ""
}

// Disks returns the disk files now.
func (d *Driver) Disks() []string {
	d.mu.Lock()
	defer d.mu.Unlock()
	var out []string
	for p := range d.disks {
		out = append(out, p)
	}
	sort.Strings(out)
	return out
}

// NewVM implements Driver.
func (d *Driver) NewVM(_ context.Context, s hypervvm.VMSpec) (hypervvm.VMRef, error) {
	d.mu.Lock()
	defer d.mu.Unlock()
	if err := d.rec("NewVM", s.Name, s.Disk, s.Switch); err != nil {
		return hypervvm.VMRef{}, err
	}
	d.next++
	ref := hypervvm.VMRef{ID: fmt.Sprintf("00000000-0000-0000-0000-%012d", d.next), Name: s.Name}
	d.vms[ref.ID] = &vm{spec: s, info: hypervvm.VMInfo{Ref: ref, Notes: hypervvm.Notes(s.Owner, s.JobID),
		Disks: []string{s.Disk}, MemoryMB: s.MemoryMB, CPUs: s.CPUs}}
	return ref, nil
}

// AddVM puts a VM in the fake, as if an earlier run or another tool made it.
func (d *Driver) AddVM(info hypervvm.VMInfo) {
	d.mu.Lock()
	defer d.mu.Unlock()
	d.vms[info.Ref.ID] = &vm{info: info}
}

// ApplyFence implements Driver.
func (d *Driver) ApplyFence(_ context.Context, ref hypervvm.VMRef, rules []hypervvm.FenceRule) error {
	d.mu.Lock()
	defer d.mu.Unlock()
	if err := d.rec("ApplyFence", ref.ID); err != nil {
		return err
	}
	d.Fence[ref.ID] = append([]hypervvm.FenceRule(nil), rules...)
	return nil
}

// Attach implements Driver.
func (d *Driver) Attach(_ context.Context, ref hypervvm.VMRef, disk string) error {
	d.mu.Lock()
	defer d.mu.Unlock()
	if err := d.rec("Attach", ref.ID, disk); err != nil {
		return err
	}
	v, ok := d.vms[ref.ID]
	if !ok {
		return errors.New("no such VM")
	}
	v.info.Disks = append(v.info.Disks, disk)
	return nil
}

// Detach implements Driver.
func (d *Driver) Detach(_ context.Context, ref hypervvm.VMRef, disk string) error {
	d.mu.Lock()
	defer d.mu.Unlock()
	if err := d.rec("Detach", ref.ID, disk); err != nil {
		return err
	}
	v, ok := d.vms[ref.ID]
	if !ok {
		return nil
	}
	var keep []string
	for _, x := range v.info.Disks {
		if x != disk {
			keep = append(keep, x)
		}
	}
	v.info.Disks = keep
	return nil
}

// Start implements Driver. It refuses a VM with no fence: the fake keeps the
// rule the real driver must keep (no fence, no start).
func (d *Driver) Start(_ context.Context, ref hypervvm.VMRef) error {
	d.mu.Lock()
	defer d.mu.Unlock()
	if err := d.rec("Start", ref.ID); err != nil {
		return err
	}
	v, ok := d.vms[ref.ID]
	if !ok {
		return errors.New("no such VM")
	}
	if len(d.Fence[ref.ID]) == 0 {
		return errors.New("fake: VM started with no network fence")
	}
	v.started, v.info.Running = true, true
	return nil
}

// Stop implements Driver.
func (d *Driver) Stop(_ context.Context, ref hypervvm.VMRef) error {
	d.mu.Lock()
	defer d.mu.Unlock()
	if err := d.rec("Stop", ref.ID); err != nil {
		return err
	}
	if v, ok := d.vms[ref.ID]; ok {
		v.started, v.info.Running = false, false
	}
	return nil
}

// RemoveVM implements Driver.
func (d *Driver) RemoveVM(_ context.Context, ref hypervvm.VMRef) error {
	d.mu.Lock()
	defer d.mu.Unlock()
	if err := d.rec("RemoveVM", ref.ID); err != nil {
		return err
	}
	delete(d.vms, ref.ID)
	delete(d.Fence, ref.ID)
	return nil
}

// List implements Driver.
func (d *Driver) List(context.Context) ([]hypervvm.VMInfo, error) {
	d.mu.Lock()
	defer d.mu.Unlock()
	if err := d.rec("List"); err != nil {
		return nil, err
	}
	var out []hypervvm.VMInfo
	for _, v := range d.vms {
		out = append(out, v.info)
	}
	out = append(out, d.Foreign...)
	sort.Slice(out, func(i, j int) bool { return out[i].Ref.Name < out[j].Ref.Name })
	return out, nil
}

// VMs returns the VMs now.
func (d *Driver) VMs() []hypervvm.VMInfo {
	d.mu.Lock()
	defer d.mu.Unlock()
	var out []hypervvm.VMInfo
	for _, v := range d.vms {
		out = append(out, v.info)
	}
	sort.Slice(out, func(i, j int) bool { return out[i].Ref.Name < out[j].Ref.Name })
	return out
}

// Dial implements Driver: a guest runs vmguest.Serve on the other end.
func (d *Driver) Dial(ctx context.Context, ref hypervvm.VMRef) (net.Conn, error) {
	d.mu.Lock()
	if err := d.rec("Dial", ref.ID); err != nil {
		d.mu.Unlock()
		return nil, err
	}
	if d.DialFailures > 0 {
		d.DialFailures--
		d.mu.Unlock()
		return nil, errors.New("guest service not listening yet")
	}
	v, ok := d.vms[ref.ID]
	if !ok || !v.started {
		d.mu.Unlock()
		return nil, errors.New("VM is not running")
	}
	h, wrong := d.Handler, d.WrongGuestID
	d.mu.Unlock()
	if h == nil {
		h = func(context.Context, vmguest.Job, func(string, string)) vmguest.Result { return vmguest.Result{} }
	}
	host, guest := net.Pipe()
	id := ref.ID
	if wrong {
		id = "ffffffff-ffff-ffff-ffff-ffffffffffff"
	}
	go func() { _ = vmguest.Serve(context.WithoutCancel(ctx), guest, id, h) }()
	return host, nil
}
