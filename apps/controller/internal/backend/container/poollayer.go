package container

import (
	"context"
	"fmt"
	"slices"
	"strings"
)

// The scripts that add a layer to the running persistent pool (CRSP522,
// runners R5.32): the only ones RunPoolLayer runs.
var poolLayerScripts = []string{"add-layer.sh", "check-layer.sh", "layer-state.sh", "layer-runner.sh", "layers-sync.sh"}

// RunPoolLayer runs one pool layer script in the persistent pool container, as
// the pool user (the exec names no user), with stdin. A script that ran and
// failed is no error: its exit code and output say how it went. A pool that is
// not there or not running is an error.
func (b *Backend) RunPoolLayer(ctx context.Context, script string, args []string, stdin string) (exitCode int, output string, err error) {
	if !slices.Contains(poolLayerScripts, script) {
		return -1, "", fmt.Errorf("%s is not a pool layer script", script)
	}
	exists, running, _, err := b.poolState(ctx, PersistentPool)
	if err != nil {
		return -1, "", err
	}
	if !exists || !running {
		return -1, "", fmt.Errorf("the persistent Linux pool is not running on this machine")
	}
	// the scripts of this release are in place before the first call
	if err := b.syncPersistentDue(ctx); err != nil {
		return -1, "", err
	}
	c, err := b.eng.Command(append([]string{"exec", "-i", PersistentPool, "sh", StateDir + "/bin/" + script}, args...)...)
	if err != nil {
		return -1, "", err
	}
	c.Stdin = stdin
	res, err := b.d.Cmd.Run(ctx, c)
	if err != nil {
		return -1, "", fmt.Errorf("pool layer: %s", b.redact(err.Error()))
	}
	out := res.Stdout
	if s := strings.TrimSpace(res.Stderr); s != "" {
		out += s + "\n"
	}
	return res.ExitCode, b.redact(out), nil
}
