package audit

import (
	"context"
	"strings"
	"testing"
)

func TestSentenceExamples(t *testing.T) {
	cases := []struct {
		name string
		in   WordsInput
		want string
	}{
		{"setting with old and new", WordsInput{Actor: "luis-mc", Action: "settings.pool.update", DetailJSON: `{"budget_cpu_pct":"50 -> 60"}`}, "luis-mc set CPU jobs may use to 60% (was 50%)"},
		{"two settings", WordsInput{Actor: "luis-mc", Action: "settings.update", DetailJSON: `{"auto_update":"false -> true","backup_time_local":"02:00 -> 04:15"}`}, "luis-mc set automatic updates to on (was off); backup time to 04:15 (was 02:00)"},
		{"unknown key is readable", WordsInput{Actor: "ana", Action: "settings.update", DetailJSON: `{"max_event_streams":"10 -> 60"}`}, "ana set max event streams to 60 (was 10)"},
		{"system is crsp", WordsInput{Actor: "system", Action: "job.reconciled", DetailJSON: `{"summary":"it had finished"}`}, "crsp corrected the state of a job: it had finished"},
		{"empty note drops its part", WordsInput{Actor: "luis-mc", Action: "machine.resume"}, "luis-mc resumed a machine"},
		{"machine row", WordsInput{Actor: "agent", Action: "machine.facts.change", DetailJSON: `{"summary":"GameRoomPC: Docker stopped"}`}, "GameRoomPC: Docker stopped"},
		{"refused", WordsInput{Actor: "luis-mc", Action: "settings.pool.update", DetailJSON: `{"summary":"budget_cpu_pct must be between 10 and 100"}`, Result: ResultRefused}, "luis-mc set budget_cpu_pct must be between 10 and 100 (refused)"},
		{"family", WordsInput{Actor: "agent", Action: "machine.agent_update.failed", DetailJSON: `{"summary":"1.2.3 disk full"}`}, "A machine reported its update: 1.2.3 disk full"},
		{"unknown action still reads", WordsInput{Actor: "ana", Action: "thing.made_up"}, "ana did thing made up"},
	}
	for _, c := range cases {
		if got := Sentence(c.in); got != c.want {
			t.Errorf("%s:\n got  %q\n want %q", c.name, got, c.want)
		}
	}
}

func TestEveryTemplateRendersWithAndWithoutANote(t *testing.T) {
	for _, a := range Actions() {
		for _, d := range []string{"", `{"summary":"a note"}`, `{"x":"1 -> 2"}`} {
			s := Sentence(WordsInput{Actor: "luis-mc", Action: a, TargetID: "t1", DetailJSON: d})
			if s == "" || strings.ContainsAny(s, "{}[]") {
				t.Errorf("%s with %q gives %q", a, d, s)
			}
		}
	}
}

func TestListGivesSentenceAndKindFilter(t *testing.T) {
	ctx := context.Background()
	l := New(open(t))
	must := func(err error) {
		t.Helper()
		if err != nil {
			t.Fatal(err)
		}
	}
	must(l.Record(ctx, Actor{Login: "luis-mc", Source: SourceWeb}, "settings.pool.update", Target{Type: "settings", ID: "pool"}, map[string]any{"budget_cpu_pct": "50 -> 60"}))
	must(l.Record(ctx, Actor{Login: "agent", Source: SourceAgent}, "machine.facts.change", Target{Type: "machine", ID: "m1"}, map[string]any{"summary": "GameRoomPC: Docker stopped"}))
	must(l.Record(ctx, System, "job.reconciled", Target{Type: "job", ID: "9"}, nil))

	all, err := l.List(ctx, Filter{})
	must(err)
	if len(all.Items) != 3 {
		t.Fatalf("no kind: %d rows", len(all.Items))
	}
	people, err := l.List(ctx, Filter{Kind: KindPerson})
	must(err)
	if len(people.Items) != 2 || people.Items[1].Sentence != "luis-mc set CPU jobs may use to 60% (was 50%)" || people.Items[1].Kind != KindPerson {
		t.Errorf("person rows: %+v", people.Items)
	}
	machines, err := l.List(ctx, Filter{Kind: KindMachine})
	must(err)
	if len(machines.Items) != 1 || machines.Items[0].Sentence != "GameRoomPC: Docker stopped" || machines.Items[0].Kind != KindMachine {
		t.Errorf("machine rows: %+v", machines.Items)
	}
	// IDs and codes stay in their own fields.
	if machines.Items[0].Action != "machine.facts.change" || machines.Items[0].TargetID != "m1" {
		t.Errorf("fields lost: %+v", machines.Items[0])
	}
	if _, err := l.List(ctx, Filter{Kind: "robot"}); err != ErrBadKind {
		t.Errorf("bad kind: %v", err)
	}
}
