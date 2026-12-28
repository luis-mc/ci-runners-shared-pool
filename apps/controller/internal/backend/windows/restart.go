package windows

import (
	"context"
	"strings"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runners"
)

// RestartServices implements backend.ServiceRestarter (CRSP832). It restarts
// only the named services that are crsp's own runner services (managed, with a
// crsp account), and it leaves a service alone whose runner has a job assigned
// or is being removed. A service that is not on the list of crsp's own is never
// named in a command: the names come from the caller, the decision from the
// list this backend finds itself.
func (b *Backend) RestartServices(ctx context.Context, services []string) ([]backend.ServiceRestart, error) {
	found, err := b.Find(ctx)
	if err != nil {
		return nil, err
	}
	own := map[string]backend.Found{}
	for _, f := range found {
		if f.Managed && strings.HasPrefix(accountName(f.Account), runners.AccountPrefix) {
			own[f.ServiceName] = f
		}
	}
	var out []backend.ServiceRestart
	for _, name := range services {
		r := backend.ServiceRestart{Service: name}
		f, ok := own[name]
		switch {
		case !ok:
			r.Skipped = "it is not a crsp runner service"
		case b.isRemoving(name):
			r.Skipped = "it is being removed"
		default:
			if st, serr := b.ListenerState(ctx, name); serr == nil && st == backend.ListenerBusy {
				r.Skipped = "a job is running on it"
				break
			}
			env := map[string]string{"CRSP_SERVICE": f.ServiceName, "CRSP_RUNNER": f.Name}
			if err := b.stopServiceBounded(ctx, f.ServiceName); err != nil {
				r.Err = b.redact(err.Error())
				break
			}
			if err := b.startService(ctx, env, accountName(f.Account)); err != nil {
				r.Err = b.redact(err.Error())
				break
			}
			r.Restarted = true
			b.log("service", f.ServiceName+" started again to leave an old job limit")
		}
		out = append(out, r)
	}
	return out, nil
}
