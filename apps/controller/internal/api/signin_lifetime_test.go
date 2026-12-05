package api

import (
	"encoding/json"
	"net/http"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/auth"
)

type errReply struct {
	Error struct {
		Code    string `json:"code"`
		Details []struct {
			Kind string `json:"kind"`
			ID   string `json:"id"`
		} `json:"details"`
	} `json:"error"`
}

// D163: polling does not keep an idle session; use does. An ended session
// answers 401 unauthenticated with the reason and the idle minutes.
func TestIdleSessionEndsDespitePollingAndSaysWhy(t *testing.T) {
	h := newHarness(t)
	c, csrf := h.setup(1, "alice")
	if res, b := h.do("PUT", "/api/v1/settings/sign-in", map[string]int{"idle_minutes": 15, "max_age_minutes": 60 * 24},
		c, map[string]string{"X-CSRF-Token": csrf}); res.StatusCode != http.StatusOK {
		t.Fatalf("put: %d %s", res.StatusCode, b)
	}
	// A page left open polls every 5 minutes for 14 minutes: no input, no header.
	for range 2 {
		h.advance(5 * time.Minute)
		if res, b := h.do("GET", "/api/v1/me", nil, c, nil); res.StatusCode != http.StatusOK {
			t.Fatalf("poll: %d %s", res.StatusCode, b)
		}
	}
	h.advance(5 * time.Minute) // 15 minutes since the last use (the PUT)
	res, b := h.do("GET", "/api/v1/me", nil, c, nil)
	var e errReply
	_ = json.Unmarshal(b, &e)
	if res.StatusCode != http.StatusUnauthorized || e.Error.Code != "unauthenticated" || len(e.Error.Details) != 1 ||
		e.Error.Details[0].Kind != auth.EndedIdle || e.Error.Details[0].ID != "15" {
		t.Fatalf("ended: %d %s", res.StatusCode, b)
	}
}

func TestActivityHeaderKeepsTheSession(t *testing.T) { // D163
	h := newHarness(t)
	c, csrf := h.setup(1, "alice")
	h.do("PUT", "/api/v1/settings/sign-in", map[string]int{"idle_minutes": 15, "max_age_minutes": 60 * 24},
		c, map[string]string{"X-CSRF-Token": csrf})
	for range 6 { // an hour of clicking, ten minutes apart
		h.advance(10 * time.Minute)
		if res, b := h.do("GET", "/api/v1/me", nil, c, map[string]string{auth.ActivityHeader: "1"}); res.StatusCode != http.StatusOK {
			t.Fatalf("use: %d %s", res.StatusCode, b)
		}
	}
}

func TestMaximumAgeAnswersWithItsReason(t *testing.T) { // D163
	h := newHarness(t)
	c, _ := h.setup(1, "alice")
	for range 14 { // 7 days of use every 12 hours minus a minute
		h.advance(12*time.Hour - time.Minute)
		h.do("GET", "/api/v1/me", nil, c, map[string]string{auth.ActivityHeader: "1"})
	}
	h.advance(15 * time.Minute)
	res, b := h.do("GET", "/api/v1/me", nil, c, map[string]string{auth.ActivityHeader: "1"})
	var e errReply
	_ = json.Unmarshal(b, &e)
	if res.StatusCode != http.StatusUnauthorized || len(e.Error.Details) != 1 || e.Error.Details[0].Kind != auth.EndedMaxAge {
		t.Fatalf("max age: %d %s", res.StatusCode, b)
	}
}

func TestSignInSettingsRangesAndRoles(t *testing.T) { // D163
	h := newHarness(t)
	c, csrf := h.setup(1, "alice")
	res, b := h.do("GET", "/api/v1/settings/sign-in", nil, c, nil)
	var got struct {
		Idle    int `json:"idle_minutes"`
		Max     int `json:"max_age_minutes"`
		IdleMin int `json:"idle_min_minutes"`
		MaxMax  int `json:"max_age_max_minutes"`
	}
	_ = json.Unmarshal(b, &got)
	if res.StatusCode != http.StatusOK || got.Idle != 720 || got.Max != 7*24*60 || got.IdleMin != 15 || got.MaxMax != 90*24*60 {
		t.Fatalf("get: %d %s", res.StatusCode, b)
	}
	for _, bad := range []map[string]int{{"idle_minutes": 14, "max_age_minutes": 60}, {"idle_minutes": 15, "max_age_minutes": 0}} {
		if res, b := h.do("PUT", "/api/v1/settings/sign-in", bad, c, map[string]string{"X-CSRF-Token": csrf}); res.StatusCode != http.StatusBadRequest {
			t.Fatalf("out of range %v: %d %s", bad, res.StatusCode, b)
		}
	}
}

func TestSignOutOthersCountsAndKeepsThisSession(t *testing.T) { // D163
	h := newHarness(t)
	c, csrf := h.setup(1, "alice")
	other1, _ := h.signIn(1, cookies{})
	other2, _ := h.signIn(1, cookies{})
	res, b := h.do("POST", "/api/v1/auth/sign-out-others", nil, c, map[string]string{"X-CSRF-Token": csrf})
	var out struct {
		Ended int `json:"ended"`
	}
	_ = json.Unmarshal(b, &out)
	if res.StatusCode != http.StatusOK || out.Ended != 2 {
		t.Fatalf("sign out others: %d %s", res.StatusCode, b)
	}
	for _, o := range []cookies{other1, other2} {
		if res, _ := h.do("GET", "/api/v1/me", nil, o, nil); res.StatusCode != http.StatusUnauthorized {
			t.Fatalf("other session: %d", res.StatusCode)
		}
	}
	if res, _ := h.do("GET", "/api/v1/me", nil, c, nil); res.StatusCode != http.StatusOK {
		t.Fatalf("this session: %d", res.StatusCode)
	}
}

func TestSignInStayChoice(t *testing.T) { // LOOK136, D200
	h := newHarness(t)
	c, csrf := h.setup(1, "alice")
	hdr := map[string]string{"X-CSRF-Token": csrf}
	res, b := h.do("PUT", "/api/v1/settings/sign-in", map[string]int{"stay_hours": 24}, c, hdr)
	var got struct {
		Idle int  `json:"idle_minutes"`
		Max  int  `json:"max_age_minutes"`
		Stay *int `json:"stay_hours"`
	}
	_ = json.Unmarshal(b, &got)
	if res.StatusCode != http.StatusOK || got.Idle != 24*60 || got.Max != 24*60 || got.Stay == nil || *got.Stay != 24 {
		t.Fatalf("one choice sets both values: %d %s", res.StatusCode, b)
	}
	if res, b := h.do("PUT", "/api/v1/settings/sign-in", map[string]int{"stay_hours": 5}, c, hdr); res.StatusCode != http.StatusBadRequest {
		t.Fatalf("a value that is not a choice: %d %s", res.StatusCode, b)
	}
	if res, b := h.do("PUT", "/api/v1/settings/sign-in", map[string]int{}, c, hdr); res.StatusCode != http.StatusBadRequest {
		t.Fatalf("nothing chosen: %d %s", res.StatusCode, b)
	}
	// Two values set apart: no single choice is in force.
	_, b = h.do("PUT", "/api/v1/settings/sign-in", map[string]int{"idle_minutes": 15, "max_age_minutes": 60 * 24}, c, hdr)
	got.Stay = nil
	_ = json.Unmarshal(b, &got)
	if got.Stay != nil {
		t.Fatalf("set apart is no choice: %s", b)
	}
}
