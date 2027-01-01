package runners

import (
	"context"
	"fmt"
	"sort"
	"sync"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/github"
)

// SessionWaitReason is the words shown on a runner while GitHub holds its old
// session. It is a wait, never an error (runners R5.95).
const SessionWaitReason = "Waiting for GitHub to release the old session"

// SessionWaitText is SessionWaitReason with the end of the wait window.
func SessionWaitText(until time.Time) string {
	if until.IsZero() {
		return SessionWaitReason
	}
	return SessionWaitReason + ", until " + until.UTC().Format("15:04:05Z")
}

// Facts is what GitHub and the machine's agent say about one runner right now.
// A fact that could not be read is not Known; it never counts as "fine".
type Facts struct {
	GitHubKnown  bool
	GitHub       *github.Runner // nil: GitHub does not list the runner
	ServiceKnown bool
	Service      *backend.Found // nil: the agent does not see the service
}

// Truth is the state a runner shows and the reason for it (web-console UX-19).
// A runner is idle only when GitHub reports it online and not busy and its
// service runs; anything else shows what is real.
func Truth(r Record, f Facts) (State, string) {
	switch r.State {
	case Creating, Paused, Draining, Updating, Removing:
		if r.Reason != "" {
			return r.State, r.Reason
		}
		return r.State, map[State]string{Creating: "it is being set up", Paused: "it takes no new job until you resume it", Draining: "it ends its job, then it takes no new job",
			Updating: "its files are being replaced", Removing: "it is being removed"}[r.State]
	case Failed:
		if r.Reason == "" {
			return Failed, "the runner did not start"
		}
		return Failed, r.Reason
	}
	if f.Service != nil && f.Service.RegistrationLost && f.GitHubKnown && f.GitHub == nil {
		// The listener says GitHub deleted the registration and GitHub does not
		// list the runner: it is not idle, however its service looks (R5.152).
		return NotRegistered, RegistrationLostReason
	}
	if f.Service != nil && f.Service.Problem != "" && (f.GitHub == nil || f.GitHub.Status != "online") {
		// The supervisor ended a listener that could not reach GitHub; the
		// reason is the runner's problem on the Runners page (CRSP802).
		return Offline, f.Service.Problem
	}
	if f.ServiceKnown {
		switch {
		case f.Service == nil:
			return Stopped, "its service is not on the machine"
		case !f.Service.Running:
			return Stopped, "its service is stopped"
		}
	}
	switch {
	case f.Service != nil && f.Service.SessionRefused && !f.Service.SessionWaitUntil.IsZero():
		// A wait, never an error: GitHub still holds the old session after a
		// restart and drops it on its own (runners R5.95).
		return Offline, SessionWaitText(f.Service.SessionWaitUntil)
	case f.Service != nil && f.Service.SessionRefused:
		return Offline, "GitHub still holds the old session of this runner after the wait window; look for a second listener or another machine that uses this runner name"
	case !f.GitHubKnown:
		return Unknown, "GitHub could not be read, so the state is not known"
	case f.GitHub == nil:
		return NotRegistered, "GitHub does not list a runner with this name"
	case f.GitHub.Status != "online":
		return Offline, withRestartNote("GitHub reports it offline", f)
	case f.GitHub.Busy:
		return Busy, withRestartNote("", f)
	}
	if r.Reason == ReregisteredReason {
		return Idle, ReregisteredReason
	}
	return Idle, withRestartNote("", f)
}

// withRestartNote adds the pool supervisor's note to a reason: it started the
// runner's listener again in the last day because the listener kept a CPU core
// busy with no job (OPS111). The note is the runner's reason on the Runners page.
func withRestartNote(reason string, f Facts) string {
	if f.Service == nil || f.Service.RestartNote == "" {
		return reason
	}
	if reason == "" {
		return f.Service.RestartNote
	}
	return reason + "; " + f.Service.RestartNote
}

// View is a runner record with its true state and its machine's name.
type View struct {
	Record
	// State is what to show; Record.State is what was stored.
	State       State
	Reason      string
	MachineName string
	// Serving is the repository of the job a pool runner runs now, and
	// Registrations is how many hidden registrations it holds (runners R5.88).
	// Both are empty on a runner that is not a pool runner.
	Serving       string
	Registrations int
	// CanReregister is true when the Runners page offers Register again: the
	// registration is lost and could not be made again, or GitHub does not list
	// the runner (runners R5.153).
	CanReregister bool
	// CanStart is true when the Runners page offers Start: the service of a
	// persistent runner is stopped (runners R5.157).
	CanStart bool
	// Removal is the removal plan of a runner that is being removed, or whose
	// removal failed or was stopped (CRSP810); nil otherwise.
	Removal *RemovalPlan
	// CanCleanUp is true when the runner needs clean-up (the last clean-up left
	// something) and CleanupPending while a Clean up now waits for the agent
	// (CRSP717).
	CanCleanUp, CleanupPending bool
	// need is what this registration needs (a hidden registration of a pool
	// runner only); poolView folds it into the pool runner's state.
	need RegNeed
}

// ListView lists runners with the state each one really has (UX-19). It
// answers from stored records and from the facts the last background refresh
// kept of GitHub's runner lists and the agents' service lists (FactsTTL); it
// never calls GitHub or an agent itself (CRSP389). A stale cache starts a
// refresh and the answer does not wait for it.
func (s *Service) ListView(ctx context.Context, f Filter) ([]View, error) {
	recs, err := s.Store.ListRunners(ctx, f)
	if err != nil {
		return nil, err
	}
	s.kickFacts()
	return s.withRemoval(s.withPool(ctx, recs, true, false)), nil
}

// GetView is ListView for one runner.
func (s *Service) GetView(ctx context.Context, id string) (View, error) {
	r, err := s.find(ctx, id)
	if err != nil {
		return View{}, err
	}
	return s.withRemoval(s.withPool(ctx, []Record{r}, false, true))[0], nil
}

// withRemoval puts the removal plan on each runner that has one that is not
// done. A runner under removal says "step k of n" with the n fixed at start
// (CRSP810), and offers no Start: nothing starts what is being removed.
func (s *Service) withRemoval(vs []View) []View {
	for i := range vs {
		p, err := s.RemovalPlanOf(context.Background(), vs[i].ID)
		if err != nil || p.State == RemovalDone {
			continue
		}
		vs[i].Removal = &p
		vs[i].CanStart = false
		if p.State == RemovalRunning || p.State == RemovalStopping {
			// One state in every view (CRSP911): a runner whose removal runs is removing, whatever GitHub says of
			// its listener (busy with no job, idle, offline). The list and the runner's page read the same word.
			if vs[i].State != Draining && vs[i].State != Removing {
				vs[i].State = Removing
			}
			what := "removing"
			if IsPoolRunner(vs[i].Record) {
				what = "removing its registrations"
			}
			vs[i].Reason = fmt.Sprintf("%s, step %d of %d", what, max(p.Current, 1), p.Total)
		}
	}
	return vs
}

// withPool shows the hidden registrations of a pool runner as that runner: a
// list does not show them by themselves, a lookup by id does. With live, every
// live read of the lookup runs concurrently under one shared deadline
// (liveLookupTimeout); a read that misses it falls back to the cached facts.
func (s *Service) withPool(ctx context.Context, recs []Record, hideKids, live bool) []View {
	var plain, parents []Record
	for _, r := range recs {
		switch {
		case IsPoolRunner(r):
			parents = append(parents, r)
		case IsRegistration(r) && hideKids:
		default:
			plain = append(plain, r)
		}
	}
	kids := map[string][]Record{}
	if len(parents) > 0 {
		all, err := s.Store.ListRunners(ctx, Filter{})
		if err != nil {
			all = recs
		}
		for _, r := range all {
			if r.PoolRunnerID != "" {
				kids[r.PoolRunnerID] = append(kids[r.PoolRunnerID], r)
			}
		}
	}
	// Every record the answer needs a name or a live fact for.
	needed := append([]Record(nil), plain...)
	needed = append(needed, parents...)
	for _, p := range parents {
		needed = append(needed, kids[p.ID]...)
	}
	var lf *liveFacts
	var names map[string]string
	var repoNames map[int64]string
	if live {
		dctx, cancel := context.WithTimeout(ctx, liveLookupTimeout)
		defer cancel()
		lf = s.prefetchLive(dctx, needed, len(parents) > 0)
		names, repoNames = lf.names, lf.repoNames
	} else {
		names = s.machineNames(ctx, needed)
		if len(parents) > 0 {
			repoNames = s.poolRepoNames(ctx)
		}
	}
	out := s.buildViews(ctx, plain, lf, names)
	for _, p := range parents {
		pv := poolView(p, s.buildViews(ctx, kids[p.ID], lf, names), repoNames, names[p.MachineID])
		pv.CleanupPending = pv.CleanupPending || s.CleanNowPending(p.MachineID, p.Name)
		out = append(out, pv)
	}
	sort.SliceStable(out, func(i, j int) bool { return out[i].Name < out[j].Name })
	return out
}

func (s *Service) poolRepoNames(ctx context.Context) map[int64]string {
	names := map[int64]string{}
	if s.PoolRepos != nil {
		if rs, err := s.PoolRepos(ctx); err == nil {
			for _, pr := range rs {
				names[pr.ID] = pr.FullName
			}
		}
	}
	return names
}

// machineNames maps each distinct machine id of recs to the name to show; the
// id itself when the name is unknown. With a MachineNamer it is one read for
// all machines, otherwise one lookup per distinct machine.
func (s *Service) machineNames(ctx context.Context, recs []Record) map[string]string {
	names := map[string]string{}
	var ids []string
	for _, r := range recs {
		if _, ok := names[r.MachineID]; !ok {
			names[r.MachineID] = r.MachineID
			ids = append(ids, r.MachineID)
		}
	}
	if s.Machines == nil || len(ids) == 0 {
		return names
	}
	if n, ok := s.Machines.(MachineNamer); ok {
		if found, err := n.MachineNames(ctx, ids); err == nil {
			for id, name := range found {
				if name != "" {
					names[id] = name
				}
			}
			return names
		}
	}
	for _, id := range ids {
		if m, err := s.Machines.GetMachine(ctx, id); err == nil && m.Name != "" {
			names[id] = m.Name
		}
	}
	return names
}

// liveLookupTimeout is the ONE deadline of a runner lookup (GetView): GitHub,
// the agents, the pool's repositories and the machine names are read side by
// side under it, well inside the console's request limit. A read that misses it
// falls back to the cached facts, and the view says the fact is not known when
// the cache has none, so the runner page always answers (CRSP795, CRSP796).
var liveLookupTimeout = 5 * time.Second

// liveParallel bounds the live reads of one lookup that run at once.
const liveParallel = 8

type ghList struct {
	ok   bool
	list []github.Runner
}

// liveFacts is what the live reads of one lookup got in time. A scope or machine
// missing from the maps did not answer before the deadline.
type liveFacts struct {
	gh        map[string]ghList
	svc       map[string]map[string]backend.Found
	names     map[string]string
	repoNames map[int64]string
}

// prefetchLive reads, concurrently and under ctx's deadline, the GitHub list of
// each distinct scope, the services of each distinct machine, the machine names
// and (withRepos) the pool's repositories. It returns when all are done or ctx
// ends, whichever is first; a read still running then is left behind and its
// late answer dropped.
func (s *Service) prefetchLive(ctx context.Context, recs []Record, withRepos bool) *liveFacts {
	var mu sync.Mutex
	lf := &liveFacts{gh: map[string]ghList{}, svc: map[string]map[string]backend.Found{},
		names: map[string]string{}, repoNames: map[int64]string{}}
	for _, r := range recs {
		lf.names[r.MachineID] = r.MachineID // until the real name arrives
	}
	var jobs []func()
	seenGH, seenSvc := map[string]bool{}, map[string]bool{}
	for _, r := range recs {
		if !wantsFacts(r) || IsPoolRunner(r) { // a pool runner shows its registrations' facts
			continue
		}
		if key := ghKey(r.Scope); !seenGH[key] {
			seenGH[key] = true
			sc := r.Scope
			jobs = append(jobs, func() {
				l := s.githubList(ctx, sc)
				mu.Lock()
				defer mu.Unlock()
				if ctx.Err() == nil {
					lf.gh[key] = l
				}
			})
		}
		if r.Kind == "persistent" && s.Services != nil && !seenSvc[r.MachineID] {
			seenSvc[r.MachineID] = true
			id := r.MachineID
			jobs = append(jobs, func() {
				found, err := s.Services(ctx, id)
				mu.Lock()
				defer mu.Unlock()
				if err == nil && ctx.Err() == nil {
					lf.svc[id] = serviceMap(found)
				}
			})
		}
	}
	jobs = append(jobs, func() {
		n := s.machineNames(ctx, recs)
		mu.Lock()
		defer mu.Unlock()
		if ctx.Err() == nil {
			lf.names = n
		}
	})
	if withRepos {
		jobs = append(jobs, func() {
			n := s.poolRepoNames(ctx)
			mu.Lock()
			defer mu.Unlock()
			if ctx.Err() == nil {
				lf.repoNames = n
			}
		})
	}
	sem := make(chan struct{}, liveParallel)
	done := make(chan struct{}, len(jobs))
	for _, job := range jobs {
		go func() {
			select {
			case sem <- struct{}{}:
				defer func() { <-sem }()
			case <-ctx.Done():
				done <- struct{}{}
				return
			}
			job()
			done <- struct{}{}
		}()
	}
	for range jobs {
		select {
		case <-done:
		case <-ctx.Done():
			// Deadline: take what arrived; the rest falls back to the cache.
			mu.Lock()
			defer mu.Unlock()
			return snapshotLive(lf)
		}
	}
	mu.Lock()
	defer mu.Unlock()
	return snapshotLive(lf)
}

// snapshotLive copies the maps so a read that finishes late cannot change them.
func snapshotLive(lf *liveFacts) *liveFacts {
	c := &liveFacts{gh: map[string]ghList{}, svc: map[string]map[string]backend.Found{},
		names: map[string]string{}, repoNames: map[int64]string{}}
	for k, v := range lf.gh {
		c.gh[k] = v
	}
	for k, v := range lf.svc {
		c.svc[k] = v
	}
	for k, v := range lf.names {
		c.names[k] = v
	}
	for k, v := range lf.repoNames {
		c.repoNames[k] = v
	}
	return c
}

// buildViews builds the views of records. With lf (the lookup of one runner) the
// facts are the live ones that arrived in time, and the cached ones for what did
// not; without it they come from the refresh cache alone.
func (s *Service) buildViews(ctx context.Context, recs []Record, lf *liveFacts, names map[string]string) []View {
	out := make([]View, 0, len(recs))
	for _, r := range recs {
		var f Facts
		pending := false // the first refresh after a start has not finished
		if wantsFacts(r) {
			l, ok := ghList{}, false
			if lf != nil {
				l, ok = lf.gh[ghKey(r.Scope)]
			}
			if !ok {
				// No live answer (a list, or the read missed the deadline): the
				// last refresh's facts, or "not known" when there are none.
				l, ok = s.facts.ghFor(r.Scope)
				pending = lf == nil && !ok
			}
			f.GitHubKnown = ok && l.ok
			f.GitHub = findRunner(l.list, r)
			if r.Kind == "persistent" && s.Services != nil {
				m, ok := map[string]backend.Found(nil), false
				if lf != nil {
					m, ok = lf.svc[r.MachineID]
				}
				if !ok {
					m, ok = s.facts.svcFor(r.MachineID)
				}
				if ok && m != nil {
					f.ServiceKnown = true
					f.Service = findService(m, r)
				}
			}
		}
		state, why := Truth(r, f)
		if pending && state == Unknown {
			state, why = r.State, "" // not read yet: the stored state shows, with no reason
		}
		if r.UncleanReason != "" && state != Failed {
			// An unclean runner takes no new job until its clean-up works (R5.91).
			why = "needs clean-up, takes no new job: " + r.UncleanReason
		}
		v := View{Record: r, State: state, Reason: why, MachineName: names[r.MachineID],
			CanReregister: CanReregister(r, state, why), CanStart: CanStart(r, state),
			CanCleanUp: r.UncleanReason != "" && r.KeepsState(), CleanupPending: s.CleanNowPending(r.MachineID, r.Name)}
		if IsRegistration(r) {
			// The one answer to "what does it need": Register again and the
			// pool runner's state follow it (CRSP639).
			known := wantsFacts(r) && f.GitHubKnown
			v.need = registrationNeed(state, known, known && f.GitHub != nil)
		}
		out = append(out, v)
	}
	sort.SliceStable(out, func(i, j int) bool { return out[i].Name < out[j].Name })
	return out
}

// views is the views of records. live reads GitHub and the agent now, side by
// side under the shared deadline; otherwise the facts come from the refresh cache.
func (s *Service) views(ctx context.Context, recs []Record, live bool) []View {
	if !live {
		return s.buildViews(ctx, recs, nil, s.machineNames(ctx, recs))
	}
	dctx, cancel := context.WithTimeout(ctx, liveLookupTimeout)
	defer cancel()
	lf := s.prefetchLive(dctx, recs, false)
	return s.buildViews(ctx, recs, lf, lf.names)
}

// findRunner is GitHub's entry for a runner record, by name or by id.
func findRunner(list []github.Runner, r Record) *github.Runner {
	for i := range list {
		if list[i].Name == r.Name || (r.GitHubRunnerID != 0 && list[i].ID == r.GitHubRunnerID) {
			g := list[i]
			return &g
		}
	}
	return nil
}

// findService is the agent's service for a runner record, by service name or,
// for a container runner, by runner name.
func findService(m map[string]backend.Found, r Record) *backend.Found {
	if x, ok := m[r.ServiceName]; ok && r.ServiceName != "" {
		return &x
	}
	if x, ok := m[nameKey(r.Name)]; ok && isContainerRef(r.ServiceName) {
		return &x
	}
	return nil
}

func (s *Service) githubList(ctx context.Context, sc Scope) ghList {
	if s.Resolver == nil || s.GitHub == nil {
		return ghList{}
	}
	t, err := s.Resolver.Resolve(ctx, sc)
	if err != nil {
		return ghList{}
	}
	list, err := s.GitHub.ListRunners(ctx, t.InstallationID, t.Scope)
	if err != nil {
		return ghList{}
	}
	return ghList{ok: true, list: list}
}

// nameKey is the key of a runner's name in the service map; it never collides
// with a service name or a container ref.
func nameKey(name string) string { return "name\x00" + name }
