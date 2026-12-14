package windows

import (
	"context"
	"errors"
	"fmt"
	"strings"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend/sys"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runners"
)

// The runner listener reads the contents of every folder above its own, up to
// the drive, and stops with "Permission to read the directory contents is
// required for ... and each directory up the hierarchy" when one is denied.
// The data folder of crsp belongs to SYSTEM and Administrators only, and the
// runners folder inherits that, so a runner service started as its own account
// "started" and stopped again in the same second (runners R5.156).

// listRightDirs are the folders above a runner folder that the runner accounts
// must be able to list: the runners root and the folder that holds it. The
// folders above those (C:\ProgramData, C:\) are readable by every user.
func listRightDirs(root string) []string {
	root = strings.TrimRight(root, `\`)
	dirs := []string{root}
	if i := strings.LastIndex(root, `\`); i > 2 {
		dirs = append(dirs, root[:i])
	}
	return dirs
}

// ListRightPlan is one icacls call per folder: the runner group may list the
// folder and go through it, on that folder only. It is not inherited, so no
// runner reaches another runner's files or the controller's data from it.
func ListRightPlan(root string) []sys.Command {
	var cmds []sys.Command
	for _, d := range listRightDirs(root) {
		cmds = append(cmds, sys.Command{Name: "icacls", Args: []string{d, "/grant", runners.RunnersGroup + ":(RX)", "/C"}})
	}
	return cmds
}

// ensureListRight gives the runner group the right to list the runners folder
// and the folder above it. It is idempotent, and it needs the group to exist.
func (b *Backend) ensureListRight(ctx context.Context) error {
	for _, c := range ListRightPlan(b.cfg.Root) {
		res, err := b.d.Cmd.Run(ctx, c)
		if err == nil && res.ExitCode != 0 {
			err = fmt.Errorf("%s exited %d: %s", c.Name, res.ExitCode, firstLineOf(b.d, res.Stderr+res.Stdout))
		}
		if err != nil {
			return fmt.Errorf("let the runner accounts list %s: %w", c.Args[0], err)
		}
	}
	return nil
}

// The group right above is not enough on its own on a machine where the
// service token of a runner account does not carry the group yet, so each
// runner account also gets the same two folders on its own SID: list folder
// and traverse (RX), on those folders only, no inheritance, no read of any
// file (runners R5.183). The SID is used, never the name.

// accountListRight is the icacls right: read and execute (RX), this folder
// only. It lists the folder and goes through it, and it carries SYNCHRONIZE:
// without it (the old (RD,X)) the runner worker fails with "Permission to read
// the directory contents is required" (CRSP803).
const accountListRight = "(RX)"

func accountGrantCmd(dir, sid string) sys.Command {
	return sys.Command{Name: "icacls", Args: []string{dir, "/grant", "*" + sid + ":" + accountListRight}}
}

func accountRevokeCmd(dir, sid string) sys.Command {
	return sys.Command{Name: "icacls", Args: []string{dir, "/remove:g", "*" + sid}}
}

func accountFindCmd(dir, sid string) sys.Command {
	return sys.Command{Name: "icacls", Args: []string{dir, "/findsid", "*" + sid}}
}

// runIcacls runs one icacls call and checks its exit code.
func (b *Backend) runIcacls(ctx context.Context, c sys.Command) error {
	res, err := b.d.Cmd.Run(ctx, c)
	if err == nil && res.ExitCode != 0 {
		err = fmt.Errorf("%s exited %d: %s", c.Name, res.ExitCode, firstLineOf(b.d, res.Stderr+res.Stdout))
	}
	return err
}

// grantAccountList gives the account (by SID) the list right on the runners
// folder and the folder above it. Idempotent; the first failure stops.
func (b *Backend) grantAccountList(ctx context.Context, account, sid string) error {
	if !strings.HasPrefix(sid, "S-1-") {
		return fmt.Errorf("let %s list the folders above its runner: no SID", account)
	}
	for _, d := range listRightDirs(b.cfg.Root) {
		if err := b.runIcacls(ctx, accountGrantCmd(d, sid)); err != nil {
			return fmt.Errorf("let %s list %s: %w", account, d, err)
		}
	}
	return nil
}

// revokeAccountList takes the grant back from both folders. Both are tried;
// the errors are joined.
func (b *Backend) revokeAccountList(ctx context.Context, account, sid string) error {
	var errs []error
	for _, d := range listRightDirs(b.cfg.Root) {
		if err := b.runIcacls(ctx, accountRevokeCmd(d, sid)); err != nil {
			errs = append(errs, fmt.Errorf("take the list right of %s from %s: %w", account, d, err))
		}
	}
	return errors.Join(errs...)
}

// hasAccountList is true when the SID has an entry on the folder.
func (b *Backend) hasAccountList(ctx context.Context, dir, sid string) (bool, error) {
	res, err := b.d.Cmd.Run(ctx, accountFindCmd(dir, sid))
	if err != nil {
		return false, err
	}
	return res.ExitCode == 0 && !strings.Contains(res.Stdout+res.Stderr, "No files with a matching SID"), nil
}

// repairAccountList gives a runner account the list right on every pass. The
// installer resets the data folder to Administrators and SYSTEM on every
// install and update, which wipes the grant, and a grant of the old (RD,X)
// form stays on a folder and lacks SYNCHRONIZE, so a folder that has an entry
// is granted again: icacls adds the rights to the entry, it is idempotent
// (CRSP803). It logs one line per runner that lacked the entry and reports
// whether one did.
func (b *Backend) repairAccountList(ctx context.Context, account string) (bool, error) {
	sid, err := b.accountSID(ctx, account, map[string]string{"CRSP_ACCOUNT": account})
	if err != nil {
		return false, err
	}
	missing := false
	for _, d := range listRightDirs(b.cfg.Root) {
		ok, err := b.hasAccountList(ctx, d, sid)
		if err != nil {
			return false, fmt.Errorf("read the access of %s: %w", d, err)
		}
		if !ok {
			missing = true
		}
	}
	if err := b.grantAccountList(ctx, account, sid); err != nil {
		return false, err
	}
	if missing {
		b.log("acl", "gave "+account+" the right to list the folders above its runner folder")
	}
	return missing, nil
}

// runnerAccountUnderRoot is true for a service that runs as a crsp runner
// account and whose folder is inside the runners folder. Nothing else gets a
// right on the data folder (OPS120).
func (b *Backend) runnerAccountUnderRoot(f backend.Found) bool {
	if !strings.HasPrefix(accountName(f.Account), runners.AccountPrefix) {
		return false
	}
	root := strings.ToLower(strings.TrimRight(b.cfg.Root, `\`)) + `\`
	return strings.HasPrefix(strings.ToLower(f.Folder), root)
}

// repairListRights gives the runner group and each runner account of found the
// list right on the runners folder and the folder above it, on those two
// folders only. A runner whose folder metadata is unreadable is covered too:
// it ran into "Permission to read the directory contents is required" because
// the pass skipped everything that was not "managed" (OPS120). It returns how
// many runner accounts it handled; failures are logged and never stop the pass.
func (b *Backend) repairListRights(ctx context.Context, found []backend.Found) int {
	n := 0
	for _, f := range found {
		if !b.runnerAccountUnderRoot(f) {
			continue
		}
		if n == 0 {
			if err := b.ensureListRight(ctx); err != nil {
				b.log("acl", b.redact(err.Error()))
			}
		}
		n++
		acct := accountName(f.Account)
		if _, err := b.repairAccountList(ctx, acct); err != nil {
			b.log("acl", "could not repair the list right of .\\"+acct+": "+b.redact(err.Error()))
		}
	}
	return n
}

// RepairListRights is the migration step for installs that exist: after every
// install or update of the data folder the installer sets its access list
// again and the grants are gone. The agent calls it before it takes a job, so
// the first job after an update finds the folders listable. It starts no
// service. It returns the number of runner accounts it handled.
func (b *Backend) RepairListRights(ctx context.Context) (int, error) {
	found, err := b.Find(ctx)
	if err != nil {
		return 0, err
	}
	return b.repairListRights(ctx, found), nil
}
