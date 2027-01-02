package agent_test

import (
	"strings"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/agent"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/load"
)

const debianPolicy = `git:
  Installed: 1:2.47.3-0+deb13u1
  Candidate: 1:2.47.3-0+deb13u1
  Version table:
 *** 1:2.47.3-0+deb13u1 500
        500 http://deb.debian.org/debian trixie/main amd64 Packages
`

func offer(t *testing.T, b *fakeProbeBase) (string, bool) {
	t.Helper()
	now := time.Now()
	return agent.NewGitOfferProbe(&fakeSys{b}, func() time.Time { return now })()
}

// CRSP937: on Debian the newest Git is what apt offers: 2.47.3 here, whatever upstream released.
func TestGitOfferDebianCandidate(t *testing.T) {
	b := linuxBox()
	b.cmds = append(b.cmds, cmdRule{prefix: []string{"apt-cache", "policy", "git"}, res: load.Result{Out: debianPolicy}, ok: true})
	if c, from := offer(t, b); c != "2.47.3" || !from {
		t.Fatalf("candidate %q from distribution %v", c, from)
	}
	b.cmds[0].res.Out = strings.Replace(debianPolicy, "Candidate: 1:2.47.3-0+deb13u1", "Candidate: 1:2.47.4-1", 1)
	if c, _ := offer(t, b); c != "2.47.4" {
		t.Fatalf("a newer candidate: %q", c)
	}
	b.cmds[0].res.Out = "git:\n  Installed: 1:2.47.3-0+deb13u1\n  Candidate: (none)\n"
	if c, from := offer(t, b); c != "" || !from {
		t.Fatalf("no candidate: %q %v", c, from)
	}
}

// CRSP937: a Git the package manager does not own (built from source, or apt knows no install) keeps the upstream check.
func TestGitOfferOnlyForAPackageManagersGit(t *testing.T) {
	b := linuxBox()
	b.cmds = append(b.cmds, cmdRule{prefix: []string{"apt-cache", "policy", "git"}, res: load.Result{Out: "git:\n  Installed: (none)\n  Candidate: 1:2.47.3-0+deb13u1\n"}, ok: true})
	if c, from := offer(t, b); c != "" || from {
		t.Fatalf("not installed by apt: %q %v", c, from)
	}
	if c, from := offer(t, linuxBox()); c != "" || from {
		t.Fatalf("no package manager: %q %v", c, from)
	}
	for _, os := range []string{"windows", "darwin"} {
		w := linuxBox()
		w.goos = os
		w.cmds = append(w.cmds, cmdRule{prefix: []string{"apt-cache", "policy", "git"}, res: load.Result{Out: debianPolicy}, ok: true})
		if c, from := offer(t, w); c != "" || from {
			t.Fatalf("%s: %q %v", os, c, from)
		}
	}
}

func TestGitOfferFedora(t *testing.T) {
	b := linuxBox()
	b.cmds = append(b.cmds,
		cmdRule{prefix: []string{"rpm", "-q", "--qf", "%{VERSION}", "git"}, res: load.Result{Out: "2.47.1"}, ok: true},
		cmdRule{prefix: []string{"dnf", "-q", "repoquery"}, res: load.Result{Out: "Last metadata expiration check\n2.48.1\n"}, ok: true})
	if c, from := offer(t, b); c != "2.48.1" || !from {
		t.Fatalf("candidate %q from distribution %v", c, from)
	}
}

// CRSP937: the answer is kept, so the health report does not run the package manager each time.
func TestGitOfferIsKept(t *testing.T) {
	b := linuxBox()
	b.cmds = append(b.cmds, cmdRule{prefix: []string{"apt-cache", "policy", "git"}, res: load.Result{Out: debianPolicy}, ok: true})
	now := time.Now()
	probe := agent.NewGitOfferProbe(&fakeSys{b}, func() time.Time { return now })
	probe()
	now = now.Add(time.Minute)
	probe()
	if len(b.calls) != 1 {
		t.Fatalf("the package manager ran %d times", len(b.calls))
	}
}

func TestUpdateGit(t *testing.T) {
	apt := cmdRule{prefix: []string{"apt-cache", "policy", "git"}, res: load.Result{Out: debianPolicy}, ok: true}
	t.Run("apt done", func(t *testing.T) {
		b := linuxBox()
		b.cmds = append(b.cmds, apt,
			cmdRule{prefix: []string{"env", "DEBIAN_FRONTEND=noninteractive", "apt-get", "install", "-y", "--only-upgrade", "git"}, ok: true},
			cmdRule{prefix: []string{"git", "--version"}, res: load.Result{Out: "git version 2.47.4\n"}, ok: true})
		v, err := agent.UpdateGit(&fakeSys{b})
		if err != nil || v != "2.47.4" {
			t.Fatalf("v %q err %v", v, err)
		}
	})
	t.Run("apt failure says what apt said", func(t *testing.T) {
		b := linuxBox()
		b.cmds = append(b.cmds, apt, cmdRule{prefix: []string{"env"}, res: load.Result{Code: 100, Out: "Reading package lists...\nE: Could not get lock /var/lib/dpkg/lock-frontend\n"}, ok: true})
		_, err := agent.UpdateGit(&fakeSys{b})
		if err == nil || err.Error() != "apt-get could not update Git: E: Could not get lock /var/lib/dpkg/lock-frontend" {
			t.Fatalf("err %v", err)
		}
	})
	t.Run("a failure with no output still has a reason", func(t *testing.T) {
		b := linuxBox()
		b.cmds = append(b.cmds, apt, cmdRule{prefix: []string{"env"}, res: load.Result{Code: 2}, ok: true})
		_, err := agent.UpdateGit(&fakeSys{b})
		if err == nil || !strings.Contains(err.Error(), "exited with code 2") {
			t.Fatalf("err %v", err)
		}
	})
	t.Run("program cannot start", func(t *testing.T) {
		b := linuxBox()
		b.cmds = append(b.cmds, apt)
		_, err := agent.UpdateGit(&fakeSys{b})
		if err == nil || !strings.Contains(err.Error(), "apt-get could not be started") {
			t.Fatalf("err %v", err)
		}
	})
	t.Run("dnf", func(t *testing.T) {
		b := linuxBox()
		b.cmds = append(b.cmds,
			cmdRule{prefix: []string{"rpm", "-q", "git"}, ok: true},
			cmdRule{prefix: []string{"dnf", "-y", "upgrade", "git"}, res: load.Result{Code: 1, Out: "Error: Failed to download metadata\n"}, ok: true})
		_, err := agent.UpdateGit(&fakeSys{b})
		if err == nil || err.Error() != "dnf could not update Git: Error: Failed to download metadata" {
			t.Fatalf("err %v", err)
		}
	})
	t.Run("no package manager and macOS say why", func(t *testing.T) {
		if _, err := agent.UpdateGit(&fakeSys{linuxBox()}); err == nil || !strings.Contains(err.Error(), "package manager crsp knows") {
			t.Fatalf("err %v", err)
		}
		m := linuxBox()
		m.goos = "darwin"
		if _, err := agent.UpdateGit(&fakeSys{m}); err == nil || !strings.Contains(err.Error(), "brew upgrade git") {
			t.Fatalf("err %v", err)
		}
	})
	t.Run("windows uses winget", func(t *testing.T) {
		w := linuxBox()
		w.goos = "windows"
		w.cmds = append(w.cmds, cmdRule{prefix: []string{"winget", "upgrade", "--id", "Git.Git"}, ok: true},
			cmdRule{prefix: []string{"git", "--version"}, res: load.Result{Out: "git version 2.52.0.windows.1"}, ok: true})
		if v, err := agent.UpdateGit(&fakeSys{w}); err != nil || v != "2.52.0" {
			t.Fatalf("v %q err %v", v, err)
		}
	})
}
