package joblog

import (
	"context"
	"errors"
	"strings"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/jobsdata"
)

func TestSearchFindsAcrossStepsCaseInsensitive(t *testing.T) {
	gh := &fakeGH{log: fixtureLog(), steps: fixtureSteps()}
	svc := newService(jobsdata.Done, gh, &fakeGrants{ready: true})
	res, err := svc.Search(context.Background(), 7, SearchQuery{Text: "FAIL", MaxHits: 10})
	if err != nil {
		t.Fatal(err)
	}
	if !res.Available || res.Capped || len(res.Hits) != 1 {
		t.Fatalf("result %+v", res)
	}
	h := res.Hits[0]
	if h.Step != 3 || h.StepName != "Test" || h.Text != "--- FAIL: TestThing (0.00s)" || h.Start != 4 || h.End != 8 || h.Line < 1 {
		t.Fatalf("hit %+v", h)
	}
	if h.Text[h.Start:h.End] != "FAIL" {
		t.Fatalf("range %q", h.Text[h.Start:h.End])
	}
}

func TestSearchCapsHits(t *testing.T) {
	gh := &fakeGH{log: fixtureLog(), steps: fixtureSteps()}
	svc := newService(jobsdata.Done, gh, &fakeGrants{ready: true})
	res, err := svc.Search(context.Background(), 7, SearchQuery{Text: "run", MaxHits: 2})
	if err != nil {
		t.Fatal(err)
	}
	if len(res.Hits) != 2 || !res.Capped {
		t.Fatalf("want 2 hits and capped, got %d capped=%v", len(res.Hits), res.Capped)
	}
	res, _ = svc.Search(context.Background(), 7, SearchQuery{Text: "run", MaxHits: 100})
	if res.Capped || len(res.Hits) < 3 {
		t.Fatalf("uncapped: %d capped=%v", len(res.Hits), res.Capped)
	}
	// Exactly as many hits as the cap is not capped.
	n := len(res.Hits)
	res, _ = svc.Search(context.Background(), 7, SearchQuery{Text: "run", MaxHits: n})
	if res.Capped || len(res.Hits) != n {
		t.Fatalf("exact cap: %d capped=%v", len(res.Hits), res.Capped)
	}
}

func TestSearchHidesSecrets(t *testing.T) {
	gh := &fakeGH{log: fixtureLog(), steps: fixtureSteps()}
	svc := newService(jobsdata.Done, gh, &fakeGrants{ready: true})
	res, err := svc.Search(context.Background(), 7, SearchQuery{Text: "token", MaxHits: 10})
	if err != nil {
		t.Fatal(err)
	}
	for _, h := range res.Hits {
		if strings.Contains(h.Text, fixtureSecret()) {
			t.Fatalf("secret in hit %q", h.Text)
		}
	}
}

func TestSearchRunningAndMissing(t *testing.T) {
	gh := &fakeGH{log: fixtureLog(), steps: fixtureSteps()}
	svc := newService(jobsdata.Running, gh, &fakeGrants{ready: true})
	res, err := svc.Search(context.Background(), 7, SearchQuery{Text: "x", MaxHits: 5})
	if err != nil || res.Available || res.Reason != ReasonRunning {
		t.Fatalf("running: %+v %v", res, err)
	}
	if _, err := svc.Search(context.Background(), 99, SearchQuery{Text: "x", MaxHits: 5}); !errors.Is(err, ErrNotFound) {
		t.Fatalf("missing job: %v", err)
	}
	svc = newService(jobsdata.Done, gh, &fakeGrants{ready: false})
	var need *NeedsPermissionError
	if _, err := svc.Search(context.Background(), 7, SearchQuery{Text: "x", MaxHits: 5}); !errors.As(err, &need) {
		t.Fatalf("no grant: %v", err)
	}
}

func TestSearchCutsLongLinesAndUsesUTF16Offsets(t *testing.T) {
	long := strings.Repeat("é", 1000) + " Needle 😀 end " + strings.Repeat("ß", 1000)
	gh := &fakeGH{log: "2026-12-01T10:00:00.0000000Z " + long + "\r\n", steps: fixtureSteps()[:1]}
	svc := newService(jobsdata.Done, gh, &fakeGrants{ready: true})
	res, err := svc.Search(context.Background(), 7, SearchQuery{Text: "needle", MaxHits: 5})
	if err != nil || len(res.Hits) != 1 {
		t.Fatalf("%+v %v", res, err)
	}
	h := res.Hits[0]
	if !h.Truncated || len([]rune(h.Text)) > MaxHitText {
		t.Fatalf("not cut: %d runes", len([]rune(h.Text)))
	}
	u := []uint16{}
	for _, r := range h.Text {
		if r > 0xFFFF {
			u = append(u, 0, 0)
		} else {
			u = append(u, uint16(r))
		}
	}
	if got := string(rune(u[h.Start])) + string(rune(u[h.End-1])); got != "Ne" {
		t.Fatalf("range wrong: %q (start %d end %d)", got, h.Start, h.End)
	}
}

func TestSearchStopsWhenContextEnds(t *testing.T) {
	var b strings.Builder
	for i := 0; i < 5000; i++ {
		b.WriteString("2026-12-01T10:00:00.0000000Z line " + "x\r\n")
	}
	gh := &fakeGH{log: b.String(), steps: fixtureSteps()[:1]}
	svc := newService(jobsdata.Done, gh, &fakeGrants{ready: true})
	if _, err := svc.Search(context.Background(), 7, SearchQuery{Text: "zzz", MaxHits: 5}); err != nil {
		t.Fatal(err)
	}
	ctx, cancel := context.WithTimeout(context.Background(), time.Nanosecond)
	defer cancel()
	time.Sleep(time.Millisecond)
	// open() may fail on the dead context first; either way the search ends with a context error.
	if _, err := svc.Search(ctx, 7, SearchQuery{Text: "zzz", MaxHits: 5}); !errors.Is(err, context.DeadlineExceeded) {
		t.Fatalf("want deadline, got %v", err)
	}
}

func TestSearchEmptyNeedleFindsNothing(t *testing.T) {
	gh := &fakeGH{log: fixtureLog(), steps: fixtureSteps()}
	svc := newService(jobsdata.Done, gh, &fakeGrants{ready: true})
	res, err := svc.Search(context.Background(), 7, SearchQuery{Text: "", MaxHits: 5})
	if err != nil || len(res.Hits) != 0 {
		t.Fatalf("%+v %v", res, err)
	}
}
