package checks

import (
	"context"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/doctor"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/logs"
)

func TestLogStoreCheckSaw(t *testing.T) {
	got := LogStoreCheck(func() logs.Stats { return logs.Stats{Failures: 2, Dropped: 40, LastError: "disk full"} }).Run(context.Background(), doctor.Env{})
	if len(got) != 1 || got[0].Severity != doctor.Warn {
		t.Fatalf("%+v", got)
	}
	wantSaw(t, got...)
}
