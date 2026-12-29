package runners

import (
	"context"
	"fmt"
	"net/url"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/github"
)

// The registrations list (CRSP837, LOOK509): every GitHub registration of the
// runners of the connected repositories and organisations, beside the pool
// slots. A registration is joined to the pool slot that owns it. One that crsp
// made and whose slot is gone is offline and has the one fix, remove it. One
// that crsp did not make (made by hand on GitHub) is shown and never touched.

// RegState is the state a registration shows.
type RegState string

// The states of a registration.
const (
	RegOnline  RegState = "online"
	RegBusy    RegState = "busy"
	RegOffline RegState = "offline"
	RegPaused  RegState = "paused"
)

// FixRemoveRegistration is the one fix a registration offers.
const FixRemoveRegistration = "remove_registration"

// Words of the Why column (LOOK509; docs/design-system content.md, Runner words).
const (
	WhySlotPaused = "Its pool slot is paused. It takes no new job until you resume it."
	WhyByHand     = "Made by hand on GitHub. It is offline, and crsp cannot start or clean it."
)

// WhySlotGone is why a registration whose pool slot was removed is offline.
func WhySlotGone(machine string) string {
	if machine == "" {
		return "Its pool slot was removed, so nothing runs this registration."
	}
	return "Its pool slot on " + machine + " was removed, so nothing runs this registration."
}

// Registration is one GitHub registration with the slot it belongs to.
type Registration struct {
	ID          string
	Name        string
	Repository  string // full name; empty for a whole-organisation registration
	MachineID   string
	MachineName string
	OS          string
	State       RegState
	Labels      []string
	LastJob     string
	SlotID      string // the pool slot (or persistent runner) record, when it still exists
	MadeByCrsp  bool
	Why         string
	Fix         string // "" or FixRemoveRegistration
}

// NeedsYou is true when the registration needs the person: it has a fix, or it
// was made by hand and is offline.
func (g Registration) NeedsYou() bool {
	return g.Fix != "" || (!g.MadeByCrsp && g.State == RegOffline)
}

func osOf(s string, labels []string) string {
	for _, c := range append([]string{s}, labels...) {
		switch strings.ToLower(c) {
		case "windows":
			return "windows"
		case "macos", "darwin":
			return "macos"
		case "linux":
			return "linux"
		}
	}
	return "linux"
}

func regStateOf(g *github.Runner) RegState {
	switch {
	case g == nil:
		return RegOffline
	case g.Busy:
		return RegBusy
	case strings.EqualFold(g.Status, "online"):
		return RegOnline
	}
	return RegOffline
}

func nonNilLabels(l []string) []string {
	if l == nil {
		return []string{}
	}
	return append([]string{}, l...)
}

// ListRegistrations lists the registrations from the stored records and the
// facts of the last refresh; it never waits for GitHub (CRSP389).
func (s *Service) ListRegistrations(ctx context.Context) ([]Registration, error) {
	recs, err := s.Store.ListRunners(ctx, Filter{})
	if err != nil {
		return nil, err
	}
	s.kickFacts()
	byID := map[string]Record{}
	for _, r := range recs {
		byID[r.ID] = r
	}
	names := s.machineNames(ctx, recs)
	repoNames := s.poolRepoNames(ctx)
	repoOf := func(sc Scope) string {
		if sc.Kind == "repository" {
			return repoNames[sc.RepositoryID]
		}
		return ""
	}

	var out []Registration
	scopes := map[string]Scope{}
	for _, r := range recs {
		if r.Scope.Kind == "repository" || r.Scope.Kind == "organization" {
			scopes[ghKey(r.Scope)] = r.Scope
		}
	}
	if s.PoolRepos != nil {
		if rs, err := s.PoolRepos(ctx); err == nil {
			for _, pr := range rs {
				scopes[ghKey(pr.Scope)] = pr.Scope
			}
		}
	}
	// Names and ids GitHub lists that a record owns, per scope key.
	owned := map[string]bool{}
	for _, r := range recs {
		if r.Kind == "ephemeral" || IsPoolRunner(r) || r.Scope.Kind == ScopePool {
			continue
		}
		slot := r
		slotGone := false
		if IsRegistration(r) {
			p, ok := byID[r.PoolRunnerID]
			slot, slotGone = p, !ok
		}
		l, _ := s.facts.ghFor(r.Scope)
		g := findRunner(l.list, r)
		if g != nil {
			owned[ghKey(r.Scope)+"|"+strconv.FormatInt(g.ID, 10)] = true
		}
		owned[ghKey(r.Scope)+"|"+r.Name] = true
		reg := Registration{
			ID: r.ID, Name: r.Name, Repository: repoOf(r.Scope), MachineID: r.MachineID, MachineName: names[r.MachineID],
			OS: osOf(r.OS, r.Labels), Labels: nonNilLabels(r.Labels), MadeByCrsp: true, LastJob: r.CurrentJob,
		}
		if g != nil {
			reg.Labels = nonNilLabels(g.Labels)
		}
		switch {
		case slotGone:
			reg.State, reg.Why, reg.Fix = RegOffline, WhySlotGone(reg.MachineName), FixRemoveRegistration
		default:
			reg.SlotID = slot.ID
			switch {
			case slot.State == Paused || r.State == Paused:
				reg.State, reg.Why = RegPaused, WhySlotPaused
			case g != nil:
				reg.State = regStateOf(g)
			case r.State == Busy:
				reg.State = RegBusy
			case r.State == Idle:
				reg.State = RegOnline
			default:
				reg.State = RegOffline
			}
		}
		out = append(out, reg)
	}

	// Registrations GitHub lists that no record owns.
	for k, sc := range scopes {
		l, ok := s.facts.ghFor(sc)
		if !ok || !l.ok {
			continue
		}
		for i := range l.list {
			g := l.list[i]
			if owned[k+"|"+strconv.FormatInt(g.ID, 10)] || owned[k+"|"+g.Name] {
				continue
			}
			reg := Registration{
				ID: strayID(sc, g.ID), Name: g.Name, Repository: repoOf(sc), OS: osOf(g.OS, g.Labels),
				Labels: nonNilLabels(g.Labels), State: regStateOf(&g),
			}
			if strings.HasPrefix(g.Name, AccountPrefix) {
				reg.MadeByCrsp = true
				reg.MachineID, reg.MachineName = machineOfName(g.Name, names)
				if g.Busy {
					reg.State = RegBusy
				} else {
					reg.State, reg.Why, reg.Fix = RegOffline, WhySlotGone(reg.MachineName), FixRemoveRegistration
				}
			} else if reg.State == RegOffline {
				reg.Why = WhyByHand
			}
			out = append(out, reg)
		}
	}
	sort.SliceStable(out, func(i, j int) bool {
		if out[i].Name != out[j].Name {
			return out[i].Name < out[j].Name
		}
		return out[i].ID < out[j].ID
	})
	return out, nil
}

// machineOfName guesses the machine a registration ran on from its name, which
// carries the machine's name; "" when no machine name is in it.
func machineOfName(name string, names map[string]string) (id, machine string) {
	low := strings.ToLower(name)
	for mid, n := range names {
		if n == "" || n == mid {
			continue
		}
		if strings.Contains(low, strings.ToLower(n)) && len(n) > len(machine) {
			id, machine = mid, n
		}
	}
	return id, machine
}

// needsMemoTTL is how long NeedingYouByRepository keeps its answer, so a list of
// many repositories reads the registrations once.
const needsMemoTTL = 3 * time.Second

type needsMemo struct {
	mu  sync.Mutex
	at  time.Time
	val map[string]int
}

// NeedingYouByRepository counts, per repository full name, the registrations
// that need the person (Repositories > Needs you, CRSP837).
func (s *Service) NeedingYouByRepository(ctx context.Context) map[string]int {
	s.needs.mu.Lock()
	defer s.needs.mu.Unlock()
	if s.needs.val != nil && s.now().Sub(s.needs.at) < needsMemoTTL {
		return s.needs.val
	}
	out := map[string]int{}
	regs, err := s.ListRegistrations(ctx)
	if err != nil {
		return out
	}
	for _, g := range regs {
		if g.Repository != "" && g.NeedsYou() {
			out[g.Repository]++
		}
	}
	s.needs.val, s.needs.at = out, s.now()
	return out
}

// strayID names a registration no record owns: where it lives and its GitHub id.
func strayID(sc Scope, ghID int64) string {
	return fmt.Sprintf("gh:%s:%d:%s:%s:%d", sc.Kind, sc.RepositoryID, url.PathEscape(sc.Organization), url.PathEscape(sc.Group), ghID)
}

func parseStrayID(id string) (Scope, int64, bool) {
	p := strings.Split(id, ":")
	if len(p) != 6 || p[0] != "gh" {
		return Scope{}, 0, false
	}
	repo, err1 := strconv.ParseInt(p[2], 10, 64)
	org, err2 := url.PathUnescape(p[3])
	grp, err3 := url.PathUnescape(p[4])
	gid, err4 := strconv.ParseInt(p[5], 10, 64)
	if err1 != nil || err2 != nil || err3 != nil || err4 != nil || gid == 0 {
		return Scope{}, 0, false
	}
	return Scope{Kind: p[1], RepositoryID: repo, Organization: org, Group: grp}, gid, true
}

// RemoveRegistrationByID removes one registration of the list. A record's own
// registration goes through DeleteOfflineRegistration; one no record owns goes
// through RemoveStrayRegistration after GitHub is read again. A registration
// that is gone already is ErrNotFound. Without confirm it names what goes.
func (s *Service) RemoveRegistrationByID(ctx context.Context, id string, confirm bool, actor string) error {
	sc, gid, ok := parseStrayID(id)
	if !ok {
		_, err := s.DeleteOfflineRegistration(ctx, id, confirm, actor)
		return err
	}
	t, err := s.Resolver.Resolve(ctx, sc)
	if err != nil {
		return err
	}
	list, err := s.GitHub.ListRunners(ctx, t.InstallationID, t.Scope)
	if err != nil {
		return err // fail closed
	}
	for _, g := range list {
		if g.ID != gid {
			continue
		}
		if !strings.EqualFold(g.Status, "offline") {
			return refuse("runner %s is not offline; it is left alone", g.Name)
		}
		return s.RemoveStrayRegistration(ctx, StrayRegistration{InstallationID: t.InstallationID, Scope: t.Scope, GitHubID: gid, Name: g.Name}, AccountPrefix, confirm, actor)
	}
	return ErrNotFound
}
