package repos

import "testing"

// R5.205 (CRSP652): the rule "A database for each job" is off by default, turns
// on and off with an update, and an update that leaves it out keeps it.
func TestJobDatabaseRule(t *testing.T) {
	p := DefaultPolicy()
	if p.JobDatabase {
		t.Fatal("the rule is off by default")
	}
	on, off := true, false
	p, err := PolicyUpdate{JobDatabase: &on}.Apply(p)
	if err != nil || !p.JobDatabase {
		t.Fatalf("on: %+v %v", p, err)
	}
	if p, err = (PolicyUpdate{}).Apply(p); err != nil || !p.JobDatabase {
		t.Fatalf("an update without the rule keeps it: %+v %v", p, err)
	}
	if got := describePolicy(DefaultPolicy(), p); got != "database for each job false to true" {
		t.Fatalf("audit text %q", got)
	}
	if p, err = (PolicyUpdate{JobDatabase: &off}).Apply(p); err != nil || p.JobDatabase {
		t.Fatalf("off: %+v %v", p, err)
	}
}
