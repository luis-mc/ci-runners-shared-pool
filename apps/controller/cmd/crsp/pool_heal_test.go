package main

import (
	"bytes"
	"context"
	"errors"
	"log/slog"
	"strings"
	"testing"
	"time"
)

type fakeHealer struct {
	fixed bool
	err   error
	calls chan struct{}
}

func (f *fakeHealer) HealPersistentVolumes(context.Context) (bool, error) {
	f.calls <- struct{}{}
	return f.fixed, f.err
}

func healLog(t *testing.T, h *fakeHealer) string {
	t.Helper()
	var buf bytes.Buffer
	logger := slog.New(slog.NewTextHandler(&buf, &slog.HandlerOptions{Level: slog.LevelInfo}))
	ctx, cancel := context.WithCancel(context.Background())
	done := make(chan struct{})
	go func() { healPoolVolumes(ctx, logger, h, time.Hour); close(done) }()
	<-h.calls // the check at start
	cancel()
	<-done
	return buf.String()
}

// CRSP597: a repair is logged at Info, a stuck one at Warn.
func TestHealPoolVolumesLogsRepairAtInfoAndFailureAtWarn(t *testing.T) {
	if out := healLog(t, &fakeHealer{fixed: true, calls: make(chan struct{}, 4)}); !strings.Contains(out, "level=INFO") {
		t.Errorf("repair not at Info: %q", out)
	}
	if out := healLog(t, &fakeHealer{err: errors.New("chown failed"), calls: make(chan struct{}, 4)}); !strings.Contains(out, "level=WARN") {
		t.Errorf("failure not at Warn: %q", out)
	}
	if out := healLog(t, &fakeHealer{calls: make(chan struct{}, 4)}); out != "" {
		t.Errorf("healthy pool logged: %q", out)
	}
}
