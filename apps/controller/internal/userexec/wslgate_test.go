package userexec

import (
	"sync/atomic"
	"testing"
	"time"
)

func reset(t *testing.T) {
	t.Helper()
	ResetGate()
	oldStart, oldMax, oldNow := BackoffStart, BackoffMax, Now
	t.Cleanup(func() { BackoffStart, BackoffMax, Now = oldStart, oldMax, oldNow; ResetGate() })
}

// CRSP857: a fake slow probe. While the first wsl.exe is running (even after the caller gave up) no second starts.
func TestGuardSingleFlightWhileAProbeIsStuck(t *testing.T) {
	reset(t)
	var started atomic.Int32
	release := make(chan struct{})
	slow := func() bool { started.Add(1); <-release; return true }
	blocked, abandoned := Guard("wsl", true, 50*time.Millisecond, slow)
	if blocked || !abandoned {
		t.Fatalf("first call: blocked=%v abandoned=%v", blocked, abandoned)
	}
	for i := 0; i < 6; i++ {
		if b, _ := Guard("wsl.exe", false, time.Second, slow); !b {
			t.Fatalf("call %d was not blocked while the first still runs (even an explicit fix)", i)
		}
	}
	if !WSLWaiting() {
		t.Fatal("WSLWaiting must be true")
	}
	close(release)
	deadline := time.Now().Add(2 * time.Second)
	for started.Load() == 1 && time.Now().Before(deadline) {
		time.Sleep(10 * time.Millisecond)
		gate.mu.Lock()
		r := gate.running
		gate.mu.Unlock()
		if !r {
			break
		}
	}
	if n := started.Load(); n != 1 {
		t.Fatalf("started %d probes, want 1", n)
	}
}

// CRSP857: back-off doubles to the cap; an explicit fix is not held by it; a good answer clears it.
func TestGuardBackoffDoublesAndResets(t *testing.T) {
	reset(t)
	now := time.Now()
	Now = func() time.Time { return now }
	BackoffStart, BackoffMax = time.Minute, 3*time.Minute
	silent := func() bool { return true }
	ok := func() bool { return false }
	if b, a := Guard("wsl", true, time.Second, silent); b || a {
		t.Fatalf("first: %v %v", b, a)
	}
	now = now.Add(59 * time.Second)
	if b, _ := Guard("wsl", true, time.Second, ok); !b {
		t.Fatal("inside 1 min back-off must block")
	}
	if b, _ := Guard("wsl", false, time.Second, ok); b {
		t.Fatal("an explicit fix is not held by the back-off")
	}
	// that good answer cleared it
	if b, _ := Guard("wsl", true, time.Second, silent); b {
		t.Fatal("cleared back-off must let a probe run")
	}
	now = now.Add(61 * time.Second)
	if b, _ := Guard("wsl", true, time.Second, silent); b { // 2nd silence in a row after reset: 1 min again then 2 min
		t.Fatal("after 1 min the probe runs")
	}
	now = now.Add(90 * time.Second)
	if b, _ := Guard("wsl", true, time.Second, ok); !b {
		t.Fatal("second silence doubles to 2 min")
	}
	now = now.Add(time.Hour)
	Guard("wsl", true, time.Second, silent)
	Guard("wsl", true, time.Second, silent)
	Guard("wsl", true, time.Second, silent)
	Guard("wsl", true, time.Second, silent)
	if d := gate.until.Sub(now); d > 3*time.Minute {
		t.Fatalf("back-off %s above the cap", d)
	}
}

func TestGuardLeavesOtherProgramsAlone(t *testing.T) {
	reset(t)
	Guard("wsl", true, time.Second, func() bool { return true })
	ran := false
	if b, a := Guard("docker", true, time.Second, func() bool { ran = true; return false }); b || a || !ran {
		t.Fatalf("docker: %v %v ran=%v", b, a, ran)
	}
}
