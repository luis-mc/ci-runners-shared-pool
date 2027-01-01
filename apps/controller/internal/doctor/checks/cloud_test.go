package checks

import (
	"context"
	"errors"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/doctor"
)

type cloudStub struct {
	st  CloudStatus
	err error
}

func (c cloudStub) CloudStatus(context.Context) (CloudStatus, error) { return c.st, c.err }

var cloudNow = time.Date(2027, 1, 1, 12, 0, 0, 0, time.UTC)

func runCloud(t *testing.T, st CloudStatus, err error) map[string][]doctor.Finding {
	t.Helper()
	out := map[string][]doctor.Finding{}
	for _, c := range CloudChecks(cloudStub{st, err}, func() time.Time { return cloudNow }) {
		out[c.ID()] = c.Run(context.Background(), doctor.Env{})
	}
	return out
}

func TestCloudChecksGiveNoRowWhileAWSIsNotConnected(t *testing.T) {
	for id, fs := range runCloud(t, CloudStatus{}, nil) {
		if len(fs) != 0 {
			t.Errorf("%s: %v", id, fs)
		}
	}
}

func TestCloudConnectionRow(t *testing.T) {
	for name, tc := range map[string]struct {
		st   CloudStatus
		want doctor.Severity
	}{
		"ok":       {CloudStatus{Connected: true}, doctor.OK},
		"expiring": {CloudStatus{Connected: true, Expiring: true}, doctor.Warn},
		"failed":   {CloudStatus{Connected: true, Failed: true, Reason: "the role is missing"}, doctor.Fail},
	} {
		got := runCloud(t, tc.st, nil)["cloud.connection"]
		if len(got) != 1 || got[0].Severity != tc.want {
			t.Errorf("%s: %v", name, got)
		}
	}
}

func TestCloudCostRowWarnsAtEightyPercentAndFailsAtTheLimit(t *testing.T) {
	for name, tc := range map[string]struct {
		spent float64
		want  doctor.Severity
	}{"under": {5, doctor.OK}, "eighty": {16, doctor.Warn}, "limit": {20, doctor.Fail}} {
		got := runCloud(t, CloudStatus{Connected: true, SpentUSD: tc.spent, LimitUSD: 20}, nil)["cloud.cost"]
		if len(got) != 1 || got[0].Severity != tc.want || got[0].Saw == "" {
			t.Errorf("%s: %v", name, got)
		}
	}
}

func TestCloudJoinedRow(t *testing.T) {
	st := CloudStatus{Connected: true, Machines: []CloudMachineStatus{
		{ID: "a", Name: "joined", Running: true, Joined: true, Since: cloudNow.Add(-time.Hour)},
		{ID: "b", Name: "late", Running: true, Since: cloudNow.Add(-time.Hour)},
		{ID: "c", Name: "new", Running: true, Since: cloudNow.Add(-time.Minute)},
		{ID: "d", Name: "ended"},
	}}
	got := runCloud(t, st, nil)["cloud.joined"]
	if len(got) != 3 || got[0].Severity != doctor.OK || got[1].Severity != doctor.Warn || got[2].Severity != doctor.Skip {
		t.Fatalf("%+v", got)
	}
}

func TestCloudChecksSkipWhenTheStatusCannotBeRead(t *testing.T) {
	for id, fs := range runCloud(t, CloudStatus{}, errors.New("store locked")) {
		if len(fs) != 1 || fs[0].Severity != doctor.Skip {
			t.Errorf("%s: %v", id, fs)
		}
	}
}
