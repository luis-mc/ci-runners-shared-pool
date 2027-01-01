package main

import (
	"context"
	"log/slog"
	"os"
	"strings"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend/hypervvm"
)

// Windows VM jobs exist on a machine only when its owner sets these by hand.
// With CRSP_WINDOWS_VM_IMAGE unset nothing is built and the machine runs jobs
// as it always did (runners R5.160, CRSP892).
const (
	envVMImage   = "CRSP_WINDOWS_VM_IMAGE"           // the golden disk (VHDX) new jobs start from
	envVMImages  = "CRSP_WINDOWS_VM_IMAGE_DIR"       // a folder of golden disks kept by crsp: newest is current, older ones expire (CRSP899); wins over the single disk
	envVMDir     = "CRSP_WINDOWS_VM_DIR"             // where job disks live
	envVMAllow   = "CRSP_WINDOWS_VM_ALLOW"           // comma list of address:port a job VM may reach (controller, mirrors, hub)
	envVMHost    = "CRSP_WINDOWS_VM_HOST"            // the host address on the VM switch
	envVMPorts   = "CRSP_WINDOWS_VM_PORTS"           // comma list of host ports a job VM may reach
	envVMFloorGB = "CRSP_WINDOWS_VM_FLOOR_GB"        // the disk floor, default 10
	envVMMemMB   = "CRSP_WINDOWS_VM_MEMORY_MB"       // the pool's memory for all job VMs together; unset is no cap of crsp's own
	envVMCPUs    = "CRSP_WINDOWS_VM_CPUS"            // the pool's CPUs for all job VMs together
	envVMCacheGB = "CRSP_WINDOWS_VM_CACHE_GB"        // the most one repository cache disk may hold; default 20, 0 turns cache disks off
	envVMBudget  = "CRSP_WINDOWS_VM_CACHE_BUDGET_GB" // all cache disks together; unset is no budget
)

// vmConfig is what the owner set; zero Image means off.
type vmConfig struct {
	Image, ImageDir, Dir, Host string
	Allow                      []string
	Ports                      []string
	FloorGB                    int
	MemoryMB, CPUs             int
	// CacheGB is the quota of one cache disk (0 is no cache disks); CacheBudgetGB the total (0 is none set).
	CacheGB, CacheBudgetGB int
}

func readVMConfig(get func(string) string) vmConfig {
	split := func(s string) []string {
		var out []string
		for _, p := range strings.Split(s, ",") {
			if p = strings.TrimSpace(p); p != "" {
				out = append(out, p)
			}
		}
		return out
	}
	c := vmConfig{Image: strings.TrimSpace(get(envVMImage)), ImageDir: strings.TrimSpace(get(envVMImages)), Dir: strings.TrimSpace(get(envVMDir)),
		Host: strings.TrimSpace(get(envVMHost)), Allow: split(get(envVMAllow)), Ports: split(get(envVMPorts)), FloorGB: 10}
	if v, ok := digits(get(envVMFloorGB)); ok {
		c.FloorGB = v
	}
	c.MemoryMB, _ = digits(get(envVMMemMB))
	c.CPUs, _ = digits(get(envVMCPUs))
	c.CacheGB = 20
	if v, ok := digits(get(envVMCacheGB)); ok {
		c.CacheGB = v
	}
	c.CacheBudgetGB, _ = digits(get(envVMBudget))
	return c
}

// digits reads a whole number; false for empty or anything else.
func digits(s string) (int, bool) {
	s = strings.TrimSpace(s)
	if s == "" || len(s) > 9 {
		return 0, false
	}
	v := 0
	for _, r := range s {
		if r < '0' || r > '9' {
			return 0, false
		}
		v = v*10 + int(r-'0')
	}
	return v, true
}

// agentWindowsVM builds the Windows job VM backend for this agent, or nil when
// the machine is not Windows or the owner set nothing. It also sweeps the VMs
// an earlier agent run left behind (CRSP894).
func agentWindowsVM(logger *slog.Logger, owner string) backend.Backend {
	cfg := readVMConfig(os.Getenv)
	if (cfg.Image == "" && cfg.ImageDir == "") || cfg.Dir == "" {
		return nil
	}
	b := newWindowsVMBackend(logger, owner, cfg)
	if b == nil {
		return nil
	}
	if vb, ok := b.(*hypervvm.Backend); ok {
		if gone, err := vb.SweepAtStart(context.Background()); err != nil {
			logger.Warn("sweep Windows job VMs left by an earlier run", "err", err)
		} else if len(gone) > 0 {
			logger.Info("removed Windows job VMs left by an earlier run", "vms", gone)
		}
	}
	return b
}
