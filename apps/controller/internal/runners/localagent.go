package runners

import (
	"context"
	"errors"
	"strings"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend"
)

// LocalAgent runs the Agent calls on this machine through the backend
// registry. The agent process uses it to carry out what the controller sends
// over the agent link (decision 0004); the M1 agent on the controller's own
// machine uses the same path. The machine id of a call is the link's business,
// so LocalAgent ignores it.
type LocalAgent struct {
	Registry backend.Registry
	// VM is the Windows job VM backend. Nil on every machine that has not set
	// it up, and then a start that asks for a VM fails with a plain reason; a
	// start that does not ask for one never looks at it (CRSP894).
	VM backend.Backend
}

var _ Agent = (*LocalAgent)(nil)

// NewLocalAgent builds a LocalAgent over a registry.
func NewLocalAgent(reg backend.Registry) *LocalAgent { return &LocalAgent{Registry: reg} }

func (l *LocalAgent) persistent() (backend.Backend, error) {
	b, ok := l.Registry.Get(backend.Persistent)
	if !ok {
		return nil, errors.New("this machine has no persistent runner backend")
	}
	return b, nil
}

// vm returns the Windows job VM backend, when this machine has one.
func (l *LocalAgent) vm() (backend.Backend, error) {
	if l.VM == nil {
		return nil, errors.New("this machine has no Windows VM job backend (Windows VM jobs are not set up here)")
	}
	return l.VM, nil
}

// container returns the container backend, when this binary has one.
func (l *LocalAgent) container() (backend.Backend, error) {
	b, ok := l.Registry.Get(backend.Docker)
	if !ok {
		return nil, errors.New("this machine has no container runner backend")
	}
	return b, nil
}

// isContainerRef tells a container handle (`<pool>:<runner>`) from the name of
// an OS service, which never holds a colon.
func isContainerRef(ref string) bool { return strings.Contains(ref, ":") }

// forRef picks the backend that owns a handle.
func (l *LocalAgent) forRef(ref string) (backend.Backend, error) {
	if strings.HasPrefix(ref, backend.VMRefPrefix) {
		return l.vm()
	}
	if isContainerRef(ref) {
		return l.container()
	}
	return l.persistent()
}

// AddRunner starts a runner. A JIT config means an ephemeral runner in a
// container (runners R5.25, R5.27); a registration token means a persistent
// one. The caller has checked that the machine's allow list names the backend.
func (l *LocalAgent) AddRunner(ctx context.Context, _ string, spec backend.RunnerSpec, cfg backend.StartConfig) (backend.Handle, error) {
	if spec.WindowsVM {
		// One job in a fresh VM (runners R5.16). Never a fallback to the kept
		// runner or a container: that would remove the isolation.
		b, err := l.vm()
		if err != nil {
			return backend.Handle{}, err
		}
		return b.Start(ctx, spec, cfg)
	}
	if cfg.JITConfig != "" {
		b, err := l.container()
		if err != nil {
			return backend.Handle{}, err
		}
		if spec.Image.ID == "" {
			img, err := b.PrepareImage(ctx, backend.ImageSpec{OS: spec.OS, Arch: spec.Arch, Layers: spec.Pool.Layers, Extras: spec.ExtraPackages})
			if err != nil {
				return backend.Handle{}, err
			}
			spec.Image = img
		}
		return b.Start(ctx, spec, cfg)
	}
	if spec.Container {
		// A persistent Linux runner on a Windows machine: one long-lived container (runners R5.93).
		b, err := l.container()
		if err != nil {
			return backend.Handle{}, err
		}
		return b.Start(ctx, spec, cfg)
	}
	b, err := l.persistent()
	if err != nil {
		return backend.Handle{}, err
	}
	return b.Start(ctx, spec, cfg)
}

// StopService stops the runner's service.
func (l *LocalAgent) StopService(ctx context.Context, _ string, service string) error {
	b, err := l.forRef(service)
	if err != nil {
		return err
	}
	return b.Stop(ctx, backend.Handle{Ref: service})
}

// StartService starts the service of a persistent runner on this machine and
// does nothing when its listener already runs (runners R5.157).
func (l *LocalAgent) StartService(ctx context.Context, _ string, service string) error {
	_, err := l.ControlListener(ctx, "start", service, false, true)
	return err
}

// RemoveRunner deregisters with the remove token and checks the result; unless
// KeepFiles is set it then cleans up. A failed deregistration stops here and
// leaves the runner as it was (runners R5.19).
func (l *LocalAgent) RemoveRunner(ctx context.Context, _ string, req RemoveRequest) error {
	b, err := l.forRef(req.ServiceName)
	if err != nil {
		return err
	}
	h := backend.Handle{RunnerID: req.RunnerID, Ref: req.ServiceName}
	d, ok := b.(backend.Deregisterer)
	if !ok {
		return errors.New("this backend cannot deregister a runner")
	}
	if err := d.Deregister(ctx, h, req.RemoveToken); err != nil {
		return err
	}
	if req.KeepFiles {
		return nil
	}
	return b.CleanUp(ctx, h)
}

// CleanUp removes the service entry, the account and the folder.
func (l *LocalAgent) CleanUp(ctx context.Context, _ string, service string) error {
	b, err := l.forRef(service)
	if err != nil {
		return err
	}
	return b.CleanUp(ctx, backend.Handle{Ref: service})
}

// Found lists the runners in the OS service list (runners R5.5).
func (l *LocalAgent) Found(ctx context.Context) ([]backend.Found, error) {
	b, err := l.persistent()
	if err != nil {
		return nil, err
	}
	f, ok := b.(backend.Finder)
	if !ok {
		return nil, nil
	}
	return f.Find(ctx)
}

// HealServices re-asserts the logon right of every runner service account and
// starts a stopped service, on backends that can (Windows; runners R5.89). A
// backend without the step answers nothing.
func (l *LocalAgent) HealServices(ctx context.Context) ([]backend.ServiceHealth, error) {
	b, err := l.persistent()
	if err != nil {
		return nil, nil //nolint:nilerr // no persistent backend: no services to heal
	}
	h, ok := b.(backend.ServiceHealer)
	if !ok {
		return nil, nil
	}
	return h.HealServices(ctx)
}

// RestartServices restarts the named runner services on backends that can
// (Windows, CRSP832). A backend without the step answers nothing.
func (l *LocalAgent) RestartServices(ctx context.Context, services []string) ([]backend.ServiceRestart, error) {
	b, err := l.persistent()
	if err != nil {
		return nil, nil //nolint:nilerr // no persistent backend: no services to restart
	}
	r, ok := b.(backend.ServiceRestarter)
	if !ok {
		return nil, nil
	}
	return r.RestartServices(ctx, services)
}

// RepairListRights gives the runner accounts their list right on the folders
// above their runner, on backends that have the step (Windows; runners R5.183).
func (l *LocalAgent) RepairListRights(ctx context.Context) (int, error) {
	b, err := l.persistent()
	if err != nil {
		return 0, nil //nolint:nilerr // no persistent backend: nothing to repair
	}
	r, ok := b.(interface {
		RepairListRights(ctx context.Context) (int, error)
	})
	if !ok {
		return 0, nil
	}
	return r.RepairListRights(ctx)
}

// containerFinder is the container backend's list of its persistent runners.
type containerFinder interface {
	FindPersistent(ctx context.Context) ([]backend.Found, error)
}

// Services lists what the machine runs for the runner view: the OS services
// and the persistent runners of the pool container, whose ServiceName is the
// handle ref a record stores (runners R5.93, OPS70). A machine without a
// persistent OS backend still answers with its container runners; a container
// that cannot be read is an error, so the view claims no service fact.
func (l *LocalAgent) Services(ctx context.Context) ([]backend.Found, error) {
	out, err := l.Found(ctx)
	b, cerr := l.container()
	if cerr != nil {
		return out, err
	}
	cf, ok := b.(containerFinder)
	if !ok {
		return out, err
	}
	got, ferr := cf.FindPersistent(ctx)
	if ferr != nil {
		return nil, ferr
	}
	return append(out, got...), nil
}

// ControlListener starts, stops or reads the listener of a persistent runner
// on this machine (runners R5.134). action is start, stop or status. A backend
// that cannot do it (a container runner, a VM) says so.
func (l *LocalAgent) ControlListener(ctx context.Context, action, service string, jobAssigned, maintenance bool) (backend.ListenerState, error) {
	if isContainerRef(service) {
		return l.controlPool(ctx, action)
	}
	b, err := l.persistent()
	if err != nil {
		return "", err
	}
	lc, ok := b.(backend.ListenerControl)
	if !ok {
		return "", errors.New("this backend cannot control a runner listener")
	}
	switch action {
	case "start":
		err = lc.StartListener(ctx, service, maintenance)
	case "stop":
		err = lc.StopListener(ctx, service, jobAssigned)
	case "status":
	default:
		return "", errors.New("unknown listener action " + action)
	}
	if err != nil {
		return "", err
	}
	return lc.ListenerState(ctx, service)
}

// poolController is what the container backend gives to start the persistent
// pool container and to read whether it runs (CRSP786).
type poolController interface {
	StartPersistentPool(ctx context.Context) error
	PersistentPoolRunning(ctx context.Context) (bool, error)
}

// controlPool starts or reads the persistent pool container, the "listener" of
// every container runner. A stop is refused: a job may run in it.
func (l *LocalAgent) controlPool(ctx context.Context, action string) (backend.ListenerState, error) {
	b, err := l.container()
	if err != nil {
		return "", err
	}
	pc, ok := b.(poolController)
	if !ok {
		return "", errors.New("this backend cannot start the runner pool container")
	}
	switch action {
	case "start":
		if err := pc.StartPersistentPool(ctx); err != nil {
			return "", err
		}
	case "status":
	case "stop":
		return "", errors.New("the runner pool container is stopped by its owner on the machine, not from here")
	default:
		return "", errors.New("unknown listener action " + action)
	}
	up, err := pc.PersistentPoolRunning(ctx)
	if err != nil {
		return "", err
	}
	if up {
		return backend.ListenerOnline, nil
	}
	return backend.ListenerOffline, nil
}

// SyncWanted tells the persistent pool's supervisor which runners crsp lists, so
// it starts no other (CRSP802). A machine without a container backend has none.
func (l *LocalAgent) SyncWanted(ctx context.Context, names []string) error {
	b, err := l.container()
	if err != nil {
		return nil //nolint:nilerr // no container backend: no pool to tell
	}
	w, ok := b.(interface {
		SyncWanted(ctx context.Context, names []string) error
	})
	if !ok {
		return nil
	}
	return w.SyncWanted(ctx, names)
}

// PersistentFolders lists the runner folders the machine's persistent pool holds
// (CRSP635). A machine without a container backend, or a backend that cannot
// say, reports an error, and the controller names runners by its records alone.
func (l *LocalAgent) PersistentFolders(ctx context.Context, _ string) ([]string, error) {
	b, err := l.container()
	if err != nil {
		return nil, err
	}
	f, ok := b.(interface {
		PersistentFolders(ctx context.Context) ([]string, error)
	})
	if !ok {
		return nil, errors.New("this backend cannot list runner folders")
	}
	return f.PersistentFolders(ctx)
}

// ConfirmCacheTrust implements CacheConfirmer on the controller's own machine.
func (l *LocalAgent) ConfirmCacheTrust(ctx context.Context, _, runnerName string, own bool) error {
	b, ok := l.Registry.Get(backend.Docker)
	if c, can := b.(interface {
		ConfirmCacheTrust(context.Context, string, bool)
	}); ok && can {
		c.ConfirmCacheTrust(ctx, runnerName, own)
	}
	return nil
}
