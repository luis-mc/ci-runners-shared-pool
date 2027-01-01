package settings

import (
	"context"
	"encoding/json"
	"errors"
	"sort"
	"strings"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/audit"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/store"
)

// ActionWindowsVMSet is the audit action of turning Windows VM jobs on or off
// for one repository.
const ActionWindowsVMSet = "repository.windows_vm.set"

// keyWindowsVMRepos is the settings row of the repositories that run their
// Windows jobs in a fresh Hyper-V VM (runners R5.16, CRSP894). No row means
// none: the feature is off for every repository until the owner turns it on
// for one, by name, with an audit row.
const keyWindowsVMRepos = "windows_vm_repos"

// WindowsVMRepos returns the repositories (owner/name, lower case, sorted)
// that run Windows jobs in a VM. None stored is an empty list.
func (s *Service) WindowsVMRepos(ctx context.Context) ([]string, error) {
	raw, ok, err := s.raw(ctx, keyWindowsVMRepos)
	if err != nil || !ok {
		return []string{}, err
	}
	var v []string
	if json.Unmarshal([]byte(raw), &v) != nil {
		return []string{}, nil
	}
	return v, nil
}

// WindowsVMEnabled says whether one repository runs Windows jobs in a VM.
// A read error answers false: a failure never turns the feature on.
func (s *Service) WindowsVMEnabled(ctx context.Context, repo string) bool {
	repo = strings.ToLower(strings.TrimSpace(repo))
	if repo == "" {
		return false
	}
	list, err := s.WindowsVMRepos(ctx)
	if err != nil {
		return false
	}
	for _, r := range list {
		if r == repo {
			return true
		}
	}
	return false
}

// SetWindowsVM turns Windows VM jobs on or off for one repository and writes
// one audit row in the same transaction. The repository is named in full
// (owner/name): there is no "all repositories" switch.
func (s *Service) SetWindowsVM(ctx context.Context, actor audit.Actor, repo string, on bool) ([]string, error) {
	repo = strings.ToLower(strings.TrimSpace(repo))
	if owner, name, ok := strings.Cut(repo, "/"); !ok || owner == "" || name == "" || strings.Contains(name, "/") || strings.ContainsAny(repo, " *?") {
		return nil, errors.New("name one repository as owner/name; Windows VM jobs cannot be turned on for every repository at once")
	}
	cur, err := s.WindowsVMRepos(ctx)
	if err != nil {
		return nil, err
	}
	set := map[string]bool{}
	for _, r := range cur {
		set[r] = true
	}
	if on {
		set[repo] = true
	} else {
		delete(set, repo)
	}
	out := make([]string, 0, len(set))
	for r := range set {
		out = append(out, r)
	}
	sort.Strings(out)
	b, err := json.Marshal(out)
	if err != nil {
		return nil, err
	}
	err = s.db.WithTx(ctx, func(tx *store.Tx) error {
		if err := tx.SetSetting(keyWindowsVMRepos, string(b), actor.Login); err != nil {
			return err
		}
		return audit.RecordTx(tx, actor, ActionWindowsVMSet, audit.Target{Type: "repository", ID: repo}, map[string]any{"on": on})
	})
	if err != nil {
		return nil, err
	}
	return out, nil
}
