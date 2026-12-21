package update

import (
	"context"
	"net/http"
	"net/http/httptest"
	"sync/atomic"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/update/lifecycle"
)

// A release published after a check is found within about 10 minutes and, with the pool idle,
// installs without a click (the owner saw a 5 h 41 min gap under the old 6-hour timer).
func TestAutoUpdateFindsNewReleaseWithin12MinutesAndInstallsWhenIdle(t *testing.T) {
	t.Parallel()
	f := newSvc(t, true, true)
	f.eng.manifest["version"] = "1.0.0" // nothing new yet
	f.advance(11 * time.Minute)
	if f.eng.checks != 1 || len(f.eng.applied) != 0 {
		t.Fatalf("checks %d applied %v", f.eng.checks, f.eng.applied)
	}
	f.eng.manifest["version"] = "1.1.0" // the release is published
	f.advance(12 * time.Minute)
	if f.eng.checks < 2 || len(f.eng.applied) != 1 || f.eng.applied[0] != "auto-update" {
		t.Fatalf("checks %d applied %v", f.eng.checks, f.eng.applied)
	}
}

func TestAutoUpdateNextCheckIsAboutTenMinutes(t *testing.T) {
	t.Parallel()
	f := newSvc(t, true, true)
	f.eng.manifest["version"] = "1.0.0"
	f.advance(11 * time.Minute)
	st := f.svc.Status(context.Background())
	if st.NextCheckAt == nil {
		t.Fatal("no next check")
	}
	d := st.NextCheckAt.Sub(f.now)
	if d < 8*time.Minute || d > 11*time.Minute {
		t.Fatalf("next check in %s", d)
	}
}

// A release found while jobs run waits, then installs the moment the pool is idle.
func TestAutoUpdateWaitsForIdleThenInstalls(t *testing.T) {
	t.Parallel()
	f := newSvc(t, true, false)
	f.advance(11 * time.Minute)
	if len(f.eng.applied) != 0 {
		t.Fatalf("installed while jobs run: %v", f.eng.applied)
	}
	f.idle = true
	f.advance(15 * time.Second)
	if len(f.eng.applied) != 1 {
		t.Fatalf("applied %v", f.eng.applied)
	}
}

// Changing "When to update" looks for a release at the next tick, not at the next timer.
func TestAutoUpdateChangingTheSettingChecksNow(t *testing.T) {
	t.Parallel()
	f := newSvc(t, true, true)
	f.eng.manifest["version"] = "1.0.0"
	f.advance(11 * time.Minute)
	n := f.eng.checks
	f.eng.manifest["version"] = "1.1.0"
	if _, err := f.svc.SetPolicy(context.Background(), lifecycle.PolicyAutomatic, nil); err != nil {
		t.Fatal(err)
	}
	if st := f.svc.Status(context.Background()); st.NextCheckAt == nil || st.NextCheckAt.After(f.now.Add(time.Second)) {
		t.Fatalf("next check %v, now %v", st.NextCheckAt, f.now)
	}
	f.advance(15 * time.Second)
	if f.eng.checks != n+1 || len(f.eng.applied) != 1 {
		t.Fatalf("checks %d (was %d) applied %v", f.eng.checks, n, f.eng.applied)
	}
}

// "Only when I press Update" finds the release but never installs it by itself.
func TestAutoUpdateAskFirstNeverInstalls(t *testing.T) {
	t.Parallel()
	f := newSvc(t, true, true)
	if _, err := f.svc.SetPolicy(context.Background(), lifecycle.PolicyAskFirst, nil); err != nil {
		t.Fatal(err)
	}
	f.advance(30 * time.Minute)
	st := f.svc.Status(context.Background())
	if st.State != "review" || st.Available != "1.1.0" || len(f.eng.applied) != 0 {
		t.Fatalf("%+v applied %v", st, f.eng.applied)
	}
}

func TestGitHubSourceSendsETagAndUses304(t *testing.T) {
	t.Parallel()
	var full, cond atomic.Int32
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("If-None-Match") == `"abc"` {
			cond.Add(1)
			w.WriteHeader(http.StatusNotModified)
			return
		}
		full.Add(1)
		w.Header().Set("ETag", `"abc"`)
		_, _ = w.Write([]byte(`{"tag_name":"v1.5.0","html_url":"u","assets":[{"name":"a","browser_download_url":"https://github.com/a"}]}`))
	}))
	defer srv.Close()
	src := GitHubSource{Base: srv.URL, Cache: &ReleaseCache{}}
	for i := 0; i < 3; i++ {
		rel, err := src.Latest(context.Background())
		if err != nil || rel.Version != "1.5.0" || rel.Assets["a"] != "https://github.com/a" {
			t.Fatalf("%d: %+v %v", i, rel, err)
		}
	}
	if full.Load() != 1 || cond.Load() != 2 {
		t.Fatalf("full %d conditional %d", full.Load(), cond.Load())
	}
}
