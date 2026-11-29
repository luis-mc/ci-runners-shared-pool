package demand

import (
	"bytes"
	"context"
	"log/slog"
	"strings"
	"testing"
	"time"
)

// CRSP422: a job that asks for two labels no container runner offers got a
// different one named on each call, because Match read a map. Now it is the
// same on every call.
func TestMatchNamesTheSameLabelEveryTime(t *testing.T) {
	labels := []string{"self-hosted", "linux", "repo-comics-organizer", "pool-main"}
	_, first := Match(labels, "x64", "crsp-home")
	if first != "label pool-main is not offered by a container runner" {
		t.Fatalf("first reason %q", first)
	}
	for i := 0; i < 200; i++ {
		if _, why := Match(labels, "x64", "crsp-home"); why != first {
			t.Fatalf("call %d gave %q, then %q", i, first, why)
		}
	}
}

// CRSP422: a waiting job is logged when it starts to wait, not on every tick;
// one summary line comes after waitSummaryEvery; a new reason is logged at once.
func TestWaitingJobIsLoggedOnceNotEveryTick(t *testing.T) {
	var buf bytes.Buffer
	l, _, now := newLoop(2)
	l.Logger = slog.New(slog.NewTextHandler(&buf, nil))
	ctx := context.Background()
	l.Observe(ctx, queued(7, "self-hosted", "linux", "repo-comics-organizer", "pool-main"))
	for i := 0; i < 100; i++ { // 100 ticks of 5 s
		l.Dispatch(ctx)
		*now = now.Add(5 * time.Second)
	}
	if n := strings.Count(buf.String(), "queued job waits"); n != 1 {
		t.Fatalf("%d lines in 500 s:\n%s", n, buf.String())
	}
	*now = now.Add(waitSummaryEvery)
	l.Dispatch(ctx)
	l.Dispatch(ctx)
	if n := strings.Count(buf.String(), "queued job still waits"); n != 1 {
		t.Fatalf("%d summary lines:\n%s", n, buf.String())
	}
	if n := strings.Count(buf.String(), "queued job waits"); n != 1 {
		t.Fatalf("%d first lines:\n%s", n, buf.String())
	}
}

// Two machines give two reasons; the job logs one, the same on every tick.
func TestWaitingJobWithTwoMachinesLogsOneReason(t *testing.T) {
	var buf bytes.Buffer
	l, fr, now := newLoop(1)
	l.Logger = slog.New(slog.NewTextHandler(&buf, nil))
	l.Env.(*fakeEnv).hosts = []Host{{MachineID: "m2", Arch: "x64", Slots: 1}, {MachineID: "m1", Arch: "x64", Slots: 1}}
	fr.running = map[string]int{"m1": 1, "m2": 1}
	ctx := context.Background()
	l.Observe(ctx, queued(9, linuxLabels...))
	for i := 0; i < 20; i++ {
		l.Dispatch(ctx)
		*now = now.Add(5 * time.Second)
	}
	if n := strings.Count(buf.String(), "queued job waits"); n != 1 {
		t.Fatalf("%d lines:\n%s", n, buf.String())
	}
}
