package main

import (
	"context"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/insights"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runners"
)

func TestRunnerSlotsCountsOnlyRunnersThatCanTakeTheLabels(t *testing.T) {
	recs := []runners.Record{
		{Name: "a", Labels: []string{"self-hosted", "Linux"}, State: runners.Idle},
		{Name: "b", Labels: []string{"self-hosted", "linux", "x64"}, State: runners.Busy},
		{Name: "failed", Labels: []string{"self-hosted", "linux"}, State: runners.Failed},
		{Name: "hidden", Labels: []string{"self-hosted", "linux"}, State: runners.Idle, PoolRunnerID: "a"},
		{Name: "win", Labels: []string{"self-hosted", "windows"}, State: runners.Idle},
	}
	s := runnerSlots{load: func(context.Context) ([]runners.Record, error) { return recs, nil }}
	for _, c := range []struct {
		labels []string
		want   int
	}{
		{[]string{"self-hosted", "linux"}, 2},
		{[]string{"linux", "x64"}, 1},
		{[]string{"windows"}, 1},
		{[]string{"gpu"}, 0},
	} {
		got, err := s.SlotsFor(context.Background(), c.labels, insightsWindow())
		if err != nil || got != c.want {
			t.Errorf("SlotsFor(%v) = %d, %v; want %d", c.labels, got, err, c.want)
		}
	}
}

func insightsWindow() insights.Window { return insights.Window{} }
