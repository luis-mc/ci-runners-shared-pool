package backend

import (
	"errors"
	"strings"
	"testing"
)

func TestStartErrorRoundTrip(t *testing.T) {
	code := 126
	e := &StartError{Summary: "start: the runner did not stay up", LogTail: "./run.sh: Permission denied\nsecond", ExitCode: &code}
	sum, tail, exit := SplitStartError(e.Error())
	if sum != e.Summary || tail != e.LogTail || exit == nil || *exit != 126 {
		t.Fatalf("got %q %q %v", sum, tail, exit)
	}
	var target *StartError
	if !errors.As(error(e), &target) {
		t.Fatal("not a StartError")
	}
}

func TestSplitStartErrorPlainTextIsSummary(t *testing.T) {
	sum, tail, exit := SplitStartError("prepare failed (exit 1): disk full")
	if sum != "prepare failed (exit 1): disk full" || tail != "" || exit != nil {
		t.Fatalf("got %q %q %v", sum, tail, exit)
	}
}

func TestStartErrorWithoutEvidenceIsTheSummary(t *testing.T) {
	if got := (&StartError{Summary: "x"}).Error(); got != "x" {
		t.Fatal(got)
	}
}

func TestLastLines(t *testing.T) {
	var b strings.Builder
	for i := 0; i < 100; i++ {
		b.WriteString("l\n")
	}
	if got := LastLines(b.String(), LogTailLines); strings.Count(got, "\n") != LogTailLines-1 {
		t.Fatalf("lines = %d", strings.Count(got, "\n")+1)
	}
	if LastLines("\n\n", 3) != "" {
		t.Fatal("empty")
	}
}
