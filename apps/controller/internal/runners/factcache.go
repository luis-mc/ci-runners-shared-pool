package runners

import (
	"context"
	"fmt"
	"sync"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/github"
)

// FactsTTL is how old the GitHub runner lists and the agent service scans may
// be before a request starts a refresh in the background. The list itself never
// waits for the refresh: it shows the facts of the last one (CRSP389).
const FactsTTL = 15 * time.Second

// factsLoopEvery is how often the background loop refreshes the facts.
const factsLoopEvery = 20 * time.Second

// factsParallel bounds the GitHub and agent calls a refresh makes at once.
const factsParallel = 4

// factsTimeout bounds one refresh.
const factsTimeout = 2 * time.Minute

type ghEntry struct {
	list ghList
}

type svcEntry struct {
	byKey map[string]backend.Found
}

// factCache holds what GitHub's runner lists and the machines' agents said at
// the last refresh. The zero value is empty and ready.
type factCache struct {
	mu         sync.Mutex
	gh         map[string]ghEntry
	svc        map[string]svcEntry
	at         time.Time // when the last refresh finished; zero before the first
	refreshing bool
}

func ghKey(sc Scope) string {
	return fmt.Sprintf("%s|%d|%s|%s", sc.Kind, sc.RepositoryID, sc.Organization, sc.Group)
}

func (c *factCache) ghFor(sc Scope) (ghList, bool) {
	c.mu.Lock()
	defer c.mu.Unlock()
	e, ok := c.gh[ghKey(sc)]
	return e.list, ok
}

func (c *factCache) svcFor(machineID string) (map[string]backend.Found, bool) {
	c.mu.Lock()
	defer c.mu.Unlock()
	e, ok := c.svc[machineID]
	return e.byKey, ok && e.byKey != nil
}

// serviceMap indexes what an agent found by service name and by runner name.
func serviceMap(found []backend.Found) map[string]backend.Found {
	m := map[string]backend.Found{}
	for _, x := range found {
		m[x.ServiceName] = x
	}
	// A container runner is also found by name: the folder may carry a -r<repo id>
	// suffix the record's ref does not (OPS70).
	for _, x := range found {
		if _, dup := m[nameKey(x.Name)]; !dup && x.Name != "" {
			m[nameKey(x.Name)] = x
		}
	}
	return m
}

// wantsFacts is true for a record whose state is read from GitHub and the agent.
// A failed registration of a pool runner is read too: whether GitHub lists it
// decides what it needs, set up again or registered again (CRSP639).
func wantsFacts(r Record) bool {
	return r.State == Idle || r.State == Busy || r.State == Offline || (r.State == Failed && IsRegistration(r))
}

// factsStale says whether the cache is older than FactsTTL or was never filled,
// and no refresh runs now.
func (s *Service) factsStale() bool {
	s.facts.mu.Lock()
	defer s.facts.mu.Unlock()
	if s.facts.refreshing {
		return false
	}
	return s.facts.at.IsZero() || s.now().Sub(s.facts.at) >= FactsTTL
}

// kickFacts starts a refresh in the background when the facts are stale. It
// returns at once.
func (s *Service) kickFacts() {
	if !s.factsStale() {
		return
	}
	s.background(func() {
		ctx, cancel := context.WithTimeout(context.Background(), factsTimeout)
		defer cancel()
		s.RefreshFacts(ctx)
	})
}

// FactsLoop refreshes the facts every few seconds until ctx ends, so the list
// answers from fresh facts without a request starting the work.
func (s *Service) FactsLoop(ctx context.Context) {
	t := time.NewTicker(factsLoopEvery)
	defer t.Stop()
	for {
		rctx, cancel := context.WithTimeout(ctx, factsTimeout)
		s.RefreshFacts(rctx)
		cancel()
		select {
		case <-ctx.Done():
			return
		case <-t.C:
		}
	}
}

// RefreshFacts reads GitHub's runner list of every scope that has a runner and
// the service list of every machine that has a persistent runner, with at most
// factsParallel calls at once, and keeps the result for ListView. Only one
// refresh runs at a time.
func (s *Service) RefreshFacts(ctx context.Context) {
	s.facts.mu.Lock()
	if s.facts.refreshing {
		s.facts.mu.Unlock()
		return
	}
	s.facts.refreshing = true
	s.facts.mu.Unlock()
	defer func() {
		s.facts.mu.Lock()
		s.facts.refreshing = false
		s.facts.mu.Unlock()
	}()

	recs, err := s.Store.ListRunners(ctx, Filter{})
	if err != nil {
		return
	}
	scopes := map[string]Scope{}
	machines := map[string]bool{}
	for _, r := range recs {
		if !wantsFacts(r) {
			continue
		}
		scopes[ghKey(r.Scope)] = r.Scope
		if r.Kind == "persistent" && s.Services != nil {
			machines[r.MachineID] = true
		}
	}
	// The scopes of the pool's repositories too: a registration no record owns
	// is found there (CRSP837).
	if s.PoolRepos != nil {
		if rs, err := s.PoolRepos(ctx); err == nil {
			for _, pr := range rs {
				scopes[ghKey(pr.Scope)] = pr.Scope
			}
		}
	}
	gh := make(map[string]ghEntry, len(scopes))
	svc := make(map[string]svcEntry, len(machines))
	var mu sync.Mutex
	var wg sync.WaitGroup
	sem := make(chan struct{}, factsParallel)
	run := func(f func()) {
		wg.Add(1)
		sem <- struct{}{}
		go func() {
			defer wg.Done()
			defer func() { <-sem }()
			f()
		}()
	}
	bg := github.Background(ctx)
	for k, sc := range scopes {
		run(func() {
			l := s.githubList(bg, sc)
			mu.Lock()
			gh[k] = ghEntry{list: l}
			mu.Unlock()
		})
	}
	for id := range machines {
		run(func() {
			found, err := s.Services(ctx, id)
			e := svcEntry{}
			if err == nil {
				e.byKey = serviceMap(found)
				s.tellWanted(ctx, id, found, recs)
			}
			mu.Lock()
			svc[id] = e
			mu.Unlock()
		})
	}
	wg.Wait()
	s.facts.mu.Lock()
	s.facts.gh, s.facts.svc, s.facts.at = gh, svc, s.now()
	s.facts.mu.Unlock()
}

// wantedNames are the names of the services of a machine that belong to a record
// crsp lists: a runner of that name, or one of its registration folders
// (`<name>-r<id>`, `<name>-g-<org>`). A service that no record owns (an orphan of
// an older install) is left out, so the pool's supervisor never starts it.
func wantedNames(machineID string, found []backend.Found, recs []Record) []string {
	own := map[string]bool{}
	for _, r := range recs {
		if r.MachineID == machineID {
			own[r.Name] = true
		}
	}
	var out []string
	for _, f := range found {
		if own[f.Name] {
			out = append(out, f.Name)
		} else if g := folderParent.FindStringSubmatch(f.Name); g != nil && own[g[1]] {
			out = append(out, f.Name)
		}
	}
	return out
}

// tellWanted sends the wanted names to the machine's pool. It does nothing when
// the machine has no record, so a look that read no records never stops a pool.
func (s *Service) tellWanted(ctx context.Context, machineID string, found []backend.Found, recs []Record) {
	if s.SyncWanted == nil {
		return
	}
	names := wantedNames(machineID, found, recs)
	if len(names) == 0 {
		return
	}
	_ = s.SyncWanted(ctx, machineID, names) // best effort: the next look tries again
}
