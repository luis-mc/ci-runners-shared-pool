package overview

import (
	"context"
	"encoding/json"
	"errors"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api/gen"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runners"
)

type recSrc struct {
	src
	recs []runners.Record
	err  error
}

func (r *recSrc) RunnerRecords(context.Context) ([]runners.Record, error) { return r.recs, r.err }

func queuedJob(id int64, labels ...string) gen.Job {
	free := gen.WaitReasonFreeSlot
	return gen.Job{Id: id, State: gen.JobStateQueued, Labels: labels, WaitReason: &free}
}

// CRSP704: the stream snapshot says why a job cannot be placed, as GET /overview does.
func TestSnapshotMarksJobNoRunnerFits(t *testing.T) {
	s := &recSrc{
		src:  src{queued: []gen.Job{queuedJob(1, "self-hosted", "linux", "pool-main"), queuedJob(2, "self-hosted", "linux")}},
		recs: []runners.Record{{ID: "r1", OS: "linux", Arch: "x64", Labels: []string{"pool-other"}}},
	}
	b, err := (&Service{Source: s}).Snapshot(context.Background())
	if err != nil {
		t.Fatal(err)
	}
	var o gen.Overview
	if err := json.Unmarshal(b, &o); err != nil {
		t.Fatal(err)
	}
	q := *o.Queued
	if q[0].WaitReason == nil || *q[0].WaitReason != gen.WaitReasonNoRunnerWithLabels || q[0].WaitText == nil || *q[0].WaitText != "pool-main" {
		t.Fatalf("job 1 not marked: %+v", q[0])
	}
	if *q[1].WaitReason != gen.WaitReasonFreeSlot {
		t.Fatalf("job 2 has a runner, reason %v", *q[1].WaitReason)
	}
	w := *o.Waiting
	if w[0].Reason != gen.WaitReasonNoRunnerWithLabels || w[1].Reason != gen.WaitReasonFreeSlot {
		t.Fatalf("waiting list reasons %v, %v", w[0].Reason, w[1].Reason)
	}
}

func TestSnapshotKeepsJobsWhenRunnersNotRead(t *testing.T) {
	s := &recSrc{src: src{queued: []gen.Job{queuedJob(1, "pool-main")}}, err: errors.New("down")}
	o, err := (&Service{Source: s}).Get(context.Background())
	if err != nil {
		t.Fatal(err)
	}
	if r := (*o.Queued)[0].WaitReason; r == nil || *r != gen.WaitReasonFreeSlot {
		t.Fatalf("reason changed to %v", r)
	}
}
