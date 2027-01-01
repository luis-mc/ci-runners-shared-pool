// Package hypervvm runs one Windows job in a fresh Hyper-V VM (runners R5.16,
// decision 0006, CRSP892). Each job gets a differencing disk on top of a
// read-only golden disk, a generation 2 VM, a network fence and a guest
// channel; the JIT config goes to the VM only over that channel.
//
// Every Hyper-V and Windows call sits behind Driver. Tests use the fake in
// package fakedriver and never touch a hypervisor. The real driver is built
// only for Windows (driver_windows.go) and is unproven until the owner runs
// the hand spike (CRSP889).
//
// The feature is off unless a repository turns it on (see Enabled); no
// existing Windows runner path calls this package.
package hypervvm

import (
	"context"
	"errors"
	"net"
	"strings"
)

// Marker is put in the notes of every VM this package makes, so the start-up
// sweep can tell its own VMs from anyone else's. A VM without it is never
// touched (R5.162).
const Marker = "crsp-job-vm"

// NamePrefix starts the name of every VM this package makes.
const NamePrefix = "crsp-job-"

// DiskSuffix ends every disk file this package makes.
const DiskSuffix = ".crsp-job.vhdx"

// Errors.
var (
	// ErrNotSupported is returned by the driver on a system without Hyper-V
	// (every system but Windows).
	ErrNotSupported = errors.New("Hyper-V VM jobs run only on Windows")
	// ErrNoDisk is wrapped when a disk file does not exist.
	ErrNoDisk = errors.New("no such disk")
	// ErrFenceFailed is wrapped when the network fence could not be applied.
	// The VM is not started: no fence, no network.
	ErrFenceFailed = errors.New("the network fence could not be applied")
)

// VMRef names a VM to the driver.
type VMRef struct {
	// ID is the Hyper-V VM id (a GUID text).
	ID   string
	Name string
}

// VMSpec is the VM to create.
type VMSpec struct {
	Name     string
	JobID    string
	Owner    string // agent id, in the notes
	CPUs     int
	MemoryMB int
	// Disk is the job's differencing disk.
	Disk string
	// Switch is the internal NAT switch the VM joins.
	Switch string
}

// VMInfo is one VM the driver sees.
type VMInfo struct {
	Ref     VMRef
	Notes   string
	Running bool
	// Disks are the disk files attached to the VM.
	Disks []string
	// MemoryMB is the memory assigned to the VM now.
	MemoryMB int
	// CPUs is the virtual processor count.
	CPUs int
}

// HostInfo is what the host says about Hyper-V.
type HostInfo struct {
	// Enabled is true when the Hyper-V feature is on and the hypervisor runs.
	Enabled bool
	// Reason says why not, in plain words.
	Reason string
	// Switch is the NAT switch crsp made, when it exists.
	SwitchPresent bool
}

// Driver is every call into Hyper-V and the host. Calls are idempotent where
// they can be: removing what is gone is no error.
type Driver interface {
	// Host reads the Hyper-V state.
	Host(ctx context.Context) (HostInfo, error)
	// NewDiff makes a differencing disk child on top of the read-only parent.
	NewDiff(ctx context.Context, parent, child string) error
	// RemoveDisk deletes a disk file. A missing file is no error.
	RemoveDisk(ctx context.Context, path string) error
	// FreeBytes is the free space of the volume that holds dir.
	FreeBytes(ctx context.Context, dir string) (int64, error)
	// NewDisk makes an empty dynamic disk of at most maxBytes (a cache disk).
	NewDisk(ctx context.Context, path string, maxBytes int64) error
	// DiskBytes is the size of the disk file on the host. It wraps ErrNoDisk
	// when the file does not exist.
	DiskBytes(ctx context.Context, path string) (int64, error)
	// ListDisks lists the disk files in dir that end with DiskSuffix.
	ListDisks(ctx context.Context, dir string) ([]string, error)
	// NewVM creates a stopped VM with the spec.
	NewVM(ctx context.Context, s VMSpec) (VMRef, error)
	// ApplyFence sets the network rules of the VM. It must succeed before Start.
	ApplyFence(ctx context.Context, ref VMRef, rules []FenceRule) error
	// Attach and Detach add and remove a data disk of a VM. The disk is
	// attached as it is: a job that must not change a shared disk gets a
	// throwaway differencing layer instead (package cachedisk).
	Attach(ctx context.Context, ref VMRef, disk string) error
	Detach(ctx context.Context, ref VMRef, disk string) error
	// Start boots the VM.
	Start(ctx context.Context, ref VMRef) error
	// Stop turns the VM off. It is a power-off: the VM is deleted next.
	Stop(ctx context.Context, ref VMRef) error
	// RemoveVM deletes the VM and its fence rules. A missing VM is no error.
	RemoveVM(ctx context.Context, ref VMRef) error
	// List returns every VM on the host, not only crsp's.
	List(ctx context.Context) ([]VMInfo, error)
	// Dial opens the guest channel of the VM over a Hyper-V socket.
	Dial(ctx context.Context, ref VMRef) (net.Conn, error)
}

// IsOurs says whether a VM was made by this package.
func IsOurs(v VMInfo) bool {
	return strings.HasPrefix(v.Ref.Name, NamePrefix) && strings.Contains(v.Notes, Marker)
}

// Notes is the notes text of a VM of this package.
func Notes(owner, jobID string) string {
	return Marker + ";owner=" + owner + ";job=" + jobID
}

// NotesJob reads the job id back from the notes; empty if none.
func NotesJob(notes string) string {
	for _, p := range strings.Split(notes, ";") {
		if v, ok := strings.CutPrefix(p, "job="); ok {
			return v
		}
	}
	return ""
}

// NotesOwner reads the owner back from the notes.
func NotesOwner(notes string) string {
	for _, p := range strings.Split(notes, ";") {
		if v, ok := strings.CutPrefix(p, "owner="); ok {
			return v
		}
	}
	return ""
}
