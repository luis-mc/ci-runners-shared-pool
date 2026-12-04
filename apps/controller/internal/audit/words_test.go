package audit

import (
	"context"
	"strings"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/machines"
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
	if len(people.Items) != 1 || people.Items[0].Sentence != "luis-mc set CPU jobs may use to 60% (was 50%)" || people.Items[0].Kind != KindPerson {
		t.Errorf("person rows: %+v", people.Items)
	}
	machines, err := l.List(ctx, Filter{Kind: KindMachine})
	must(err)
	// D196: an agent's report and crsp's own work (system) are both machine reports.
	if len(machines.Items) != 2 || machines.Items[0].Kind != KindMachine || machines.Items[1].Sentence != "GameRoomPC: Docker stopped" || machines.Items[1].Kind != KindMachine {
		t.Errorf("machine rows: %+v", machines.Items)
	}
	if machines.Items[0].Action != "job.reconciled" || machines.Items[0].Source != SourceSystem {
		t.Errorf("system row is not a machine report: %+v", machines.Items[0])
	}
	// IDs and codes stay in their own fields.
	if machines.Items[1].Action != "machine.facts.change" || machines.Items[1].TargetID != "m1" {
		t.Errorf("fields lost: %+v", machines.Items[1])
	}
	if _, err := l.List(ctx, Filter{Kind: "robot"}); err != ErrBadKind {
		t.Errorf("bad kind: %v", err)
	}
}

func TestKindOfSource(t *testing.T) {
	for src, want := range map[string]string{
		SourceWeb: KindPerson, SourceCLI: KindPerson, SourceTray: KindPerson, SourceAPI: KindPerson,
		SourceAgent: KindMachine, SourceSystem: KindMachine,
	} {
		if got := KindOf(src); got != want {
			t.Errorf("KindOf(%q) = %q, want %q", src, got, want)
		}
	}
}

func TestSentenceNamesTheMachine(t *testing.T) {
	cases := []struct {
		name string
		in   WordsInput
		want string
	}{
		{"current name", WordsInput{Actor: "luis-mc", Action: "machine.pause", TargetType: "machine", TargetID: "m1", MachineName: "GameRoomPC"}, "luis-mc paused GameRoomPC"},
		{"agent actor", WordsInput{Actor: "agent", Action: "machine.join", TargetType: "machine", TargetID: "m1", MachineName: "GameRoomPC"}, "GameRoomPC joined the pool"},
		{"falls back to the id", WordsInput{Actor: "luis-mc", Action: "machine.resume", TargetType: "machine", TargetID: "m9"}, "luis-mc resumed m9"},
		{"rename keeps the new name once", WordsInput{Actor: "luis-mc", Action: "machine.rename", TargetType: "machine", TargetID: "m1", MachineName: "Lab", DetailJSON: `{"summary":"Lab"}`}, "luis-mc renamed a machine to Lab"},
		{"not a machine target", WordsInput{Actor: "luis-mc", Action: "machine.resume", TargetType: "runner", TargetID: "r1"}, "luis-mc resumed a machine"},
	}
	for _, c := range cases {
		if got := Sentence(c.in); got != c.want {
			t.Errorf("%s: got %q, want %q", c.name, got, c.want)
		}
	}
}

// D197: the name is read when the page is read, never stored. A renamed machine
// shows its new name on old rows; a removed machine keeps its last known name; an
// id that was never a machine shows the id.
func TestListResolvesMachineNamesAtReadTime(t *testing.T) {
	ctx := context.Background()
	db := open(t)
	l := New(db)
	person := Actor{Login: "luis-mc", Source: SourceWeb}
	for _, id := range []string{"m1", "m2", "m3"} {
		if err := l.Record(ctx, person, "machine.pause", Target{Type: "machine", ID: id}, nil); err != nil {
			t.Fatal(err)
		}
	}
	p := db.MachinePersister()
	save := func(m machines.Machine) {
		t.Helper()
		if err := p.SaveMachine(ctx, m); err != nil {
			t.Fatal(err)
		}
	}
	save(machines.Machine{ID: "m1", Name: "OldName"})
	save(machines.Machine{ID: "m2", Name: "GoneBox"})
	check := func(want1, want2, want3 string) {
		t.Helper()
		page, err := l.List(ctx, Filter{})
		if err != nil {
			t.Fatal(err)
		}
		got := map[string]string{}
		for _, e := range page.Items {
			got[e.TargetID] = e.Sentence
		}
		for id, want := range map[string]string{"m1": want1, "m2": want2, "m3": want3} {
			if got[id] != want {
				t.Errorf("%s: got %q, want %q", id, got[id], want)
			}
		}
	}
	check("luis-mc paused OldName", "luis-mc paused GoneBox", "luis-mc paused m3")
	save(machines.Machine{ID: "m1", Name: "NewName"})
	save(machines.Machine{ID: "m2", Name: "GoneBox", RemovedAt: time.Now()})
	check("luis-mc paused NewName", "luis-mc paused GoneBox", "luis-mc paused m3")
}
