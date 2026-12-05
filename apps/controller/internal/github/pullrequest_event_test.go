package github

import (
	"testing"
)

type prEvents struct {
	recEvents
	prs []PullRequestEvent
}

func (p *prEvents) PullRequest(e PullRequestEvent) { p.prs = append(p.prs, e) }

const mergedBody = `{"action":"closed","number":7,"pull_request":{"html_url":"https://github.example/o/r/pull/7","state":"closed","merged":true,"head":{"ref":"crsp/per-job-runs-on"}},"repository":{"full_name":"o/r"}}`

func TestParsePullRequestEvent(t *testing.T) { // CRSP607
	ev, err := ParsePullRequestEvent([]byte(mergedBody))
	if err != nil || ev.Repository != "o/r" || ev.Number != 7 || !ev.Closed || !ev.Merged || ev.Branch != "crsp/per-job-runs-on" || ev.Action != "closed" {
		t.Fatalf("%+v %v", ev, err)
	}
	if _, err := ParsePullRequestEvent([]byte(`{"action":"opened"}`)); err == nil {
		t.Error("a body without repository and number must fail")
	}
}

func TestWebhookDeliversPullRequest(t *testing.T) { // CRSP607
	h, _, secret := newHook(t)
	ev := &prEvents{}
	h.Events = ev
	if c := deliver(h, secret, []byte(mergedBody), "", "p1", "pull_request"); c != 200 || len(ev.prs) != 1 || ev.prs[0].Number != 7 {
		t.Fatalf("%d %+v", c, ev.prs)
	}
	if c := deliver(h, secret, []byte("{nope"), "", "p2", "pull_request"); c != 400 {
		t.Errorf("unreadable: %d", c)
	}
	// A receiver that does not want the event still answers 200.
	h2, rec, secret2 := newHook(t)
	if c := deliver(h2, secret2, []byte(mergedBody), "", "p3", "pull_request"); c != 200 || len(rec.jobs) != 0 {
		t.Errorf("plain receiver: %d", c)
	}
}
