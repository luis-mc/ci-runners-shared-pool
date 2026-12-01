package main

import (
	"context"
	"errors"
	"os/exec"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/audit"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/update"
)

// errMachineRemove is the answer for any machine ID, the controller's own PC included: a
// machine leaves the pool in Setup > Machines, which never uninstalls crsp (CRSP496).
var errMachineRemove = errors.New("A machine is taken out of the pool in Setup > Machines. crsp is never uninstalled from there.") //nolint:staticcheck,revive // shown to the person as it is

// removeService is POST /api/v1/remove (lifecycle LC-22 to LC-24). It writes the audit row of
// the request and starts `crsp uninstall` for this machine, which does the work of OPS69
// (internal/uninstall) and writes its own rows, to the audit file and the system log, that
// outlive the data. The command is detached: the remove stops this very service.
//
// Only a request with no machine ID (Settings > Updates, Remove crsp) starts it. A request
// that names a machine is refused, even the controller's own: a machine delete in the
// console once removed the controller with its data (CRSP496).
type removeService struct {
	log     *audit.Log
	exe     func() (string, error)
	start   func(exe string, args []string) error
	onError func(error)
}

var _ api.RemoveService = (*removeService)(nil)

func newRemoveService(log *audit.Log, onError func(error)) *removeService {
	return &removeService{log: log, exe: update.ExecutablePath, start: startDetached, onError: onError}
}

// Remove starts the remove of this machine. deleteData true is Delete my data too.
func (r *removeService) Remove(ctx context.Context, actor audit.Actor, machineID string, deleteData bool) error {
	if machineID != "" {
		return errMachineRemove
	}
	exe, err := r.exe()
	if err != nil {
		return err
	}
	choice, flag := "keep", "--keep-data"
	if deleteData {
		choice, flag = "delete", "--delete-data"
	}
	if r.log != nil {
		details := map[string]any{"summary": "remove started, " + choice + " data", "result": "started", "delete_data": deleteData}
		if err := r.log.Record(ctx, actor, update.AuditAction("remove", "started"), audit.Target{Type: update.AuditTarget, ID: version}, details); err != nil && r.onError != nil {
			r.onError(err)
		}
	}
	who := actor.Login
	if who == "" {
		who = "console"
	}
	if err := r.start(exe, []string{"uninstall", flag, "--yes", "--actor", who}); err != nil {
		if r.log != nil {
			details := map[string]any{"summary": "remove could not start", "result": "failed", "delete_data": deleteData}
			_ = r.log.Record(ctx, actor, update.AuditAction("remove", "failed"), audit.Target{Type: update.AuditTarget, ID: version}, details)
		}
		return err
	}
	return nil
}

func detach(cmd *exec.Cmd) error {
	if err := cmd.Start(); err != nil {
		return err
	}
	go func() { _ = cmd.Wait() }()
	return nil
}
