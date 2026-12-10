package api

import (
	"context"
	"strings"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api/gen"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runners"
)

type linuxRunnersFake struct {
	RunnersService
	views []runners.View
}

func (f linuxRunnersFake) ListView(context.Context, runners.Filter) ([]runners.View, error) {
	return f.views, nil
}

func poolView(machine string, st runners.State) runners.View {
	return runners.View{Record: runners.Record{MachineID: machine, OS: "linux", Scope: runners.Scope{Kind: runners.ScopePool}}, State: st}
}

// CRSP795: a machine whose Linux pool runners are all failed says so in its row.
func TestMachineWithOnlyFailedLinuxRunnersHasAProblem(t *testing.T) {
	s := &server{opts: Options{Runners: linuxRunnersFake{views: []runners.View{
		poolView("m1", runners.Failed), poolView("m1", runners.Failed),
		poolView("m2", runners.Failed), poolView("m2", runners.Idle),
	}}}}
	items := []gen.Machine{{Id: "m1"}, {Id: "m2"}, {Id: "m3"}}
	s.enrichLinuxRunners(context.Background(), items)
	if items[0].Problem == nil || !strings.Contains(items[0].Problem.Reason, "all 2 Linux runners are failed") {
		t.Fatalf("m1 problem = %+v", items[0].Problem)
	}
	if items[1].Problem != nil || items[2].Problem != nil {
		t.Fatalf("a machine with a usable or no Linux runner got a problem: %+v %+v", items[1].Problem, items[2].Problem)
	}
}
