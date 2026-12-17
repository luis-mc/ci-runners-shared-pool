package scheduling

import (
	"strings"
	"testing"
	"time"
)

func TestJobTimeout(t *testing.T) {
	cases := []struct {
		name    string
		typical time.Duration
		want    time.Duration
		reason  string
	}{
		{"no history", 0, DefaultJobTimeout, "No earlier run"},
		{"short job gets the floor", 2 * time.Minute, MinJobTimeout, "at least 10 min"},
		{"three times typical", 20 * time.Minute, time.Hour, "three times that, 1 h"},
		{"long job gets the ceiling", 4 * time.Hour, MaxJobTimeout, "after 6 h"},
	}
	for _, c := range cases {
		got, why := JobTimeout(c.typical)
		if got != c.want || !strings.Contains(why, c.reason) {
			t.Errorf("%s: got %v %q, want %v containing %q", c.name, got, why, c.want, c.reason)
		}
	}
}

func TestOverflow(t *testing.T) {
	d := DefaultTiming
	if d.NoMachine != 3*time.Minute || d.Waited != 10*time.Minute {
		t.Fatalf("defaults moved: %+v", d)
	}
	if go1, _ := d.Overflow(0, 5*time.Minute); go1 {
		t.Error("5 min of waiting must stay")
	}
	if go1, w := d.Overflow(3*time.Minute, 0); !go1 || w != NoMachineUp {
		t.Errorf("3 min without a machine: %v %v", go1, w)
	}
	if go1, w := d.Overflow(0, 10*time.Minute); !go1 || w != WaitedTooLong {
		t.Errorf("10 min waited: %v %v", go1, w)
	}
	off := Timing{}
	if go1, _ := off.Overflow(time.Hour, time.Hour); go1 {
		t.Error("a timing with both triggers off never goes on")
	}
	if got := d.Reason(NoMachineUp, "Windows", 6*time.Minute); got != "No Windows machine has been up for 6 min." {
		t.Errorf("reason: %q", got)
	}
}

func TestHostedPrices(t *testing.T) {
	lin, _ := HostedPerMinute(Linux)
	mac, _ := HostedPerMinute(MacOS)
	if ratio := mac / lin; ratio < 9 || ratio > 11 {
		t.Errorf("a macOS minute should cost about ten Linux minutes, got %.1f", ratio)
	}
	if _, err := HostedPerMinute("plan9"); err == nil {
		t.Error("an unknown system must be refused")
	}
	if c, _ := HostedCost(Windows, 100); c < 0.999 || c > 1.001 {
		t.Errorf("100 Windows minutes: %v", c)
	}
	if m, _ := MinutesWithin(Linux, 0); m != -1 {
		t.Errorf("no limit: %v", m)
	}
	if m, _ := MinutesWithin(Linux, 6); m < 999 || m > 1001 {
		t.Errorf("$6 of Linux: %v", m)
	}
}
