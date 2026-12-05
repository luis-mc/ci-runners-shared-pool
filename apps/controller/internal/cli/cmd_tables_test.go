package cli

import (
	"net/http"
	"strings"
	"testing"
)

// CRSP667: list tables tell the truth and stay readable.

func tableFixture(t *testing.T) *fixture {
	f := newFixture(t)
	f.machines(machineJSON("GameRoomPC", "active", true))
	var items []any
	for _, n := range []string{"gameroompc-persistent-1", "gameroompc-persistent-2", "gameroompc-ephemeral-1", "gameroompc-ephemeral-2"} {
		r := runnerJSON(n, "m_GameRoomPC", nil)
		r["kind"] = "persistent"
		r["labels"] = []string{"self-hosted", "crsp-home", "linux", "x64"}
		items = append(items, r)
	}
	items[1].(map[string]any)["state"] = "offline"
	items[1].(map[string]any)["reason"] = "GitHub reports the runner offline. Its service may be stopped."
	items[2].(map[string]any)["state"] = "failed"
	items[2].(map[string]any)["failed_reason"] = "The clean-up after the job failed."
	f.reply("GET /api/v1/runners", 200, map[string]any{"items": items})
	return f
}

func TestRunnerListNameNeverCutAndStateShown(t *testing.T) {
	for _, tc := range []struct {
		name  string
		width int
	}{{"piped", 0}, {"tty 80", 80}, {"tty 200", 200}} {
		t.Run(tc.name, func(t *testing.T) {
			f := tableFixture(t)
			f.termWidth = tc.width
			code, out, _ := f.run("runner", "list")
			if code != 0 {
				t.Fatalf("%d %q", code, out)
			}
			for _, n := range []string{"gameroompc-persistent-1", "gameroompc-persistent-2", "gameroompc-ephemeral-1", "gameroompc-ephemeral-2"} {
				if !strings.Contains(out, n) {
					t.Errorf("%s: name %s was cut:\n%s", tc.name, n, out)
				}
			}
			if !strings.Contains(out, "STATE") || !strings.Contains(out, "offline") || !strings.Contains(out, "failed") || !strings.Contains(out, "idle") {
				t.Errorf("%s: STATE missing:\n%s", tc.name, out)
			}
			if !strings.Contains(out, "REASON") || !strings.Contains(out, "The clean-up after the job failed.") {
				t.Errorf("%s: reason missing:\n%s", tc.name, out)
			}
			if tc.width == 0 || tc.width >= 200 {
				if strings.Contains(out, "…") {
					t.Errorf("%s: nothing may be cut here:\n%s", tc.name, out)
				}
				if !strings.Contains(out, "self-hosted,crsp-home,linux,x64") || !strings.Contains(out, "GameRoomPC") {
					t.Errorf("%s: machine or labels cut:\n%s", tc.name, out)
				}
			}
		})
	}
}

func TestPoolAndSettingsWithoutVerbShowValues(t *testing.T) {
	f := newFixture(t)
	f.handle("GET /api/v1/pool/name", func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, 200, map[string]any{"name": "crsp-home", "source": "default", "env_override": false})
	})
	f.handle("GET /api/v1/settings/public-repositories", func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, 200, map[string]any{"enabled": false, "public_on_pool": 0})
	})
	for _, c := range []struct {
		args []string
		want string
	}{
		{[]string{"pool"}, "crsp-home (default)"}, {[]string{"pool", "show"}, "crsp-home (default)"},
		{[]string{"settings"}, "Public repositories: off"}, {[]string{"settings", "show"}, "Public repositories: off"},
	} {
		if code, out, e := f.run(c.args...); code != 0 || !strings.Contains(out, c.want) {
			t.Errorf("%v: %d %q %q", c.args, code, out, e)
		}
	}
	if code, _, _ := f.run("pool", "nonsense"); code != ExitUsage {
		t.Errorf("an unknown verb is still a usage error: %d", code)
	}
}

// CRSP667: the doctor prints the cause first and folds the rows it caused.
func TestDoctorGroupsByCause(t *testing.T) {
	f := newFixture(t)
	f.machines(machineJSON("build-01", "active", true))
	fnd := func(check, kind, name, sev, title string) map[string]any {
		return map[string]any{"check": check, "checked_at": "2026-11-14T10:00:00Z", "fix": map[string]any{"text": "Fix it."}, "milestone": 1, "needs_admin": false,
			"severity": sev, "subject": map[string]any{"id": name, "kind": kind, "name": name}, "title": title}
	}
	var items []any
	for i := 0; i < 21; i++ {
		items = append(items, fnd("runner.registered", "runner", "reg-"+string(rune('a'+i)), "warn", "reg-"+string(rune('a'+i))+" is offline on GitHub"))
	}
	items = append(items, fnd("disk.space", "controller", "controller", "ok", "Disk is fine"),
		fnd("machine.engine", "machine", "GameRoomPC", "fail", "The container engine on GameRoomPC is not usable"))
	f.reply("POST /api/v1/doctor/runs", 202, map[string]any{"id": "d1", "state": "done", "trigger": "manual", "started_at": "2026-11-14T10:00:00Z", "counts": map[string]int{}, "findings": items})
	code, out, _ := f.run("doctor")
	if code != ExitFindings {
		t.Fatalf("exit %d", code)
	}
	lines := strings.Split(strings.TrimRight(out, "\n"), "\n")
	if len(lines) != 4 { // header, cause, one folded row, the ok row
		t.Fatalf("want 4 lines, got %d:\n%s", len(lines), out)
	}
	if !strings.Contains(lines[1], "not usable") || !strings.Contains(lines[2], "21 runners") || !strings.Contains(lines[2], "20 more") {
		t.Fatalf("cause first, runners folded under a count:\n%s", out)
	}
	if _, all, _ := f.run("doctor", "--all"); strings.Count(all, "is offline on GitHub") != 21 {
		t.Fatalf("--all lists every row:\n%s", all)
	}
}
