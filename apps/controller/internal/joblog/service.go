package joblog

import (
	"context"
	"errors"
	"io"
	"strings"
	"sync"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/auth"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/github"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/jobsdata"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/jobsdata/reconcile"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/redact"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/repos"
)

// ErrNotFound says the job is not known.
var ErrNotFound = errors.New("no such job")

// ErrNotServed says the job's repository has no App installation crsp can use.
var ErrNotServed = errors.New("crsp has no GitHub installation for this repository")

// NeedsPermissionError says the App may not read Actions logs yet; Grant holds the steps to give it.
type NeedsPermissionError struct {
	Permission string
	Grant      repos.GrantView
}

func (e *NeedsPermissionError) Error() string {
	return "the GitHub App needs the permission " + e.Permission + " first"
}

// Why a log is not there.
const (
	ReasonRunning = "running"
	ReasonExpired = "expired"
)

// Limits and times. Overridable in Service for tests.
const (
	DefaultPageLines   = 500
	DefaultMaxLogBytes = 32 << 20
	DefaultCacheBytes  = 128 << 20
	DefaultTTL         = time.Hour
	stepsTTL           = 10 * time.Second
	grantTTL           = time.Minute
)

// GitHub is the part of the GitHub client the service calls.
type GitHub interface {
	Job(ctx context.Context, installationID int64, owner, repo string, jobID int64) (reconcile.RemoteJob, error)
	JobLog(ctx context.Context, installationID int64, owner, repo string, jobID int64) (io.ReadCloser, int64, error)
}

// Granter reads the grant state of a permission: *repos.Service.
type Granter interface {
	Grant(ctx context.Context, p auth.Principal, in repos.GrantInput) (repos.GrantView, error)
}

// Service serves job logs.
type Service struct {
	Data         jobsdata.Reader
	GH           GitHub
	Grants       Granter
	Installation func(ctx context.Context, repositoryID int64) (int64, error)
	// Redactor masks secrets; nil uses the shapes only.
	Redactor *redact.Redactor
	// Now is the clock; nil is time.Now.
	Now func() time.Time
	// PageLines is how many lines one answer holds; MaxLogBytes caps what is read from GitHub;
	// CacheBytes and TTL size the cache. Zero takes the default.
	PageLines   int
	MaxLogBytes int64
	CacheBytes  int64
	TTL         time.Duration

	once   sync.Once
	cache  *cache
	mu     sync.Mutex
	grants map[int64]time.Time    // installation -> permission held until
	live   map[int64]liveSteps    // running job -> steps seen
	loads  map[cacheKey]*loadCall // downloads in flight
}

type liveSteps struct {
	steps   []Step
	expires time.Time
}

type loadCall struct {
	done chan struct{}
	e    *cacheEntry
	err  error
}

// Query is what the caller asks for.
type Query struct {
	// Step is the step number; nil asks for the failed step.
	Step *int
	// From continues after this line of the step; 0 starts at the top.
	From int
}

// Result is the answer.
type Result struct {
	Available bool
	Reason    string
	Steps     []StepView
	Step      *int
	Lines     []Line
	NextFrom  *int
	Truncated bool
}

// StepView is one step of the job with its state and line count.
type StepView struct {
	Number  int
	Name    string
	State   string // queued, running, passed, failed, skipped, cancelled
	Lines   *int
	Seconds *int
}

func (s *Service) init() {
	s.once.Do(func() {
		if s.Now == nil {
			s.Now = time.Now
		}
		if s.PageLines <= 0 {
			s.PageLines = DefaultPageLines
		}
		if s.MaxLogBytes <= 0 {
			s.MaxLogBytes = DefaultMaxLogBytes
		}
		if s.CacheBytes <= 0 {
			s.CacheBytes = DefaultCacheBytes
		}
		if s.TTL <= 0 {
			s.TTL = DefaultTTL
		}
		if s.Redactor == nil {
			s.Redactor = redact.New()
		}
		s.cache = newCache(s.CacheBytes, s.TTL, s.Now)
		s.grants = map[int64]time.Time{}
		s.live = map[int64]liveSteps{}
		s.loads = map[cacheKey]*loadCall{}
	})
}

// Get answers one request. A running job answers available=false with reason "running" and the steps seen
// so far (Q-X6 option b). The log is read from GitHub once per job and attempt and kept in the cache.
func (s *Service) Get(ctx context.Context, jobID int64, q Query) (Result, error) {
	e, res, err := s.open(ctx, jobID)
	if err != nil || e == nil {
		return res, err
	}
	return s.page(e, q), nil
}

// open finds the parsed log of a job. It returns the entry when the log is there; otherwise the entry is nil
// and the Result tells why (running, expired).
func (s *Service) open(ctx context.Context, jobID int64) (*cacheEntry, Result, error) {
	s.init()
	d, ok, err := s.Data.GetJob(ctx, jobID)
	if err != nil {
		return nil, Result{}, err
	}
	if !ok {
		return nil, Result{}, ErrNotFound
	}
	j := d.Job
	owner, name, ok := strings.Cut(j.Repository, "/")
	if !ok || owner == "" || name == "" {
		return nil, Result{}, ErrNotServed
	}
	inst, err := s.Installation(ctx, j.RepositoryID)
	if err != nil || inst == 0 {
		return nil, Result{}, ErrNotServed
	}
	if err := s.checkGrant(ctx, inst); err != nil {
		return nil, Result{}, err
	}
	key := cacheKey{JobID: j.ID, Attempt: j.Attempt}
	if j.State != jobsdata.Done {
		res, err := s.running(ctx, inst, owner, name, j)
		return nil, res, err
	}
	e, ok := s.cache.get(key)
	if !ok {
		e, err = s.load(ctx, inst, owner, name, key)
		if errors.Is(err, github.ErrGone) {
			res, err := s.gone(ctx, inst, owner, name, j.ID)
			return nil, res, err
		}
		if err != nil {
			return nil, Result{}, s.mapGitHubError(ctx, inst, err)
		}
	}
	return e, Result{}, nil
}

// running answers for a job that has not ended: the steps GitHub knows, no lines.
func (s *Service) running(ctx context.Context, inst int64, owner, repo string, j jobsdata.Job) (Result, error) {
	res := Result{Reason: ReasonRunning, Steps: []StepView{}}
	s.mu.Lock()
	ls, ok := s.live[j.ID]
	s.mu.Unlock()
	if !ok || !s.Now().Before(ls.expires) {
		rj, err := s.GH.Job(ctx, inst, owner, repo, j.ID)
		switch {
		case err == nil:
			ls = liveSteps{steps: convert(rj), expires: s.Now().Add(stepsTTL)}
			s.mu.Lock()
			s.live[j.ID] = ls
			s.mu.Unlock()
		case errors.Is(err, github.ErrForbidden):
			return Result{}, s.mapGitHubError(ctx, inst, err)
		}
		// Any other error: the step list is only a courtesy while the job runs.
	}
	res.Steps = views(ls.steps, nil)
	if res.Steps == nil {
		res.Steps = []StepView{}
	}
	return res, nil
}

// gone answers for a log GitHub no longer keeps: the steps stay, the lines are gone.
func (s *Service) gone(ctx context.Context, inst int64, owner, repo string, jobID int64) (Result, error) {
	res := Result{Reason: ReasonExpired, Steps: []StepView{}}
	if rj, err := s.GH.Job(ctx, inst, owner, repo, jobID); err == nil {
		res.Steps = views(convert(rj), nil)
	}
	return res, nil
}

// load downloads and parses the log of a finished job; calls for one key share one download.
func (s *Service) load(ctx context.Context, inst int64, owner, repo string, key cacheKey) (*cacheEntry, error) {
	s.mu.Lock()
	if c, ok := s.loads[key]; ok {
		s.mu.Unlock()
		select {
		case <-c.done:
			return c.e, c.err
		case <-ctx.Done():
			return nil, ctx.Err()
		}
	}
	c := &loadCall{done: make(chan struct{})}
	s.loads[key] = c
	s.mu.Unlock()
	c.e, c.err = s.fetch(ctx, inst, owner, repo, key)
	s.mu.Lock()
	delete(s.loads, key)
	s.mu.Unlock()
	close(c.done)
	return c.e, c.err
}

func (s *Service) fetch(ctx context.Context, inst int64, owner, repo string, key cacheKey) (*cacheEntry, error) {
	rj, err := s.GH.Job(ctx, inst, owner, repo, key.JobID)
	if err != nil {
		if errors.Is(err, reconcile.ErrGone) {
			return nil, github.ErrGone
		}
		return nil, err
	}
	rc, _, err := s.GH.JobLog(ctx, inst, owner, repo, key.JobID)
	if err != nil {
		return nil, err
	}
	defer func() { _ = rc.Close() }()
	raw, over, err := readLines(rc, s.Redactor, s.MaxLogBytes)
	if err != nil {
		return nil, err
	}
	steps := convert(rj)
	e := &cacheEntry{key: key, steps: steps, lines: Split(raw, steps), over: over}
	s.cache.put(e)
	return e, nil
}

// page cuts one answer out of a cached log.
func (s *Service) page(e *cacheEntry, q Query) Result {
	res := Result{Available: true, Steps: views(e.steps, e.lines), Truncated: e.over}
	if len(e.steps) == 0 {
		res.Lines = []Line{}
		return res
	}
	idx := pick(e, q.Step)
	if idx < 0 {
		res.Lines = []Line{}
		return res
	}
	n := e.steps[idx].Number
	res.Step = &n
	all := e.lines[idx]
	from := q.From
	if from < 0 {
		from = 0
	}
	if from > len(all) {
		from = len(all)
	}
	rest := all[from:]
	if len(rest) > s.PageLines {
		rest = rest[:s.PageLines]
		next := rest[len(rest)-1].N
		res.NextFrom = &next
	}
	res.Lines = rest
	return res
}

// pick finds the index of the asked step; with none asked it is the failed step, else the last step of the
// workflow that has lines, else the first step. -1 when the asked number is not a step.
func pick(e *cacheEntry, asked *int) int {
	if asked != nil {
		for i, st := range e.steps {
			if st.Number == *asked {
				return i
			}
		}
		return -1
	}
	for i, st := range e.steps {
		if state(st) == "failed" {
			return i
		}
	}
	for i := len(e.steps) - 2; i > 0; i-- {
		if len(e.lines[i]) > 0 {
			return i
		}
	}
	return 0
}

func convert(rj reconcile.RemoteJob) []Step {
	out := make([]Step, 0, len(rj.Steps))
	for _, st := range rj.Steps {
		out = append(out, Step{Number: st.Number, Name: st.Name, Status: st.Status, Conclusion: st.Conclusion,
			StartedAt: st.StartedAt, CompletedAt: st.CompletedAt})
	}
	return out
}

func state(st Step) string {
	switch {
	case st.Status == "in_progress":
		return "running"
	case st.Status != "completed":
		return "queued"
	}
	switch st.Conclusion {
	case "success", "neutral":
		return "passed"
	case "failure", "timed_out", "action_required", "startup_failure":
		return "failed"
	case "skipped":
		return "skipped"
	case "cancelled":
		return "cancelled"
	}
	return "passed"
}

func views(steps []Step, lines [][]Line) []StepView {
	var out []StepView
	for i, st := range steps {
		v := StepView{Number: st.Number, Name: st.Name, State: state(st)}
		if lines != nil && i < len(lines) {
			n := len(lines[i])
			v.Lines = &n
		}
		if !st.StartedAt.IsZero() && !st.CompletedAt.IsZero() && !st.CompletedAt.Before(st.StartedAt) {
			sec := int(st.CompletedAt.Sub(st.StartedAt).Round(time.Second) / time.Second)
			v.Seconds = &sec
		}
		out = append(out, v)
	}
	return out
}

// checkGrant fails with NeedsPermissionError when the installation does not hold actions:read. A yes is
// remembered for a minute. The grant is read with the controller's own principal: the answer is the list
// of steps to give a permission, not a secret, and the route is open to every signed-in user.
func (s *Service) checkGrant(ctx context.Context, inst int64) error {
	s.mu.Lock()
	until, ok := s.grants[inst]
	s.mu.Unlock()
	if ok && s.Now().Before(until) {
		return nil
	}
	v, err := s.Grants.Grant(ctx, repos.System, repos.GrantInput{Needs: []string{"actions:read"}, InstallationID: inst})
	if err != nil {
		return err
	}
	if !v.Ready {
		return &NeedsPermissionError{Permission: "actions_read", Grant: v}
	}
	s.mu.Lock()
	s.grants[inst] = s.Now().Add(grantTTL)
	s.mu.Unlock()
	return nil
}

// mapGitHubError turns GitHub's refusal into the grant answer when the grant read was stale.
func (s *Service) mapGitHubError(ctx context.Context, inst int64, err error) error {
	if !errors.Is(err, github.ErrForbidden) {
		return err
	}
	s.mu.Lock()
	delete(s.grants, inst)
	s.mu.Unlock()
	v, gerr := s.Grants.Grant(ctx, repos.System, repos.GrantInput{Needs: []string{"actions:read"}, InstallationID: inst})
	if gerr != nil {
		return gerr
	}
	return &NeedsPermissionError{Permission: "actions_read", Grant: v}
}
