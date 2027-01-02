package container

import (
	"slices"
	"strconv"
	"strings"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend"
)

func TestSplitShareNeverPassesTheShare(t *testing.T) {
	for _, share := range []Limits{{MemoryMB: 9216, CPUs: 4}, {MemoryMB: 11000, CPUs: 3.5}, {MemoryMB: 7, CPUs: 1}} {
		for n := 1; n <= 9; n++ {
			p := SplitShare(share, n)
			if p.MemoryMB*n > share.MemoryMB && share.MemoryMB >= n {
				t.Errorf("%+v over %d: memory %d", share, n, p.MemoryMB)
			}
			if p.CPUs*float64(n) > share.CPUs+0.0001 && share.CPUs >= 0.1*float64(n) {
				t.Errorf("%+v over %d: cpus %g", share, n, p.CPUs)
			}
			if p.MemoryMB == 0 {
				t.Errorf("memory is 0 for %+v over %d", share, n)
			}
		}
	}
	if got := SplitShare(Limits{CPUs: 2}, 2); got.MemoryMB != 0 || got.CPUs != 1 {
		t.Fatalf("a limit that was none stays none: %+v", got)
	}
}

func tmpfsSumMB(args []string) (sum int) {
	for i := 0; i+1 < len(args); i++ {
		if args[i] == "--tmpfs" {
			if m := tmpfsSizeRe.FindStringSubmatch(args[i+1]); m != nil {
				sum += tmpfsMB(m[1], m[2])
			}
		}
	}
	return sum
}

// CRSP845: the RAM-backed work dirs add up to no more than the memory limit.
func TestRunArgsCapsTheTmpfsSumByTheMemoryLimit(t *testing.T) {
	for _, mem := range []int{1024, 3072, 9216, 15 * 1024, 64 * 1024} {
		a, err := RunArgs(PoolSpec{Owner: "luis-mc", Repo: "demo", ImageTag: "crsp/linux:1", Limits: Limits{MemoryMB: mem, CPUs: 1}})
		if err != nil {
			t.Fatal(err)
		}
		if sum := tmpfsSumMB(a); sum > mem {
			t.Errorf("memory %d MB: tmpfs sum %d MB", mem, sum)
		}
	}
}

func TestCapTmpfsSizesKeepsMountOptionsAndNoLimitKeepsSizes(t *testing.T) {
	in := workTmpfsArgs(false, 1001, "")
	if got := capTmpfsSizes(in, 0); strings.Join(got, " ") != strings.Join(in, " ") {
		t.Fatalf("no memory limit changed the args: %v", got)
	}
	if got := capTmpfsSizes(in, 64*1024); strings.Join(got, " ") != strings.Join(in, " ") {
		t.Fatalf("a sum inside the limit changed the args: %v", got)
	}
	got := capTmpfsSizes(in, 3072)
	strip := func(a []string) string { return tmpfsSizeRe.ReplaceAllString(strings.Join(a, " "), "size=") }
	if strip(got) != strip(in) {
		t.Fatalf("other mount options changed:\n%v\n%v", got, in)
	}
	if tmpfsSumMB(got) > 3072 {
		t.Fatalf("sum %d", tmpfsSumMB(got))
	}
}

func limitsOf(c *fakeC) (cpus float64, mem int) {
	for i, x := range c.args {
		switch x {
		case "--cpus":
			cpus, _ = strconv.ParseFloat(c.args[i+1], 64)
		case "--memory":
			mem, _ = strconv.Atoi(strings.TrimSuffix(c.args[i+1], "m"))
		}
	}
	return cpus, mem
}

// CRSP845: a machine with three pools never passes its share, and no pool is
// left with no memory limit.
func TestThreePoolsStayInsideTheMachineShare(t *testing.T) {
	r := newRig(t)
	img := r.image()
	share := backend.RunnerSpec{PoolCPUs: 4, PoolMemoryMB: 9216}
	for i, repo := range []string{"alpha", "beta", "gamma"} {
		s := r.spec("job-"+strconv.Itoa(i), repo, img)
		s.PoolCPUs, s.PoolMemoryMB = share.PoolCPUs, share.PoolMemoryMB
		if _, err := r.b.Start(t.Context(), s, backend.StartConfig{JITConfig: jitSecret}); err != nil {
			t.Fatal(err)
		}
		var cpus float64
		var mem, pools int
		for _, rp := range []string{"alpha", "beta", "gamma"} {
			c := r.pool(rp)
			if c == nil {
				continue
			}
			pools++
			cc, mm := limitsOf(c)
			if mm == 0 {
				t.Errorf("after %d pools: %s has no memory limit", i+1, rp)
			}
			cpus += cc
			mem += mm
		}
		if cpus > 4.0001 || mem > 9216 || pools != i+1 {
			t.Errorf("after %d pools: %g CPUs, %d MB, %d pools; share is 4 CPUs, 9216 MB", i+1, cpus, mem, pools)
		}
	}
}

// A pool made before the share was split (no memory limit, the whole CPU
// share) is lowered when its repository starts a runner and no job runs.
func TestAnOldUncappedPoolIsLoweredToItsPart(t *testing.T) {
	r := newRig(t, func(c *Config) { c.Limits = Limits{} })
	img := r.image()
	for _, repo := range []string{"alpha", "beta", "gamma"} {
		r.start("job-"+repo, repo, img) // no share
	}
	// A pool an older version made has no memory limit; one made now always has.
	for _, repo := range []string{"alpha", "beta", "gamma"} {
		c := r.pool(repo)
		i := slices.Index(c.args, "--memory")
		c.args = slices.Delete(c.args, i, i+4) // --memory and --memory-swap
	}
	s := r.spec("job-2", "alpha", img)
	s.PoolCPUs, s.PoolMemoryMB = 3, 9000
	if _, err := r.b.Start(t.Context(), s, backend.StartConfig{JITConfig: jitSecret}); err != nil {
		t.Fatal(err)
	}
	if cpus, mem := limitsOf(r.pool("alpha")); mem != 3000 || cpus != 1 {
		t.Fatalf("alpha has %g CPUs, %d MB; want its third of 3 CPUs and 9000 MB", cpus, mem)
	}
}

// A pool that runs a job is not lowered: a lower memory limit could kill the job.
func TestABusyPoolIsNotLowered(t *testing.T) {
	r := newRig(t, func(c *Config) { c.Limits = Limits{} })
	img := r.image()
	r.start("job-1", "alpha", img)
	r.start("job-1", "beta", img)
	r.f.workers = 1
	s := r.spec("job-2", "alpha", img)
	s.PoolCPUs, s.PoolMemoryMB = 2, 4000
	if _, err := r.b.Start(t.Context(), s, backend.StartConfig{JITConfig: jitSecret}); err != nil {
		t.Fatal(err)
	}
	if len(r.f.updates) != 0 {
		t.Fatalf("a busy pool was updated: %v", r.f.updates)
	}
}
