package runners

import (
	"context"
	"sort"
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
		return Offline, "GitHub reports it offline"
	case f.GitHub.Busy:
		return Busy, ""
	}
	if r.Reason == ReregisteredReason {
		return Idle, ReregisteredReason
	}
	return Idle, ""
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
	return s.withPool(ctx, recs, true, false), nil
}

// GetView is ListView for one runner.
func (s *Service) GetView(ctx context.Context, id string) (View, error) {
	r, err := s.find(ctx, id)
	if err != nil {
		return View{}, err
	}
	return s.withPool(ctx, []Record{r}, false, true)[0], nil
}

// withPool shows the hidden registrations of a pool runner as that runner: a
// list does not show them by themselves, a lookup by id does.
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
	out := s.views(ctx, plain, live)
	if len(parents) == 0 {
		return out
	}
	all, err := s.Store.ListRunners(ctx, Filter{})
	if err != nil {
		all = recs
	}
	kids := map[string][]Record{}
	for _, r := range all {
		if r.PoolRunnerID != "" {
			kids[r.PoolRunnerID] = append(kids[r.PoolRunnerID], r)
		}
	}
	names := map[int64]string{}
	if s.PoolRepos != nil {
		if rs, err := s.PoolRepos(ctx); err == nil {
			for _, pr := range rs {
				names[pr.ID] = pr.FullName
			}
		}
	}
	machineNames := s.machineNames(ctx, parents)
	for _, p := range parents {
		machine := machineNames[p.MachineID]
		pv := poolView(p, s.views(ctx, kids[p.ID], live), names, machine)
		pv.CleanupPending = pv.CleanupPending || s.CleanNowPending(p.MachineID, p.Name)
		out = append(out, pv)
	}
	sort.SliceStable(out, func(i, j int) bool { return out[i].Name < out[j].Name })
	return out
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

// liveLookupTimeout bounds each live read (GitHub, the agent) of a runner
// lookup: a machine whose agent or pool container does not answer must not keep
// the runner page on "Loading the runner". The view then shows what is stored
// and says the live facts are not known (CRSP795).
var liveLookupTimeout = 8 * time.Second

type ghList struct {
	ok   bool
	list []github.Runner
}

// views builds the views of records. live reads GitHub and the agent now (the
// lookup of one runner); otherwise the facts come from the refresh cache.
func (s *Service) views(ctx context.Context, recs []Record, live bool) []View {
	gh := map[string]ghList{}
	svc := map[string]map[string]backend.Found{}
	names := s.machineNames(ctx, recs)
	out := make([]View, 0, len(recs))
	for _, r := range recs {
		var f Facts
		pending := false // the first refresh after a start has not finished
		if wantsFacts(r) {
			if !live {
				l, ok := s.facts.ghFor(r.Scope)
				pending = !ok
				f.GitHubKnown = ok && l.ok
				f.GitHub = findRunner(l.list, r)
				if r.Kind == "persistent" && s.Services != nil {
					if m, ok := s.facts.svcFor(r.MachineID); ok {
						f.ServiceKnown = true
						f.Service = findService(m, r)
					}
				}
			} else {
				key := ghKey(r.Scope)
				l, seen := gh[key]
				if !seen {
					lctx, cancel := context.WithTimeout(ctx, liveLookupTimeout)
					l = s.githubList(lctx, r.Scope)
					cancel()
					gh[key] = l
				}
				f.GitHubKnown = l.ok
				f.GitHub = findRunner(l.list, r)
				if r.Kind == "persistent" && s.Services != nil {
					m, seen := svc[r.MachineID]
					if !seen {
						sctx, cancel := context.WithTimeout(ctx, liveLookupTimeout)
						if found, err := s.Services(sctx, r.MachineID); err == nil {
							m = serviceMap(found)
						}
						cancel()
						svc[r.MachineID] = m
					}
					if m != nil {
						f.ServiceKnown = true
						f.Service = findService(m, r)
					}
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
