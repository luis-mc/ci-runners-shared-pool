//go:build !windows

package load

import (
	"testing"
	"time"
)

// A program that ends at once but leaves a child holding its output pipes must not hold Run (CRSP665).
func TestOSProbeRunDoesNotWaitForAChildThatHoldsThePipes(t *testing.T) {
	oldLimit, oldWait := ProbeLimit, PipeWait
	ProbeLimit, PipeWait = 300*time.Millisecond, 200*time.Millisecond
	t.Cleanup(func() { ProbeLimit, PipeWait = oldLimit, oldWait })
	start := time.Now()
	res, ok := OSProbe{}.Run([]string{"sh", "-c", "sleep 30 & sleep 30"})
	if took := time.Since(start); took > 3*time.Second {
		t.Fatalf("Run took %s; it must end near the limit", took)
	}
	if ok {
		t.Fatalf("a program killed at the limit is not ok, got %+v", res)
	}
}

func TestOSProbeRunReadsAnExitCode(t *testing.T) {
	res, ok := OSProbe{}.Run([]string{"sh", "-c", "echo hi; exit 3"})
	if !ok || res.Code != 3 || res.Out != "hi\n" {
		t.Fatalf("got %+v ok=%v", res, ok)
	}
}

// CRSP829: a program that hangs is "timed out" (it exists, it is silent); one that is not there is absent.
func TestOSProbeTellsSilentFromAbsent(t *testing.T) {
	res, ok := OSProbe{}.RunLimit([]string{"sh", "-c", "sleep 30"}, 200*time.Millisecond)
	if ok || !res.TimedOut || res.Absent(ok) {
		t.Fatalf("a silent program: %+v ok=%v", res, ok)
	}
	res, ok = OSProbe{}.Run([]string{"crsp-no-such-program-829"})
	if ok || res.TimedOut || !res.Absent(ok) {
		t.Fatalf("an absent program: %+v ok=%v", res, ok)
	}
}
