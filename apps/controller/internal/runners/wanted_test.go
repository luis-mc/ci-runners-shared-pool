package runners

import (
	"context"
	"reflect"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/github"
)

// CRSP802: crsp tells the pool which runners it lists; the others never start.

func TestWantedNamesAreTheRecordsAndTheirRegistrationFoldersNotTheOrphans(t *testing.T) {
	recs := []Record{
		{Name: "gameroompc-pool-1", MachineID: "m1"},
		{Name: "gameroompc-pool-2", MachineID: "m1"},
		{Name: "other-pool-9", MachineID: "m2"},
	}
	found := []backend.Found{
		{Name: "gameroompc-pool-1-r1298239042"}, {Name: "gameroompc-pool-1-r452891552"},
		{Name: "gameroompc-pool-2-r1298239042"}, {Name: "gameroompc-pool-2-g-acme"},
		{Name: "gameroompc-pool-4-r1298239042"}, {Name: "gameroompc-pool-4-r747857455"}, // not in crsp's list
		{Name: "other-pool-9-r1"}, // another machine's record
		{Name: "gameroompc-pool-2"},
	}
	got := wantedNames("m1", found, recs)
	want := []string{"gameroompc-pool-1-r1298239042", "gameroompc-pool-1-r452891552", "gameroompc-pool-2-r1298239042", "gameroompc-pool-2-g-acme", "gameroompc-pool-2"}
	if !reflect.DeepEqual(got, want) {
		t.Fatalf("got %v\nwant %v", got, want)
	}
}

func TestTellWantedSendsNothingWhenNoRecordOwnsAService(t *testing.T) {
	var sent [][]string
	s := &Service{SyncWanted: func(_ context.Context, id string, names []string) error {
		sent = append(sent, append([]string{id}, names...))
		return nil
	}}
	s.tellWanted(context.Background(), "m1", []backend.Found{{Name: "x-r1"}}, nil)
	if len(sent) != 0 {
		t.Fatalf("a look with no records never stops a pool: %v", sent)
	}
	s.tellWanted(context.Background(), "m1", []backend.Found{{Name: "p-r1"}, {Name: "q-r1"}}, []Record{{Name: "p", MachineID: "m1"}})
	if len(sent) != 1 || !reflect.DeepEqual(sent[0], []string{"m1", "p-r1"}) {
		t.Fatalf("sent %v", sent)
	}
	(&Service{}).tellWanted(context.Background(), "m1", nil, nil) // no hook: nothing happens
}

func TestTruthShowsTheListenerProblemUnlessGitHubSaysOnline(t *testing.T) {
	why := "its listener could not connect to GitHub for 5 minutes: 401 Unauthorized"
	svc := &backend.Found{Running: false, Problem: why}
	got, reason := Truth(Record{State: Idle}, Facts{GitHubKnown: true, ServiceKnown: true, Service: svc})
	if got != Offline || reason != why {
		t.Fatalf("%s (%s)", got, reason)
	}
	on := &github.Runner{Name: "a", Status: "online"}
	got, _ = Truth(Record{State: Idle}, Facts{GitHubKnown: true, GitHub: on, ServiceKnown: true, Service: &backend.Found{Running: true, Problem: why}})
	if got != Idle {
		t.Fatalf("a runner GitHub lists as online is idle, got %s", got)
	}
}
