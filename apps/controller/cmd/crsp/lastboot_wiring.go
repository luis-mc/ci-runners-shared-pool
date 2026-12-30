package main

import (
	"context"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/machinehealth"
)

// machineLastBoot reads the time a machine last started from its health report.
// With no health service, or no report, the boot is not known (CRSP853).
func machineLastBoot(h *machinehealth.Service) func(context.Context, string) (time.Time, bool) {
	if h == nil {
		return nil
	}
	return func(ctx context.Context, machineID string) (time.Time, bool) {
		v, err := h.View(ctx, machineID)
		if err != nil || !v.Reported {
			return time.Time{}, false
		}
		b := v.Report.GetBoot()
		if b == nil || !b.GetKnown() || b.GetLastBootUnixMs() <= 0 {
			return time.Time{}, false
		}
		return time.UnixMilli(b.GetLastBootUnixMs()), true
	}
}
