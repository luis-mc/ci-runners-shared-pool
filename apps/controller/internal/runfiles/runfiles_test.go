package runfiles

import (
	"context"
	"errors"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/auth"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/github"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/jobsdata"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/repos"
)

type fakeData struct {
	jobsdata.Reader
	run jobsdata.RunDetail
	ok  bool
}

func (f fakeData) GetRun(context.Context, int64, int) (jobsdata.RunDetail, bool, error) {
	return f.run, f.ok, nil
}

type fakeGH struct {
	arts    []github.RunArtifact
	artsErr error
	ann     map[int64][]github.Annotation
	annErr  error
	url     string
	urlErr  error
}

func (f *fakeGH) ListRunArtifacts(context.Context, int64, string, string, int64) ([]github.RunArtifact, error) {
	return f.arts, f.artsErr
}

func (f *fakeGH) ArtifactDownloadURL(context.Context, int64, string, string, int64) (string, error) {
	return f.url, f.urlErr
}

func (f *fakeGH) ListCheckRunAnnotations(_ context.Context, _ int64, _, _ string, id int64) ([]github.Annotation, error) {
	return f.ann[id], f.annErr
}

type fakeGrants struct{ asked []string }

func (g *fakeGrants) Grant(_ context.Context, _ auth.Principal, in repos.GrantInput) (repos.GrantView, error) {
	g.asked = append(g.asked, in.Needs...)
	return repos.GrantView{Next: "open"}, nil
}

var now = time.Date(2026, 11, 20, 12, 0, 0, 0, time.UTC)

func service(gh *fakeGH) (*Service, *fakeGrants) {
	run := jobsdata.RunDetail{}
	run.Repository, run.RepositoryID = "o/r", 7
	mk := func(id int64, name string, st jobsdata.State) jobsdata.Job {
		return jobsdata.Job{ID: id, Name: name, State: st}
	}
	run.Jobs = []jobsdata.Job{mk(1, "build", jobsdata.Done), mk(2, "test", jobsdata.Done), mk(3, "deploy", jobsdata.Running)}
	g := &fakeGrants{}
	return &Service{Data: fakeData{run: run, ok: true}, GH: gh, Grants: g, Now: func() time.Time { return now },
		Installation: func(context.Context, int64) (int64, error) { return 99, nil }}, g
}

func TestAnnotationsSortedErrorsFirstAndOpenJobsSkipped(t *testing.T) {
	gh := &fakeGH{ann: map[int64][]github.Annotation{
		1: {{Level: "notice", Message: "n"}, {Level: "error", Message: "e"}},
		2: {{Level: "warning", Message: "w"}},
		3: {{Level: "error", Message: "never asked"}},
	}}
	s, _ := service(gh)
	got, err := s.Annotations(context.Background(), 500)
	if err != nil || !got.Available || len(got.Items) != 3 {
		t.Fatalf("%+v %v", got, err)
	}
	if got.Items[0].Message != "e" || got.Items[1].Message != "w" || got.Items[2].Message != "n" || got.Items[0].JobName != "build" {
		t.Fatalf("order %+v", got.Items)
	}
}

func TestAnnotationsWithoutPermissionAreNotAvailable(t *testing.T) {
	s, _ := service(&fakeGH{annErr: github.ErrForbidden})
	got, err := s.Annotations(context.Background(), 500)
	if err != nil || got.Available || got.MissingPermission != PermChecksRead || got.Items == nil {
		t.Fatalf("%+v %v", got, err)
	}
}

func TestArtifactsMarkExpired(t *testing.T) {
	s, _ := service(&fakeGH{arts: []github.RunArtifact{
		{ID: 1, Name: "a", ExpiresAt: now.Add(time.Hour)}, {ID: 2, Name: "b", ExpiresAt: now.Add(-time.Hour)}}})
	got, err := s.Artifacts(context.Background(), 500)
	if err != nil || len(got.Items) != 2 || got.Items[0].Expired || !got.Items[1].Expired {
		t.Fatalf("%+v %v", got, err)
	}
	s, _ = service(&fakeGH{artsErr: github.ErrForbidden})
	got, _ = s.Artifacts(context.Background(), 500)
	if got.Available || got.MissingPermission != PermActionsRead {
		t.Fatalf("%+v", got)
	}
}

func TestDownloadChecksTheArtifactBelongsToTheRun(t *testing.T) {
	gh := &fakeGH{arts: []github.RunArtifact{{ID: 1, Name: "a"}, {ID: 2, Name: "b", Expired: true}}, url: "https://x/zip"}
	s, _ := service(gh)
	p := auth.Principal{Login: "u"}
	if u, err := s.DownloadURL(context.Background(), p, 500, 1); err != nil || u != gh.url {
		t.Fatalf("%q %v", u, err)
	}
	for _, id := range []int64{2, 77} {
		if _, err := s.DownloadURL(context.Background(), p, 500, id); !errors.Is(err, ErrNotFound) {
			t.Errorf("artifact %d: %v", id, err)
		}
	}
	gh.urlErr = github.ErrGone
	if _, err := s.DownloadURL(context.Background(), p, 500, 1); !errors.Is(err, ErrNotFound) {
		t.Errorf("gone: %v", err)
	}
}

func TestDownloadRefusedAsksForTheActionsGrant(t *testing.T) {
	gh := &fakeGH{arts: []github.RunArtifact{{ID: 1}}, urlErr: github.ErrForbidden}
	s, g := service(gh)
	_, err := s.DownloadURL(context.Background(), auth.Principal{Login: "u"}, 500, 1)
	var np *NeedsPermissionError
	if !errors.As(err, &np) || np.Permission != "actions_write" || len(g.asked) != 1 || g.asked[0] != github.ActionsWrite {
		t.Fatalf("%v %v", err, g.asked)
	}
}

func TestUnknownRunAndNoInstallation(t *testing.T) {
	s, _ := service(&fakeGH{})
	s.Data = fakeData{ok: false}
	if _, err := s.Artifacts(context.Background(), 1); !errors.Is(err, ErrNotFound) {
		t.Errorf("unknown run: %v", err)
	}
	s, _ = service(&fakeGH{})
	s.Installation = func(context.Context, int64) (int64, error) { return 0, nil }
	if _, err := s.Artifacts(context.Background(), 1); !errors.Is(err, ErrNotServed) {
		t.Errorf("no installation: %v", err)
	}
}
