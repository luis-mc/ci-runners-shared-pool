package container

import (
	"context"
	"errors"
	"regexp"
	"strconv"
	"strings"
)

// poolNamePrefix starts the name of every per-repository pool container.
const poolNamePrefix = "crsp-pool-"

// SplitShare divides the machine's share of CPUs and memory over n pool
// containers, so the sum of the pools never passes the share (CRSP845). A limit
// of 0 (none) stays 0. CPUs are cut to a tenth of a CPU, rounded down, and a
// pool is never left with less than a tenth.
func SplitShare(share Limits, n int) Limits {
	if n < 1 {
		n = 1
	}
	out := share
	if share.MemoryMB > 0 {
		out.MemoryMB = max(1, share.MemoryMB/n)
	}
	if share.CPUs > 0 {
		out.CPUs = max(0.1, float64(int(share.CPUs*10/float64(n)))/10)
	}
	return out
}

var (
	tmpfsSizeRe = regexp.MustCompile(`size=(\d+)([kmg]?)`)
	shmSizeRe   = regexp.MustCompile(`^(\d+)([kmg]?)$`)
)

// capTmpfsSizes lowers the `size=` of the `--tmpfs` mounts and the `--shm-size`
// in args so that together they take at most half of the memory limit of the
// container. A tmpfs and /dev/shm are backed by RAM, so sizes near the limit
// let a job fill the memory before the file system says no (CRSP845, CRSP977).
// With no memory limit, or a sum inside that half, args stay as they are. Only
// the sizes change, never the other mount options.
func capTmpfsSizes(args []string, memoryMB int) []string {
	if memoryMB <= 0 {
		return args
	}
	var sum int
	sizes := map[int]int{} // index of the value -> size in MB
	shm := -1
	for i := 0; i+1 < len(args); i++ {
		switch args[i] {
		case "--tmpfs":
			if m := tmpfsSizeRe.FindStringSubmatch(args[i+1]); m != nil {
				sizes[i+1] = tmpfsMB(m[1], m[2])
				sum += sizes[i+1]
			}
		case "--shm-size":
			if m := shmSizeRe.FindStringSubmatch(args[i+1]); m != nil {
				shm = i + 1
				sizes[shm] = tmpfsMB(m[1], m[2])
				sum += sizes[shm]
			}
		}
	}
	half := memoryMB / 2
	if sum <= half {
		return args
	}
	out := append([]string(nil), args...)
	for i, mb := range sizes {
		scaled := strconv.Itoa(max(1, mb*half/sum)) + "m" // rounds down: the sum stays inside
		if i == shm {
			out[i] = scaled
		} else {
			out[i] = tmpfsSizeRe.ReplaceAllString(out[i], "size="+scaled)
		}
	}
	return out
}

func tmpfsMB(n, unit string) int {
	v, _ := strconv.Atoi(n)
	switch unit {
	case "g":
		return v * 1024
	case "k":
		return v / 1024
	case "":
		return v / (1024 * 1024)
	}
	return v
}

// repoPoolNames lists the pool containers of repositories on this engine, stopped
// ones too: each of them holds a part of the machine's share.
func (b *Backend) repoPoolNames(ctx context.Context) ([]string, error) {
	res, err := b.run(ctx, "ps", "-a", "--filter", "label="+LabelPool, "--format", `{{.Names}}`)
	if err != nil {
		return nil, err
	}
	if res.ExitCode != 0 {
		return nil, nil
	}
	var out []string
	for _, n := range strings.Fields(res.Stdout) {
		if strings.HasPrefix(n, poolNamePrefix) {
			out = append(out, n)
		}
	}
	return out, nil
}

// shareFor gives the limits of a pool container that is about to be made: the
// machine's share split over the pools that exist and this one. The pools that
// already exist are lowered to the same part with `docker update`, so the sum
// stays inside the share when a repository joins (CRSP845). A pool that cannot
// be lowered (it uses more than its new part) keeps its limit and the problem
// is logged; the share is a cap, not a kill.
func (b *Backend) shareFor(ctx context.Context, name string, share Limits) Limits {
	if share.MemoryMB <= 0 && share.CPUs <= 0 {
		return share
	}
	names, err := b.repoPoolNames(ctx)
	if err != nil {
		return share
	}
	others := names[:0:0]
	for _, n := range names {
		if n != name {
			others = append(others, n)
		}
	}
	part := SplitShare(share, len(others)+1+len(b.liveDockerJobs(ctx)))
	for _, n := range others {
		b.lowerPool(ctx, n, part)
	}
	return part
}

// alignPool lowers an existing pool container to its part of the share when it
// holds more (or none), for example a pool made before the share was split.
func (b *Backend) alignPool(ctx context.Context, name string, share Limits) {
	if share.MemoryMB <= 0 && share.CPUs <= 0 {
		return
	}
	names, err := b.repoPoolNames(ctx)
	if err != nil {
		return
	}
	n := 1
	for _, o := range names {
		if o != name {
			n++
		}
	}
	part := SplitShare(share, n+len(b.liveDockerJobs(ctx)))
	cpus, memMB, err := b.currentLimits(ctx, name)
	if err != nil {
		return
	}
	tooMuchMem := part.MemoryMB > 0 && (memMB == 0 || memMB > part.MemoryMB)
	tooMuchCPU := part.CPUs > 0 && (cpus == 0 || cpus > part.CPUs+0.001)
	if tooMuchMem || tooMuchCPU {
		b.lowerPool(ctx, name, part)
	}
}

// currentLimits reads the CPU and memory limit of a pool container; 0 is none.
func (b *Backend) currentLimits(ctx context.Context, name string) (cpus float64, memMB int, err error) {
	res, err := b.run(ctx, "inspect", "--format", "{{.HostConfig.NanoCpus}} {{.HostConfig.Memory}}", name)
	if err != nil {
		return 0, 0, err
	}
	f := strings.Fields(res.Stdout)
	if res.ExitCode != 0 || len(f) != 2 {
		return 0, 0, errors.New("limits of " + name + " not read")
	}
	nano, _ := strconv.ParseInt(f[0], 10, 64)
	mem, _ := strconv.ParseInt(f[1], 10, 64)
	return float64(nano) / 1e9, int(mem / (1024 * 1024)), nil
}

// lowerPool applies part to a pool container that exists. A pool that runs a
// job is left as it is: a lower memory limit could kill the job.
func (b *Backend) lowerPool(ctx context.Context, name string, part Limits) {
	if busy, err := b.busy(ctx, name); err != nil || busy {
		b.log("pool", "share of "+name+" not lowered now: a job runs or the pool cannot be read")
		return
	}
	args := []string{"update"}
	if part.MemoryMB > 0 {
		m := strconv.Itoa(part.MemoryMB) + "m"
		args = append(args, "--memory", m, "--memory-swap", m)
	}
	if part.CPUs > 0 {
		args = append(args, "--cpus", strconv.FormatFloat(part.CPUs, 'f', -1, 64))
	}
	if len(args) == 1 {
		return
	}
	res, err := b.run(ctx, append(args, name)...)
	switch {
	case err != nil:
		b.log("pool", "could not lower the share of "+name+": "+err.Error())
	case res.ExitCode != 0:
		b.log("pool", "could not lower the share of "+name+": "+strings.TrimSpace(res.Stderr))
	}
}
