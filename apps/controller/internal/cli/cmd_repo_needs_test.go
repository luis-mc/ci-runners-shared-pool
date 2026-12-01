package cli

import (
	"encoding/json"
	"net/http"
	"strings"
	"testing"
)

func needsBody(status string) map[string]any {
	return map[string]any{"repository_id": 10, "full_name": "luis-mc/app", "status": status, "scanned_at": "2026-11-30T10:00:00Z",
		"items": []map[string]any{
			{"id": "a1", "status": "needs_runner", "os": "windows", "arch": "x64", "container": false, "hosted": false,
				"labels": []string{"self-hosted", "windows", "x64"}, "served_by": []string{}, "action": "add_machine",
				"problem": "No machine in the pool runs Windows x64 jobs. Add a Windows machine first, then a runner on it.",
				"jobs":    []map[string]any{{"workflow": ".github/workflows/ci.yml", "job": "win", "line": 3}}},
			{"id": "b2", "status": "ready", "os": "linux", "container": true, "hosted": false,
				"labels": []string{"self-hosted", "linux"}, "served_by": []string{"box-1"}, "action": "none",
				"jobs": []map[string]any{{"workflow": ".github/workflows/ci.yml", "job": "test", "line": 9}}},
		}}
}

func TestRepoNeeds(t *testing.T) { // github-integration R5.118, R5.119
	f := newFixture(t)
	f.repos(repoJSON(10, "luis-mc/app", true))
	f.handle("GET /api/v1/repositories/10/needs", func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, 200, needsBody("needs_runner"))
	})
	f.handle("POST /api/v1/repositories/10/needs/scan", func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, 200, needsBody("needs_runner"))
	})
	code, out, _ := f.run("repo", "needs", "luis-mc/app")
	if code != 0 || f.called("POST") {
		t.Fatalf("read: %d %q", code, out)
	}
	for _, want := range []string{"luis-mc/app: Needs a runner", "windows x64", ".github/workflows/ci.yml:3 win", "nobody", "box-1", "Ready", "No machine in the pool runs Windows"} {
		if !strings.Contains(out, want) {
			t.Errorf("output lacks %q:\n%s", want, out)
		}
	}
	if code, _, _ := f.run("repo", "needs", "luis-mc/app", "--scan"); code != 0 || !f.called("POST") {
		t.Fatalf("--scan: %d", code)
	}
	code, out, _ = f.run("repo", "needs", "luis-mc/app", "--json")
	var got map[string]any
	if code != 0 || json.Unmarshal([]byte(out), &got) != nil || got["status"] != "needs_runner" || len(got["items"].([]any)) != 2 {
		t.Fatalf("--json: %d %q", code, out)
	}
	if code, _, _ := f.run("repo", "needs"); code != ExitUsage {
		t.Fatalf("no repository exits %d", code)
	}
}
