package github

import (
	"encoding/json"
	"errors"
)

// WorkflowRunEvent is the part of a workflow_run webhook that names a run in words (port P5): the title GitHub shows,
// the actor and, for a pull request run, the pull request title.
type WorkflowRunEvent struct {
	Action           string
	Repository       string // owner/name
	RunID            int64
	Event            string
	RunTitle         string
	Actor            string
	PullRequestTitle string
	RunNumber        int
}

// WorkflowRunEvents is implemented by an events receiver that wants the `workflow_run` webhook.
type WorkflowRunEvents interface {
	WorkflowRun(WorkflowRunEvent)
}

// ParseWorkflowRunEvent reads a workflow_run webhook body.
func ParseWorkflowRunEvent(body []byte) (WorkflowRunEvent, error) {
	var ev struct {
		Action      string `json:"action"`
		WorkflowRun struct {
			ID           int64  `json:"id"`
			RunNumber    int    `json:"run_number"`
			Event        string `json:"event"`
			DisplayTitle string `json:"display_title"`
			Actor        struct {
				Login string `json:"login"`
			} `json:"actor"`
		} `json:"workflow_run"`
		Repository struct {
			FullName string `json:"full_name"`
		} `json:"repository"`
	}
	if err := json.Unmarshal(body, &ev); err != nil {
		return WorkflowRunEvent{}, err
	}
	if ev.WorkflowRun.ID == 0 || ev.Repository.FullName == "" {
		return WorkflowRunEvent{}, errors.New("github: workflow_run event without run or repository")
	}
	out := WorkflowRunEvent{Action: ev.Action, Repository: ev.Repository.FullName, RunID: ev.WorkflowRun.ID,
		Event: ev.WorkflowRun.Event, RunTitle: ev.WorkflowRun.DisplayTitle, Actor: ev.WorkflowRun.Actor.Login,
		RunNumber: ev.WorkflowRun.RunNumber}
	if out.Event == "pull_request" || out.Event == "pull_request_target" {
		out.PullRequestTitle = out.RunTitle
	}
	return out, nil
}
