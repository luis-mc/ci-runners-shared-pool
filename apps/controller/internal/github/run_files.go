package github

import (
	"context"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strconv"
	"time"
)

// Port P5: the files and annotations of a run, read through the installation.

// RunArtifact is a file a run saved.
type RunArtifact struct {
	ID        int64
	Name      string
	SizeBytes int64
	Expired   bool
	ExpiresAt time.Time
}

// Annotation is one annotation of a check run (a job of Actions is a check run with the same id).
type Annotation struct {
	Level     string // error, warning or notice
	Message   string
	Title     string
	Path      string
	StartLine int
}

func repoBase(owner, repo string) string {
	return "/repos/" + url.PathEscape(owner) + "/" + url.PathEscape(repo)
}

// ListRunArtifacts reads the artifacts of a run (GET .../actions/runs/{id}/artifacts), first page of 100.
func (c *REST) ListRunArtifacts(ctx context.Context, installationID int64, owner, repo string, runID int64) ([]RunArtifact, error) {
	r, err := c.installationReq(ctx, installationID, req{method: http.MethodGet,
		path:  fmt.Sprintf("%s/%d/artifacts", runsBase(owner, repo), runID),
		query: url.Values{"per_page": {"100"}}})
	if err != nil {
		return nil, err
	}
	var out struct {
		Artifacts []struct {
			ID        int64      `json:"id"`
			Name      string     `json:"name"`
			Size      int64      `json:"size_in_bytes"`
			Expired   bool       `json:"expired"`
			ExpiresAt *time.Time `json:"expires_at"`
		} `json:"artifacts"`
	}
	if _, err := c.do(ctx, r, &out); err != nil {
		return nil, err
	}
	list := make([]RunArtifact, 0, len(out.Artifacts))
	for _, a := range out.Artifacts {
		x := RunArtifact{ID: a.ID, Name: a.Name, SizeBytes: a.Size, Expired: a.Expired}
		if a.ExpiresAt != nil {
			x.ExpiresAt = *a.ExpiresAt
		}
		list = append(list, x)
	}
	return list, nil
}

// ArtifactDownloadURL asks GitHub for the short-lived address of an artifact's zip file
// (GET .../actions/artifacts/{id}/zip answers 302 with the address in Location). The redirect is not followed and the
// token never goes to the second host. An expired artifact gives ErrGone.
func (c *REST) ArtifactDownloadURL(ctx context.Context, installationID int64, owner, repo string, artifactID int64) (string, error) {
	ctx = Background(ctx)
	tok, err := c.installationToken(ctx, installationID)
	if err != nil {
		return "", err
	}
	if err := c.checkBudget(ctx, installationID); err != nil {
		return "", err
	}
	ctx, cancel := context.WithTimeout(ctx, CallDeadline)
	defer cancel()
	hr, err := http.NewRequestWithContext(ctx, http.MethodGet,
		c.cfg.APIBase+repoBase(owner, repo)+"/actions/artifacts/"+strconv.FormatInt(artifactID, 10)+"/zip", nil)
	if err != nil {
		return "", err
	}
	hr.Header.Set("Accept", "application/vnd.github+json")
	hr.Header.Set("X-GitHub-Api-Version", APIVersion)
	hr.Header.Set("User-Agent", "crsp")
	hr.Header.Set("Authorization", "Bearer "+tok)
	cl := *c.cfg.HTTP
	cl.CheckRedirect = func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }
	res, err := cl.Do(hr)
	if err != nil {
		return "", fmt.Errorf("%w: %v", ErrUnavailable, scrubURLError(err))
	}
	defer func() { _ = res.Body.Close() }()
	c.noteBudget(installationID, res.Header)
	switch res.StatusCode {
	case http.StatusFound, http.StatusMovedPermanently, http.StatusTemporaryRedirect:
		if loc := res.Header.Get("Location"); loc != "" {
			return loc, nil
		}
		return "", fmt.Errorf("%w: no download address", ErrUnavailable)
	case http.StatusNotFound, http.StatusGone:
		return "", ErrGone
	}
	data, _ := io.ReadAll(io.LimitReader(res.Body, 64<<10))
	return "", c.classify(res, data)
}

// ListCheckRunAnnotations reads the annotations of one check run (GET .../check-runs/{id}/annotations), first page of
// 100. It needs the optional App permission checks: read; without it the error is ErrForbidden.
func (c *REST) ListCheckRunAnnotations(ctx context.Context, installationID int64, owner, repo string, checkRunID int64) ([]Annotation, error) {
	r, err := c.installationReq(ctx, installationID, req{method: http.MethodGet,
		path:  fmt.Sprintf("%s/check-runs/%d/annotations", repoBase(owner, repo), checkRunID),
		query: url.Values{"per_page": {"100"}}})
	if err != nil {
		return nil, err
	}
	var out []struct {
		Level   string `json:"annotation_level"`
		Message string `json:"message"`
		Title   string `json:"title"`
		Path    string `json:"path"`
		Line    int    `json:"start_line"`
	}
	if _, err := c.do(ctx, r, &out); err != nil {
		return nil, err
	}
	list := make([]Annotation, 0, len(out))
	for _, a := range out {
		lv := a.Level
		switch lv {
		case "failure":
			lv = "error"
		case "warning", "notice":
		default:
			lv = "notice"
		}
		list = append(list, Annotation{Level: lv, Message: a.Message, Title: a.Title, Path: a.Path, StartLine: a.Line})
	}
	return list, nil
}
