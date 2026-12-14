package runners

import "testing"

// CRSP815: a class name is a generic label (a job may ask for a size by class);
// another word is still refused.
func TestValidateLabelsAcceptsClassNames(t *testing.T) {
	got, err := ValidateLabels([]string{"self-hosted", "linux", "large"}, "", nil)
	if err != nil || len(got) != 3 {
		t.Fatalf("%v %v", got, err)
	}
	if _, err := ValidateLabels([]string{"self-hosted", "huge"}, "", nil); err == nil {
		t.Fatal("huge is not a class")
	}
	if _, err := ValidateLabels([]string{"Large"}, "", nil); err == nil {
		t.Fatal("labels are matched as written, lowercase")
	}
}
