package doctor

import "testing"

// The Checks tab names a check in words (LOOK493); an id without a curated name gets one made from the id.
func TestCheckNameIsCuratedOrMadeFromTheID(t *testing.T) {
	if got := CheckName("machine.online"); got != "Machine is online" {
		t.Fatalf("curated name: %q", got)
	}
	if got := CheckName("zzz.some_new.check"); got != "Some new check" {
		t.Fatalf("made name: %q", got)
	}
	if got := CheckName(""); got != "" {
		t.Fatalf("empty id: %q", got)
	}
}
