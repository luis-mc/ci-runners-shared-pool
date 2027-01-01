package hypervvm_test

import (
	"context"
	"errors"
	"strings"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend/hypervvm"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend/hypervvm/fakedriver"
)

var pool = hypervvm.Pool{MemoryMB: 16384, CPUs: 8, DiskFloorBytes: 10 << 30}

// CRSP893: two jobs never add up to more than the pool.
func TestAdmitTwoJobsNeverExceedPool(t *testing.T) {
	d := fakedriver.New()
	c := newCore(d)
	big := hypervvm.Size{CPUs: 4, MemoryMB: 8192}
	for _, id := range []string{"a", "b"} {
		if err := c.Admit(context.Background(), pool, big, 0); err != nil {
			t.Fatalf("%s: %v", id, err)
		}
		l := launch(id)
		l.Size = big
		if _, err := c.Start(context.Background(), l); err != nil {
			t.Fatal(err)
		}
	}
	err := c.Admit(context.Background(), pool, hypervvm.Size{CPUs: 1, MemoryMB: 1024}, 0)
	var w *backend.WaitError
	if !errors.As(err, &w) || !strings.Contains(w.Reason, "16384") {
		t.Fatalf("want a wait, got %v", err)
	}
	if !backend.IsWait(err) {
		t.Fatal("not a wait")
	}
}

// CRSP893: guest memory of a VM crsp did not start counts too.
func TestAdmitCountsForeignGuestMemory(t *testing.T) {
	d := fakedriver.New()
	d.AddVM(hypervvm.VMInfo{Ref: hypervvm.VMRef{ID: "x", Name: "my-dev-box"}, Running: true, MemoryMB: 12288})
	err := newCore(d).Admit(context.Background(), pool, hypervvm.Size{CPUs: 2, MemoryMB: 8192}, 0)
	if !backend.IsWait(err) {
		t.Fatalf("want a wait, got %v", err)
	}
	if hypervvm.GuestBytes(d.VMs()) != 12288<<20 {
		t.Fatal(hypervvm.GuestBytes(d.VMs()))
	}
}

// CRSP893: a job bigger than the whole pool is a failure, not a wait.
func TestAdmitTooBigForPool(t *testing.T) {
	err := newCore(fakedriver.New()).Admit(context.Background(), pool, hypervvm.Size{CPUs: 16, MemoryMB: 4096}, 0)
	if !errors.Is(err, hypervvm.ErrTooBig) || backend.IsWait(err) {
		t.Fatalf("got %v", err)
	}
}

// R5.83: a low disk holds the start and says disk_low.
func TestAdmitDiskFloor(t *testing.T) {
	d := fakedriver.New()
	d.Free = 15 << 30 // 15 GiB free, 8 GiB growth, floor 10: 7 left, under the floor
	err := newCore(d).Admit(context.Background(), pool, hypervvm.Size{CPUs: 2, MemoryMB: 4096}, 0)
	if !backend.IsWait(err) || !strings.Contains(err.Error(), "disk_low") {
		t.Fatalf("got %v", err)
	}
	d.Free = 40 << 30
	if err := newCore(d).Admit(context.Background(), pool, hypervvm.Size{CPUs: 2, MemoryMB: 4096}, 0); err != nil {
		t.Fatal(err)
	}
	d.Free = -1
	if err := newCore(d).Admit(context.Background(), hypervvm.Pool{DiskFloorBytes: 0}, hypervvm.Size{CPUs: 1, MemoryMB: 1}, 0); err != nil {
		t.Fatalf("floor off: %v", err)
	}
}

func TestAdmitNoSizeRefused(t *testing.T) {
	if err := newCore(fakedriver.New()).Admit(context.Background(), pool, hypervvm.Size{}, 0); err == nil {
		t.Fatal("want error")
	}
}

// A stopped VM holds no memory.
func TestStoppedVMsDoNotCount(t *testing.T) {
	vms := []hypervvm.VMInfo{{Running: true, MemoryMB: 1024}, {Running: false, MemoryMB: 8192}}
	if hypervvm.GuestMemoryMB(vms) != 1024 {
		t.Fatal(hypervvm.GuestMemoryMB(vms))
	}
}
