package main

import (
	"context"
	"strings"
	"sync"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/machines"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/needs"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/repos"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runners"
)

// runnerLister is the part of the runner store the needs match reads.
type runnerLister interface {
	ListRunners(ctx context.Context, f runners.Filter) ([]runners.Record, error)
}

// needsPool gives the repository needs match the machines and runners
// (github-integration R5.119).
type needsPool struct {
	machines *machines.Service
	runners  runnerLister
	cache    *poolCache
}

// poolCache keeps one read of the machines and runners for a short while, so
// a page of repositories reads them once, not once per repository.
type poolCache struct {
	mu    sync.Mutex
	at    time.Time
	views []machines.View
	recs  []runners.Record
}

const poolCacheFor = 3 * time.Second

func (p needsPool) read(ctx context.Context) ([]machines.View, []runners.Record, error) {
	if p.cache != nil {
		p.cache.mu.Lock()
		defer p.cache.mu.Unlock()
		if !p.cache.at.IsZero() && time.Since(p.cache.at) < poolCacheFor {
			return p.cache.views, p.cache.recs, nil
		}
	}
	views, err := p.machines.List(ctx)
	if err != nil {
		return nil, nil, err
	}
	recs, err := p.runners.ListRunners(ctx, runners.Filter{})
	if err != nil {
		return nil, nil, err
	}
	if p.cache != nil {
		p.cache.at, p.cache.views, p.cache.recs = time.Now(), views, recs
	}
	return views, recs, nil
}

func containerBackend(name string) bool {
	switch backend.Name(name) {
	case backend.Docker, backend.Podman, backend.Nerdctl:
		return true
	}
	return false
}

// poolMachine is one machine as the match sees it: the OS its containers run
// and whether it can make ephemeral runners come from its allowed, usable
// backends.
func poolMachine(v machines.View) (needs.Machine, bool) {
	m := v.Machine
	if !m.RemovedAt.IsZero() || m.State == "removed" {
		return needs.Machine{}, false
	}
	out := needs.Machine{ID: m.ID, Name: m.Name, OS: m.OS, Arch: m.Arch,
		Online: m.Online && m.Accepting && m.State == machines.StateActive}
	for _, b := range v.Backends {
		if !b.Present || !b.Usable || !b.Allowed {
			continue
		}
		if b.Name != string(backend.Persistent) {
			out.Ephemeral = true
		}
		if containerBackend(b.Name) {
			switch {
			case m.OS == "linux":
				out.ContainerOS = "linux"
			case v.Engine.RunsLinuxContainers():
				out.ContainerOS = "linux"
			}
		}
	}
	if free := v.Settings.JobSlots - v.SlotsUsed; free > 0 {
		out.FreeSlots = free
	}
	return out, true
}

func forRepo(rec runners.Record, r repos.Repository) bool {
	switch rec.Scope.Kind {
	case "repository":
		return rec.Scope.RepositoryID == r.ID
	case "organization":
		return strings.EqualFold(rec.Scope.Organization, r.Owner)
	case "pool":
		return r.PoolOn
	}
	return false
}

func (p needsPool) NeedsPool(ctx context.Context, r repos.Repository) (needs.Pool, error) {
	views, recs, err := p.read(ctx)
	if err != nil {
		return needs.Pool{}, err
	}
	var out needs.Pool
	byID := map[string]needs.Machine{}
	for _, v := range views {
		if m, ok := poolMachine(v); ok {
			out.Machines = append(out.Machines, m)
			byID[m.ID] = m
		}
	}
	for _, rec := range recs {
		if rec.PoolRunnerID != "" {
			continue // a hidden registration of a pool runner, not a runner of its own
		}
		m := byID[rec.MachineID]
		out.Runners = append(out.Runners, needs.Runner{Name: rec.Name, MachineID: rec.MachineID,
			OS: strings.ToLower(rec.OS), Arch: strings.ToLower(rec.Arch), Kind: rec.Kind, State: string(rec.State),
			Labels: rec.Labels, ForRepo: forRepo(rec, r), Unclean: rec.UncleanReason != "",
			Container: containerBackend(rec.Backend) || (m.ContainerOS != "" && m.ContainerOS == strings.ToLower(rec.OS))})
	}
	return out, nil
}

// repoNeedsSource gives the doctor the same matched needs the console shows.
type repoNeedsSource struct{ svc *repos.Service }

func (n repoNeedsSource) RepositoryNeeds(ctx context.Context, repoID int64) (bool, []needs.Result, error) {
	rep, err := n.svc.Needs(ctx, repoID)
	if err != nil {
		return false, nil, err
	}
	return rep.Status != needs.NotScanned, rep.Results, nil
}
