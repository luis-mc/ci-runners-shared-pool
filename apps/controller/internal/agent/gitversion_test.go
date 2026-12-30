package agent_test

import (
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/agent"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/load"
)

func TestParseGitVersion(t *testing.T) {
	for in, want := range map[string]string{
		"git version 2.45.0":                 "2.45.0",
		"git version 2.45.1.windows.1\r\n":   "2.45.1",
		"git version 2.39.3 (Apple Git-146)": "2.39.3",
		"command not found":                  "",
		"":                                   "",
		"git version unknown":                "",
	} {
		if got := agent.ParseGitVersion(in); got != want {
			t.Errorf("ParseGitVersion(%q) = %q, want %q", in, got, want)
		}
	}
}

func TestGitProbeKeepsTheAnswerAndSaysNoneWhenMissing(t *testing.T) {
	f := linuxBox()
	f.cmds = []cmdRule{{prefix: []string{"git", "--version"}, res: load.Result{Out: "git version 2.43.0\n"}, ok: true}}
	now := time.Unix(1000, 0)
	probe := agent.NewGitProbe(fakeSys{f}, func() time.Time { return now })
	if v := probe(); v != "2.43.0" {
		t.Fatalf("got %q", v)
	}
	f.cmds = nil // Git vanished, but the answer of the last ten minutes stands
	if v := probe(); v != "2.43.0" {
		t.Fatalf("kept answer: got %q", v)
	}
	now = now.Add(11 * time.Minute)
	if v := probe(); v != "" {
		t.Fatalf("a missing Git must report none, got %q", v)
	}
}
