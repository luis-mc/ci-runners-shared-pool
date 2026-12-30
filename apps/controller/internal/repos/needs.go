package repos

import (
	"context"
	"errors"
	"sync"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/github"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/needs"
)

// NeedsPool gives the machines and runners the needs of a repository are
// matched against (github-integration R5.119). ForRepo of each runner is set
// for the repository r. The wiring implements it over the machines and
// runners services.
type NeedsPool interface {
	NeedsPool(ctx context.Context, r Repository) (needs.Pool, error)
}

// NeedsReport is the needs of one repository matched now.
type NeedsReport struct {
	Repository Repository
	Status     string
	ScannedAt  time.Time
	Error      string
	Results    []needs.Result
	// ActionsURL is the repository's GitHub Actions page (CRSP502).
	ActionsURL string
}

// needsStore is kept beside the Store interface so a Store without it (an
// older test fake) still works: the scan then keeps its records in memory.
type needsStore interface {
	ReplaceNeeds(ctx context.Context, repoID int64, rec needs.Record) error
	GetNeeds(ctx context.Context, repoID int64) (needs.Record, bool, error)
}

type memNeeds struct {
	mu sync.Mutex
	m  map[int64]needs.Record
}

func (m *memNeeds) ReplaceNeeds(_ context.Context, id int64, rec needs.Record) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	if m.m == nil {
		m.m = map[int64]needs.Record{}
	}
	m.m[id] = rec
	return nil
}

func (m *memNeeds) GetNeeds(_ context.Context, id int64) (needs.Record, bool, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	rec, ok := m.m[id]
	return rec, ok, nil
}

func (s *Service) needsStore() needsStore {
	if ns, ok := s.cfg.Store.(needsStore); ok {
		return ns
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.needsMem == nil {
		s.needsMem = &memNeeds{}
	}
	return s.needsMem
}

// SetNeedsPool sets what the needs are matched against; nil matches against
// an empty pool.
func (s *Service) SetNeedsPool(p NeedsPool) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.cfg.NeedsPool = p
}

// errNoContents is the plain message for a scan the App's permissions refuse.
const errNoContents = "crsp could not read the workflow files. The GitHub App needs read access to the repository's contents: " +
	"open the App's settings on GitHub, give Repository permissions > Contents the Read access, and accept the new permission on the installation."

// scanError turns a read error into the words the console shows.
func scanError(err error) string {
	switch {
	case errors.Is(err, github.ErrForbidden):
		return errNoContents
	case errors.Is(err, github.ErrRateLimited):
		return "GitHub's rate limit stopped the scan. crsp scans again when the limit resets."
	}
	return "crsp could not read the workflow files: " + err.Error()
}

// ScanNeeds reads the workflow files and the variables of a repository and
// stores what its jobs need (R5.118). It reads files only: nothing runs and
// nothing is installed. An unchanged file costs no download (ETag). A read
// error is stored with the record, keeping the needs of the last good scan.
func (s *Service) ScanNeeds(ctx context.Context, repoID int64) error {
	r, err := s.cfg.Store.GetRepository(ctx, repoID)
	if err != nil {
		return err
	}
	files, err := s.workflowFiles(ctx, r)
	if err != nil {
		return s.storeScanError(ctx, repoID, err)
	}
	list, err := s.cfg.GitHub.ListVariables(github.Background(ctx), r.InstallationID, r.Owner, r.Name)
	if err != nil {
		return s.storeScanError(ctx, repoID, err)
	}
	vars := make(map[string]string, len(list))
	for _, v := range list {
		vars[v.Name] = v.Value
	}
	if err := s.storeNeeds(ctx, r, files, vars); err != nil {
		return err
	}
	return s.autoLayers(ctx, repoID) // CRSP522: Automatic mode adds what the jobs need
}

func (s *Service) storeNeeds(ctx context.Context, r Repository, files map[string][]byte, vars map[string]string) error {
	rec := needs.ScanWith(files, vars, needs.ScanInput{PackageJSON: s.packageJSON(ctx, r), Layers: layerDefs(), Scripts: s.scriptFiles(ctx, r, files)})
	rec.ScannedAt = s.cfg.Now()
	return s.needsStore().ReplaceNeeds(ctx, r.ID, rec)
}

// scriptFiles reads the scripts the workflow steps call (CRSP860), two rounds
// deep, at most needs.MaxScripts files of at most needs.MaxScriptSize bytes. A
// script that cannot be read is skipped: the scan then finds tools in the
// workflow files and the other scripts only.
func (s *Service) scriptFiles(ctx context.Context, r Repository, files map[string][]byte) map[string][]byte {
	fr, ok := s.cfg.GitHub.(FileReader)
	if !ok {
		return nil
	}
	have := map[string][]byte{}
	tried := map[string]bool{}
	for round := 0; round < 2 && len(tried) < needs.MaxScripts; round++ {
		var next []string
		for _, p := range needs.ScriptPaths(files, have, needs.MaxScripts) {
			if !tried[p] {
				next = append(next, p)
			}
		}
		if len(next) == 0 {
			break
		}
		for _, p := range next {
			if len(tried) >= needs.MaxScripts {
				break
			}
			tried[p] = true
			b, err := fr.GetFileAt(github.Background(ctx), r.InstallationID, r.Owner, r.Name, p, "")
			if err != nil || len(b) > needs.MaxScriptSize {
				continue
			}
			have[p] = b
		}
	}
	return have
}

// ToolPackages are the distribution packages the stored scan found the
// repository's Linux jobs call (CRSP860), from the last scan; it never calls
// GitHub. The pool image gets one cached layer with them beside the owner's
// extra packages, never the base image.
func (s *Service) ToolPackages(ctx context.Context, repoID int64) []string {
	rec, ok, err := s.needsStore().GetNeeds(ctx, repoID)
	if err != nil || !ok {
		return nil
	}
	return append([]string(nil), rec.ToolPackages...)
}

// ToolFindings are the tools the last scan found, for the console's plain line.
func (s *Service) ToolFindings(ctx context.Context, repoID int64) []needs.ToolHit {
	rec, ok, err := s.needsStore().GetNeeds(ctx, repoID)
	if err != nil || !ok {
		return nil
	}
	return append([]needs.ToolHit(nil), rec.Tools...)
}

func (s *Service) storeScanError(ctx context.Context, repoID int64, err error) error {
	ns := s.needsStore()
	rec, _, gerr := ns.GetNeeds(ctx, repoID)
	if gerr != nil {
		return errors.Join(err, gerr)
	}
	rec.Error = scanError(err)
	rec.ScannedAt = s.cfg.Now()
	if serr := ns.ReplaceNeeds(ctx, repoID, rec); serr != nil {
		return errors.Join(err, serr)
	}
	return err
}

// ScanNeedsOfPool scans every repository whose pool is on that was never
// scanned (the App's repository list changed). On a rate limit it stops.
func (s *Service) ScanNeedsOfPool(ctx context.Context) error {
	on := true
	rs, err := s.cfg.Store.ListRepositories(ctx, ListFilter{Pool: &on})
	if err != nil {
		return err
	}
	var errs []error
	for _, r := range rs {
		if _, ok, err := s.needsStore().GetNeeds(ctx, r.ID); err != nil || ok {
			continue
		}
		if err := s.ScanNeeds(ctx, r.ID); err != nil {
			if errors.Is(err, github.ErrRateLimited) {
				return err
			}
			errs = append(errs, err)
		}
	}
	return errors.Join(errs...)
}

// Needs matches the stored needs of a repository against the pool now
// (R5.119). It never calls GitHub: the variables are those the last scan
// read, and the expected values are what the product writes.
func (s *Service) Needs(ctx context.Context, repoID int64) (NeedsReport, error) {
	rep, _, err := s.needsMatched(ctx, repoID)
	return rep, err
}

// NeedsAsOn is Needs for the turn-on Review and any "what the pool will do"
// preview (CRSP630): the repository is judged as if its pool were on, so the
// pool's runners count and the variables crsp will set are taken as set. The
// rows say what will be true after Apply. A repository whose pool is already
// on gets the same answer as Needs.
func (s *Service) NeedsAsOn(ctx context.Context, repoID int64, asOn bool) (NeedsReport, error) {
	rep, _, err := s.needsMatchedAs(ctx, repoID, asOn, false)
	return rep, err
}

// needsMatched is Needs with the Linux machines a layer of the repository is
// added to (CRSP522).
func (s *Service) needsMatched(ctx context.Context, repoID int64) (NeedsReport, []string, error) {
	return s.needsMatchedAs(ctx, repoID, false, false)
}

// needsMatchedAs is needsMatched; with asOn a pool-off repository is judged as
// if on (CRSP630); with cached the layer states are the last ones read from the
// machines, so a list row never waits for an agent (CRSP657).
func (s *Service) needsMatchedAs(ctx context.Context, repoID int64, asOn, cached bool) (NeedsReport, []string, error) {
	r, err := s.cfg.Store.GetRepository(ctx, repoID)
	if err != nil {
		return NeedsReport{}, nil, err
	}
	rec, ok, err := s.needsStore().GetNeeds(ctx, repoID)
	if err != nil {
		return NeedsReport{}, nil, err
	}
	rep := NeedsReport{Repository: r, ScannedAt: rec.ScannedAt, Error: rec.Error, Results: []needs.Result{},
		ActionsURL: s.cfg.Addresses.RepoPage(r.FullName + "/actions")}
	if !ok {
		rep.Status = needs.NotScanned
		return rep, nil, nil
	}
	repo, err := s.needsRepo(ctx, r, rec.Vars)
	if err != nil {
		return NeedsReport{}, nil, err
	}
	pool, err := s.needsPool(ctx, r)
	if err != nil {
		return NeedsReport{}, nil, err
	}
	s.fillLayers(ctx, rec, &pool, cached)
	switch {
	case r.PoolOn:
		rep.Results = needs.Match(rec, pool, repo)
	default:
		// The pool is off here: judge the repository as if it were on.
		on := r
		on.PoolOn = true
		onPool, err := s.needsPool(ctx, on)
		if err != nil {
			return NeedsReport{}, nil, err
		}
		s.fillLayers(ctx, rec, &onPool, cached)
		onRepo := asOnRepo(repo)
		after := needs.Match(rec, onPool, onRepo)
		if asOn {
			rep.Results, pool = after, onPool
		} else {
			rep.Results = needs.TurnOnWords(needs.Match(rec, pool, repo), after)
		}
	}
	s.layersWithoutClick(ctx, rep.Results)
	rep.Status = needs.Status(true, rep.Results)
	return rep, layerMachines(pool), nil
}

// NeedsStatus is the status alone, for the repository list.
func (s *Service) NeedsStatus(ctx context.Context, r Repository) string {
	st, _ := s.NeedsSummary(ctx, r)
	return st
}

// NeedsWhy says why a repository is not ready (OPS99): the need that waits,
// its plain sentence and its next step.
type NeedsWhy struct {
	NeedID  string
	Action  string
	Problem string
	// More is how many other needs wait too.
	More int
}

// NeedsSummary is the status and, for needs_runner and needs_fix, the first
// need that waits: a runner to add comes before a fix, as Status ranks them.
// It never asks a machine's agent: the layer states are the last ones read
// (CRSP657).
func (s *Service) NeedsSummary(ctx context.Context, r Repository) (string, *NeedsWhy) {
	rep, _, err := s.needsMatchedAs(ctx, r.ID, false, true)
	if err != nil {
		return needs.NotScanned, nil
	}
	return rep.Status, whyOf(rep)
}

func whyOf(rep NeedsReport) *NeedsWhy {
	if rep.Status != needs.NeedsRunner && rep.Status != needs.NeedsFix {
		return nil
	}
	var first *needs.Result
	waiting := 0
	for i := range rep.Results {
		res := &rep.Results[i]
		if res.Status != needs.NeedsRunner && res.Status != needs.NeedsFix {
			continue
		}
		waiting++
		if first == nil || (res.Status == needs.NeedsRunner && first.Status != needs.NeedsRunner) {
			first = res
		}
	}
	if first == nil {
		return nil
	}
	return &NeedsWhy{NeedID: needs.ID(first.Key), Action: first.Action, Problem: first.Problem, More: waiting - 1}
}

func (s *Service) needsPool(ctx context.Context, r Repository) (needs.Pool, error) {
	s.mu.Lock()
	p := s.cfg.NeedsPool
	s.mu.Unlock()
	if p == nil {
		return needs.Pool{}, nil
	}
	return p.NeedsPool(ctx, r)
}

// needsRepo: the policy, the repository's CRSP_* variables as the last scan
// read them, and the values the product writes (the managed variables).
func (s *Service) needsRepo(ctx context.Context, r Repository, vars map[string]string) (needs.Repo, error) {
	pol, err := s.policyOrDefault(ctx, r.ID)
	if err != nil {
		return needs.Repo{}, err
	}
	repo := needs.Repo{PoolOn: r.PoolOn, EphemeralOnly: pol.EphemeralOnly(r.Visibility), HostedFallback: pol.HostedFallback,
		Vars: map[string]string{}, Expected: map[string]string{}}
	mvs, err := s.cfg.Store.ListManagedVariables(ctx, r.ID)
	if err != nil {
		return needs.Repo{}, err
	}
	for _, mv := range mvs {
		repo.Expected[mv.Name] = mv.Value
	}
	for k, v := range vars {
		repo.Vars[k] = v
	}
	if ps := s.profileServices(); ps != nil {
		// A profile that cannot be read counts as none: the Review then warns.
		repo.Database, _ = ps.Has(ctx, r.FullName, "postgres")
	}
	return repo, nil
}

// asOnRepo is the repository as it will be once the pool is on: the pool is
// on and the variables crsp sets hold the values it writes (CRSP630).
func asOnRepo(repo needs.Repo) needs.Repo {
	out := repo
	out.PoolOn = true
	out.Vars = make(map[string]string, len(repo.Vars)+len(repo.Expected))
	for k, v := range repo.Vars {
		out.Vars[k] = v
	}
	for k, v := range repo.Expected {
		out.Vars[k] = v
	}
	return out
}

// ProfileServices says which services the profile of a repository lists.
// (profiles.Services) implements it.
type ProfileServices interface {
	Has(ctx context.Context, repository, service string) (bool, error)
}

// SetProfileServices sets where the Review reads the profile's services (the
// database warning, CRSP651); nil means no repository has one.
func (s *Service) SetProfileServices(p ProfileServices) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.cfg.ProfileServices = p
}

func (s *Service) profileServices() ProfileServices {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.cfg.ProfileServices
}
