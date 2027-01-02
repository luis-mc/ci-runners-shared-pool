package container

import (
	"context"
	"fmt"
	"strings"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend"
)

// The runner home of a pool container is a named volume on the disk of the engine (CRSP922,
// owner decision D286, runners R5.63). Before, it was a tmpfs in RAM that counted against the
// container's memory cap, and a big checkout was killed with exit 137. The volume is made when
// the pool container is made, removed when it is removed, and a sweep at start-up removes the
// ones a crash left. Each job's own folder is still removed when the job ends (runners R5.26).

// prepareHome makes the home volume of a pool container and gives it to the pool's uid. Both steps
// are safe to repeat: a volume that exists is kept, and the owner is set again.
func (b *Backend) prepareHome(ctx context.Context, pool string, uid int, image string) error {
	if uid == 0 {
		uid = JobUID
	}
	if err := b.step(ctx, "pool home volume", b.withController(HomeVolumeArgs(pool)), ""); err != nil {
		return err
	}
	return b.step(ctx, "pool home owner", HomeOwnArgs(pool, uid, image), "")
}

// removeHome removes the home volume of a pool container that is gone. A volume that is not there
// is no error; any other failure is logged, and the sweep at the next start of the agent tries again.
func (b *Backend) removeHome(ctx context.Context, pool string) {
	res, err := b.run(context.WithoutCancel(ctx), "volume", "rm", "-f", PoolHomeVolume(pool))
	if err != nil {
		return
	}
	if res.ExitCode != 0 && !strings.Contains(strings.ToLower(res.Stderr), "no such volume") {
		b.log("start", "could not remove the work volume of "+pool+": "+b.redact(strings.TrimSpace(res.Stderr)))
	}
}

// checkWorkDisk holds a job that would start on a disk with too little room for its folder. The
// answer is a WaitError, so the console shows the reason and no attempt counts (runners R5.83).
// A disk that cannot be read never holds a job.
func (b *Backend) checkWorkDisk(ctx context.Context) error {
	free, ok := b.diskFreeMB(ctx)
	if !ok || free >= WorkDiskFloorMB {
		return nil
	}
	return &backend.WaitError{Reason: fmt.Sprintf("the disk has %d GB free; a job needs at least %d GB for its work folder, so it waits", free/1024, WorkDiskFloorMB/1024)}
}

// SweepJobVolumes removes the work volumes no container uses: the runner homes of pool containers
// and the volumes of pairs that a crash of the agent, the engine or the machine left behind. Only
// a volume with a crsp label and no container is removed; an engine that refuses one (it is in
// use after all) keeps it. It takes the backend lock, so no start is half way between making a
// volume and making its container. It returns the names it removed.
func (b *Backend) SweepJobVolumes(ctx context.Context) ([]string, error) {
	if !b.mayClean(ctx) {
		return nil, nil
	}
	b.mu.Lock()
	defer b.mu.Unlock()
	var gone []string
	for _, label := range []string{LabelJobVolume, LabelDockerJob} {
		res, err := b.run(ctx, "volume", "ls", "-q", "--filter", "dangling=true", "--filter", "label="+label)
		if err != nil {
			return gone, err
		}
		if res.ExitCode != 0 {
			return gone, fmt.Errorf("docker volume ls: %s", b.redact(strings.TrimSpace(res.Stderr)))
		}
		for _, v := range strings.Fields(res.Stdout) {
			if !strings.HasPrefix(v, "crsp-") || v == LockVolume || b.foreign(ctx, "volume", v) {
				continue
			}
			r, err := b.run(ctx, "volume", "rm", v)
			if err != nil {
				return gone, err
			}
			if r.ExitCode == 0 {
				gone = append(gone, v)
			}
		}
	}
	return gone, nil
}
