package container

import (
	"context"
	"strconv"
	"strings"
	"time"
)

// SupervisorBeatFile is where the pool supervisor writes the time of each tick (CRSP965).
const SupervisorBeatFile = "/tmp/crsp-supervisor/supervisor.beat"

// SupervisorBeatAge says how long ago the supervisor of the persistent pool did
// its last tick, by the clock of the container. known is false when the pool
// does not run or its supervisor writes no beat (an older one).
func (b *Backend) SupervisorBeatAge(ctx context.Context) (age time.Duration, known bool, err error) {
	_, running, _, err := b.poolState(ctx, PersistentPool)
	if err != nil || !running {
		return 0, false, err
	}
	res, err := b.run(ctx, "exec", PersistentPool, "sh", "-c", `read -r t <"$1" && echo $(($(date +%s) - t))`, "sh", SupervisorBeatFile)
	if err != nil {
		return 0, false, err
	}
	n, perr := strconv.ParseInt(strings.TrimSpace(res.Stdout), 10, 64)
	if res.ExitCode != 0 || perr != nil {
		return 0, false, nil
	}
	return time.Duration(max(n, 0)) * time.Second, true, nil
}
