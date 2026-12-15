package machines_test

import (
	"context"
	"errors"
	"strings"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/machines"
)

// noBare fails when a manual join command is a bare crsp command or has neither
// a command nor a reason (CRSP818).
func noBare(t *testing.T, name string, cmds []machines.InstallCommand, wantReason bool) {
	t.Helper()
	if len(cmds) != 3 {
		t.Fatalf("%s: commands = %v", name, cmds)
	}
	for _, c := range cmds {
		if strings.HasPrefix(c.Command, "crsp") || strings.HasPrefix(c.Command, "sudo crsp") {
			t.Fatalf("%s/%s: bare command %q", name, c.OS, c.Command)
		}
		if wantReason && (c.Command != "" || c.Reason == "") {
			t.Fatalf("%s/%s: want a reason and no command: %+v", name, c.OS, c)
		}
	}
}

func TestNoBareCommandWhenThereAreNoInstallers(t *testing.T) {
	e := newEnv(t)
	noBare(t, "no installers", e.Svc.InstallCommands("C"), true)
}

func TestNoBareCommandWhenTheReleaseCannotBeReached(t *testing.T) {
	e := newEnv(t, func(o *machines.Options) { o.AgentInstallers = &fakeAgentInstallers{err: errors.New("offline")} })
	cmds := e.Svc.InstallCommands("C")
	noBare(t, "offline", cmds, true)
	if !strings.Contains(cmds[0].Reason, "Windows") {
		t.Fatalf("the reason names the system: %q", cmds[0].Reason)
	}
}

type badInstallers struct{ ref machines.PackageRef }

func (b badInstallers) AgentInstaller(_ context.Context, _, _ string) (machines.PackageRef, error) {
	return b.ref, nil
}

func TestNoBareCommandWhenTheInstallerDataIsNotValid(t *testing.T) {
	for name, ref := range map[string]machines.PackageRef{
		"short sum":  {Name: "CrspAgent-1.2.3-win-x64.zip", URL: "https://example.invalid/a.zip", SHA256: "abc"},
		"http url":   {Name: "CrspAgent-1.2.3-win-x64.zip", URL: "http://example.invalid/a.zip", SHA256: goodSum},
		"bad name":   {Name: "../evil.zip", URL: "https://example.invalid/a.zip", SHA256: goodSum},
		"newline in": {Name: "CrspAgent-1.2.3-win-x64.zip", URL: "https://example.invalid/a\nb", SHA256: goodSum},
	} {
		e := newEnv(t, func(o *machines.Options) { o.AgentInstallers = badInstallers{ref} })
		noBare(t, name, e.Svc.InstallCommands("C"), true)
	}
}

func TestNoBareCommandWhenThereIsNoFingerprintToPin(t *testing.T) {
	e := newEnv(t, func(o *machines.Options) {
		o.AgentInstallers = &fakeAgentInstallers{self: true}
		o.ConsoleURL = "https://pool.lan:8460"
		o.Fingerprint = ""
	})
	noBare(t, "no fingerprint", e.Svc.InstallCommands("C"), true)
}
