package github

import "testing"

func TestParseWorkflowRunEvent(t *testing.T) {
	body := []byte(`{"action":"requested","workflow_run":{"id":500,"run_number":777,"event":"pull_request","display_title":"Add dates (#4)","actor":{"login":"luis"}},"repository":{"full_name":"o/r"}}`)
	ev, err := ParseWorkflowRunEvent(body)
	if err != nil || ev.RunID != 500 || ev.Repository != "o/r" || ev.RunTitle != "Add dates (#4)" || ev.Actor != "luis" || ev.PullRequestTitle != "Add dates (#4)" || ev.RunNumber != 777 {
		t.Fatalf("%+v %v", ev, err)
	}
	push, _ := ParseWorkflowRunEvent([]byte(`{"workflow_run":{"id":1,"event":"push","display_title":"fix"},"repository":{"full_name":"o/r"}}`))
	if push.RunNumber != 0 || push.PullRequestTitle != "" || push.RunTitle != "fix" {
		t.Fatalf("a push run has no pull request title: %+v", push)
	}
	for _, bad := range []string{`{`, `{"workflow_run":{"id":0},"repository":{"full_name":"o/r"}}`, `{"workflow_run":{"id":1},"repository":{}}`} {
		if _, err := ParseWorkflowRunEvent([]byte(bad)); err == nil {
			t.Errorf("%s: want error", bad)
		}
	}
}
