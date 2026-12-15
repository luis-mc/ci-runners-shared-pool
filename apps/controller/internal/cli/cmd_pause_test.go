package cli

import (
	"strings"
	"testing"
)

func TestRunnerPauseAndResume(t *testing.T) {
	f := newFixture(t)
	f.machines(machineJSON("build-01", "active", true))
	busy := runnerJSON("linux-03", "m_build-01", jobJSON(7, "luis-mc/app", "test", "running"))
	f.reply("GET /api/v1/runners", 200, map[string]any{"items": []any{busy}})
	paused := runnerJSON("linux-03", "m_build-01", nil)
	paused["state"] = "paused"
	f.reply("POST /api/v1/runners/r_linux-03/pause", 200, paused)
	f.reply("POST /api/v1/runners/r_linux-03/resume", 200, runnerJSON("linux-03", "m_build-01", nil))

	code, _, e := f.run("runner", "pause", "linux-03")
	if code != 0 || !f.called("POST /api/v1/runners/r_linux-03/pause") || !strings.Contains(e, "running job luis-mc/app ci.yml test finishes") {
		t.Fatalf("%d %q %v", code, e, f.calls)
	}
	code, out, _ := f.run("runner", "pause", "linux-03", "--json")
	if code != 0 || !strings.Contains(out, `"paused"`) {
		t.Fatalf("json: %d %q", code, out)
	}
	code, _, e = f.run("runner", "resume", "linux-03")
	if code != 0 || !f.called("POST /api/v1/runners/r_linux-03/resume") || !strings.Contains(e, "takes jobs again") {
		t.Fatalf("%d %q", code, e)
	}
	if code, _, _ := f.run("runner", "pause"); code != ExitUsage {
		t.Fatalf("usage: %d", code)
	}
	if code, _, _ := f.run("runner", "resume", "nope"); code != ExitNotFound {
		t.Fatalf("not found: %d", code)
	}
}

func TestMachinePauseIsDrainAndListsPaused(t *testing.T) {
	f := newFixture(t)
	f.machines(machineJSON("build-01", "active", true))
	f.reply("POST /api/v1/machines/m_build-01/drain", 202, change("done"))
	code, _, e := f.run("machine", "pause", "build-01", "--yes")
	if code != 0 || !f.called("POST /api/v1/machines/m_build-01/drain") || !strings.Contains(e, "paused") {
		t.Fatalf("%d %q %v", code, e, f.calls)
	}
	f2 := newFixture(t)
	f2.machines(machineJSON("build-01", "drained", true))
	if code, out, _ := f2.run("machine", "list"); code != 0 || !strings.Contains(out, "paused") || strings.Contains(out, "drained") {
		t.Fatalf("%d %q", code, out)
	}
}

func TestControllerMachineCanBePausedAndRemovedLikeAnyOther(t *testing.T) {
	for _, tc := range []struct{ verb, call, past string }{
		{"pause", "POST /api/v1/machines/m_hub/drain", "paused"},
		{"drain", "POST /api/v1/machines/m_hub/drain", "paused"},
		{"remove", "DELETE /api/v1/machines/m_hub", "removed"},
	} {
		f := newFixture(t)
		m := machineJSON("hub", "active", true)
		m["is_controller"] = true
		f.machines(m)
		f.reply(tc.call, 202, change("done"))
		code, _, e := f.run("machine", tc.verb, "hub", "--yes")
		if code != 0 || !f.called(tc.call) || strings.Contains(e, "the machine the controller runs on") || !strings.Contains(e, tc.past) {
			t.Fatalf("%s: %d %q %v", tc.verb, code, e, f.calls)
		}
	}
}

func TestMachineRemoveWaitsAndNamesJobs(t *testing.T) {
	f := newFixture(t)
	job := jobJSON(7, "luis-mc/app", "test", "running")
	f.machines(machineJSON("build-01", "active", true, job))
	f.reply("DELETE /api/v1/machines/m_build-01", 202, change("waiting", job))
	f.reply("GET /api/v1/machines/m_build-01/changes/c1", 200, change("done"))
	code, _, e := f.run("machine", "remove", "build-01", "--yes")
	if code != 0 || !strings.Contains(e, "waits for running job: luis-mc/app ci.yml test") || !strings.Contains(e, "Waiting for 1 jobs to end") || !strings.Contains(e, "removed") {
		t.Fatalf("%d %q", code, e)
	}
}
