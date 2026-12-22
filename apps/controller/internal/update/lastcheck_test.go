package update

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"sync/atomic"
	"testing"
	"time"
)

// While GitHub does not answer, the automatic check is retried at least every 10 minutes (never a 30 min or 2 h
// backoff), so a release published meanwhile is found within 10 minutes of the network coming back. The owner saw
// "Next check 14:24, 15:57" after a failed check.
func TestFailedCheckRetriesWithinTenMinutes(t *testing.T) {
	t.Parallel()
	f := newSvc(t, true, true)
	f.eng.manifest["version"] = "1.0.0"
	f.advance(11 * time.Minute)
	f.eng.latestErr = errors.New("could not reach GitHub: context deadline exceeded")
	for i := 0; i < 8; i++ {
		f.advance(11 * time.Minute) // a failed check is at most 10 minutes from the last one
		st := f.svc.Status(context.Background())
		if st.NextCheckAt == nil || st.NextCheckAt.Sub(f.now) > 10*time.Minute+time.Second {
			t.Fatalf("round %d: next check %v, now %v", i, st.NextCheckAt, f.now)
		}
	}
	before := f.eng.checks
	f.eng.latestErr = nil
	f.eng.manifest["version"] = "1.1.0"
	f.advance(11 * time.Minute)
	if f.eng.checks == before || len(f.eng.applied) != 1 {
		t.Fatalf("checks %d (was %d) applied %v", f.eng.checks, before, f.eng.applied)
	}
}

// "Look for updates" that cannot reach GitHub says so; it never answers "up to date".
func TestManualCheckThatFailsSaysSo(t *testing.T) {
	t.Parallel()
	f := newSvc(t, true, true)
	f.eng.latestErr = errors.New("could not reach GitHub: context deadline exceeded")
	st, err := f.svc.Check(context.Background(), "luis-mc")
	if !errors.Is(err, ErrCheckFailed) || st.State != "up_to_date" {
		t.Fatalf("state %s err %v", st.State, err)
	}
	if len(f.rows) == 0 || f.rows[len(f.rows)-1].Result != "failed" {
		t.Fatalf("rows %+v", f.rows)
	}
	f.eng.latestErr = nil
	f.eng.manifest["version"] = "1.0.0"
	if _, err := f.svc.Check(context.Background(), "luis-mc"); err != nil {
		t.Fatalf("a good check after a failed one: %v", err)
	}
}

// GitHub gives /releases/latest a weak ETag and changes it when a release is published; the cached answer for the
// old ETag must never be returned for the new one, and a 304 answers only for the ETag that was sent.
func TestGitHubSourceSeesANewReleaseAfterWeakETagChange(t *testing.T) {
	t.Parallel()
	var cur atomic.Value
	cur.Store(`{"tag_name":"v0.1.114","html_url":"u","assets":[]}`)
	var etag atomic.Value
	etag.Store(`W/"e1"`)
	var seen []string
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		seen = append(seen, r.Header.Get("If-None-Match"))
		if r.Header.Get("If-None-Match") == etag.Load().(string) {
			w.WriteHeader(http.StatusNotModified)
			return
		}
		w.Header().Set("ETag", etag.Load().(string))
		_, _ = w.Write([]byte(cur.Load().(string)))
	}))
	defer srv.Close()
	src := GitHubSource{Base: srv.URL, Cache: &ReleaseCache{}}
	for i := 0; i < 2; i++ {
		if rel, err := src.Latest(context.Background()); err != nil || rel.Version != "0.1.114" {
			t.Fatalf("%d: %+v %v", i, rel, err)
		}
	}
	cur.Store(`{"tag_name":"v0.1.115","html_url":"u","assets":[]}`)
	etag.Store(`W/"e2"`)
	rel, err := src.Latest(context.Background())
	if err != nil || rel.Version != "0.1.115" {
		t.Fatalf("after the new release: %+v %v", rel, err)
	}
	if rel, err := src.Latest(context.Background()); err != nil || rel.Version != "0.1.115" {
		t.Fatalf("304 for the new ETag: %+v %v", rel, err)
	}
	want := []string{"", `W/"e1"`, `W/"e1"`, `W/"e2"`}
	if len(seen) != len(want) {
		t.Fatalf("requests %q", seen)
	}
	for i := range want {
		if seen[i] != want[i] {
			t.Fatalf("request %d sent If-None-Match %q, want %q", i, seen[i], want[i])
		}
	}
}
