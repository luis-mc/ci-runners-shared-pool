package jobneed

import (
	"context"
	"errors"
	"strconv"
	"sync"
	"time"
)

// Source reads a run's workflow and a file at a commit. The real one is the
// shared REST client with the installation token.
type Source interface {
	// RunWorkflow gives the workflow file path and the head commit of a run.
	RunWorkflow(ctx context.Context, repository string, runID int64) (path, headSHA string, err error)
	// File reads one file of a repository at a commit.
	File(ctx context.Context, repository, path, sha string) ([]byte, error)
}

// Job names the job whose need is wanted. WorkflowPath and HeadSHA may be
// empty (a job that came by webhook carries neither); the run is then read.
type Job struct {
	Repository   string
	RunID        int64
	Name         string
	WorkflowPath string
	HeadSHA      string
}

// ErrNotFound means the workflow file has no job of that name.
var ErrNotFound = errors.New("jobneed: the workflow has no job of that name")

// Resolver finds the need of a job. It keeps what it read for a short time, so
// the jobs of one run (a matrix of forty) read each file once.
type Resolver struct {
	Source Source
	// TTL is how long a read file or run stays (default 10 minutes); a failed
	// read stays FailTTL (default 30 seconds) so a retry loop does not hammer GitHub.
	TTL, FailTTL time.Duration
	// Now is a seam for tests.
	Now func() time.Time

	mu    sync.Mutex
	files map[string]fileEntry
	runs  map[string]runEntry
}

type fileEntry struct {
	b   []byte
	err error
	at  time.Time
}

type runEntry struct {
	path, sha string
	err       error
	at        time.Time
}

func (r *Resolver) now() time.Time {
	if r.Now != nil {
		return r.Now()
	}
	return time.Now()
}

func (r *Resolver) ttl(err error) time.Duration {
	if err != nil {
		if r.FailTTL > 0 {
			return r.FailTTL
		}
		return 30 * time.Second
	}
	if r.TTL > 0 {
		return r.TTL
	}
	return 10 * time.Minute
}

func (r *Resolver) run(ctx context.Context, repo string, id int64) (string, string, error) {
	key := repo + "#" + strconv.FormatInt(id, 10)
	r.mu.Lock()
	if e, ok := r.runs[key]; ok && r.now().Sub(e.at) < r.ttl(e.err) {
		r.mu.Unlock()
		return e.path, e.sha, e.err
	}
	r.mu.Unlock()
	p, s, err := r.Source.RunWorkflow(ctx, repo, id)
	r.mu.Lock()
	if r.runs == nil {
		r.runs = map[string]runEntry{}
	}
	r.runs[key] = runEntry{p, s, err, r.now()}
	r.mu.Unlock()
	return p, s, err
}

func (r *Resolver) file(ctx context.Context, repo, path, sha string) ([]byte, error) {
	key := repo + "|" + path + "|" + sha
	r.mu.Lock()
	if e, ok := r.files[key]; ok && r.now().Sub(e.at) < r.ttl(e.err) {
		r.mu.Unlock()
		return e.b, e.err
	}
	r.mu.Unlock()
	b, err := r.Source.File(ctx, repo, path, sha)
	r.mu.Lock()
	if r.files == nil {
		r.files = map[string]fileEntry{}
	}
	r.files[key] = fileEntry{b, err, r.now()}
	r.mu.Unlock()
	return b, err
}

// NeedOf reads the job's workflow at its head commit and gives the job's need.
// An error means the need is unknown (no run, no file, no job of that name);
// the caller then starts the runner as it did before and logs the reason.
func (r *Resolver) NeedOf(ctx context.Context, j Job) (Need, error) {
	if r == nil || r.Source == nil {
		return Need{}, errors.New("jobneed: no source")
	}
	path, sha := j.WorkflowPath, j.HeadSHA
	if path == "" || sha == "" {
		p, s, err := r.run(ctx, j.Repository, j.RunID)
		if err != nil {
			return Need{}, err
		}
		if path == "" {
			path = p
		}
		if sha == "" {
			sha = s
		}
	}
	if path == "" || sha == "" {
		return Need{}, errors.New("jobneed: the run names no workflow file or commit")
	}
	content, err := r.file(ctx, j.Repository, path, sha)
	if err != nil {
		return Need{}, err
	}
	load := func(repo, p, ref string) ([]byte, error) {
		if repo == "" {
			repo = j.Repository
			if ref == "" {
				ref = sha // a local reusable workflow is read at the same commit
			}
		}
		return r.file(ctx, repo, p, ref)
	}
	n, ok := For(content, j.Name, load)
	if !ok {
		return Need{}, ErrNotFound
	}
	return n, nil
}
