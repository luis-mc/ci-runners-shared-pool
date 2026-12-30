package machines_test

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"net/http"
	"net/http/httptest"
	"net/netip"
	"os/exec"
	"strings"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/machines"
)

// CRSP827: the join command carries the controller's address on the machine's subnet, is short, has no nested
// quotes, and says what is missing.

var lanPrefixes = func() []netip.Prefix {
	return []netip.Prefix{netip.MustParsePrefix("10.8.0.5/24"), netip.MustParsePrefix("192.168.1.170/24")}
}

func lanEnv(t *testing.T) *env {
	return newEnv(t, func(o *machines.Options) {
		o.AgentInstallers = &fakeAgentInstallers{self: true}
		o.ConsoleURL = "https://GameRoomPC:8460"
		o.ControllerAddress = "GameRoomPC"
		o.LANPrefixes = lanPrefixes
	})
}

func TestPickAddressChoosesTheSubnetOfTheMachine(t *testing.T) {
	if got := machines.PickAddress(lanPrefixes(), "192.168.1.159"); got != "192.168.1.170" {
		t.Fatalf("picked %q", got)
	}
	if got := machines.PickAddress(lanPrefixes(), "10.8.0.77:22"); got != "10.8.0.5" {
		t.Fatalf("picked %q for a host:port", got)
	}
	if got := machines.PickAddress(lanPrefixes(), "172.16.0.9"); got != "" {
		t.Fatalf("an address on no subnet picked %q", got)
	}
}

func TestInstallForCarriesTheAddressOnTheMachinesSubnet(t *testing.T) {
	e := lanEnv(t)
	set := e.Svc.InstallFor(context.Background(), machines.InstallRequest{Code: "CODE1", Target: "192.168.1.159"})
	if set.Address != "192.168.1.170" {
		t.Fatalf("address = %q, want the one on the machine's subnet", set.Address)
	}
	for _, want := range []string{"GameRoomPC", "10.8.0.5", "192.168.1.170"} {
		found := false
		for _, a := range set.Addresses {
			found = found || a == want
		}
		if !found {
			t.Fatalf("addresses %v lack %q", set.Addresses, want)
		}
	}
	var lin machines.InstallCommand
	for _, c := range set.Commands {
		if c.OS == "linux" {
			lin = c
		}
	}
	if !strings.HasPrefix(lin.Command, "U=https://192.168.1.170:8460/install/") {
		t.Fatalf("the command does not carry the address:\n%s", lin.Command)
	}
	script := scriptOf(t, e.Svc, lin.Command)
	for _, want := range []string{"--controller 192.168.1.170:8461", "https://192.168.1.170:8460/agent-installers/"} {
		if !strings.Contains(script, want) {
			t.Fatalf("the script lacks %q:\n%s", want, script)
		}
	}
	if strings.Contains(script, "GameRoomPC") {
		t.Fatalf("the host name is left in the script:\n%s", script)
	}
}

func TestInstallForTheOwnersChoiceWinsAndNoSubnetKeepsTheDefault(t *testing.T) {
	e := lanEnv(t)
	got := e.Svc.InstallFor(context.Background(), machines.InstallRequest{Code: "C", Target: "192.168.1.159", Controller: "10.8.0.5"})
	if got.Address != "10.8.0.5" {
		t.Fatalf("the owner's address was not used: %q", got.Address)
	}
	got = e.Svc.InstallFor(context.Background(), machines.InstallRequest{Code: "C", Target: "172.16.0.9"})
	if got.Address != "GameRoomPC" {
		t.Fatalf("no subnet should keep the default, got %q", got.Address)
	}
	got = e.Svc.InstallFor(context.Background(), machines.InstallRequest{Code: "C", Controller: "bad host;rm -rf"})
	if got.Address != "GameRoomPC" {
		t.Fatalf("an address with odd characters must not be used: %q", got.Address)
	}
}

func TestShortCommandHasNoNestedQuotesAndFits120CharactersPerLine(t *testing.T) {
	e := lanEnv(t)
	for _, pm := range []string{"", "apt", "dnf", "zypper", "apk"} {
		set := e.Svc.InstallFor(context.Background(), machines.InstallRequest{Code: "CODE1", Target: "192.168.1.159", PackageManager: pm})
		for _, c := range set.Commands {
			if c.OS == "windows" {
				continue
			}
			blocks := append([]string{c.Command}, c.Steps...)
			for _, b := range blocks {
				for _, line := range strings.Split(b, "\n") {
					if len(line) > 120 {
						t.Errorf("%s/%s: %d characters in one line: %s", c.OS, pm, len(line), line)
					}
				}
			}
			if strings.ContainsAny(c.Command, "'`") {
				t.Errorf("%s: the short command holds a quote: %s", c.OS, c.Command)
			}
			if len(c.Steps) != 3 {
				t.Errorf("%s: want 3 steps, got %d", c.OS, len(c.Steps))
			}
			if _, err := exec.LookPath("sh"); err == nil {
				if out, err := exec.CommandContext(t.Context(), "sh", "-n", "-c", c.Command).CombinedOutput(); err != nil {
					t.Errorf("%s: the short command is not valid sh: %v %s", c.OS, err, out)
				}
			}
		}
	}
}

func TestShortCommandFallsBackToWgetAndSaysWhatIsMissing(t *testing.T) {
	e := lanEnv(t)
	for pm, line := range map[string]string{"": "sudo apt-get install -y curl", "apt": "sudo apt-get install -y curl", "dnf": "sudo dnf install -y curl", "apk": "apk add curl"} {
		set := e.Svc.InstallFor(context.Background(), machines.InstallRequest{Code: "CODE1", Target: "192.168.1.159", PackageManager: pm})
		for _, c := range set.Commands {
			if c.OS != "linux" {
				continue
			}
			for _, want := range []string{"curl -fsSLk $U", "wget -qO- --no-check-certificate $U", "install curl first: " + line, "|sh"} {
				if !strings.Contains(c.Command, want) {
					t.Errorf("pm %q: the command lacks %q:\n%s", pm, want, c.Command)
				}
			}
		}
	}
	// the script says plainly when it has neither tool
	set := e.Svc.InstallFor(context.Background(), machines.InstallRequest{Code: "CODE1", Target: "192.168.1.159"})
	for _, c := range set.Commands {
		if c.OS == "linux" {
			s := scriptOf(t, e.Svc, c.Command)
			for _, want := range []string{"curl and wget are both missing. Install curl first", "step 1 of 3", "step 2 of 3", "step 3 of 3", "command -v wget", "command -v tar"} {
				if !strings.Contains(s, want) {
					t.Errorf("the script lacks %q", want)
				}
			}
		}
	}
}

func TestThreeStepsDownloadCheckAndInstallTheSameScript(t *testing.T) {
	e := lanEnv(t)
	set := e.Svc.InstallFor(context.Background(), machines.InstallRequest{Code: "CODE1", Target: "192.168.1.159"})
	for _, c := range set.Commands {
		if c.OS != "linux" {
			continue
		}
		script := scriptOf(t, e.Svc, c.Command)
		sum := sha256.Sum256([]byte(script))
		if !strings.Contains(c.Steps[1], hex.EncodeToString(sum[:])) || !strings.Contains(c.Steps[1], "sha256sum -c -") {
			t.Fatalf("step 2 does not check the sha256 of the script: %s", c.Steps[1])
		}
		if !strings.HasPrefix(c.Steps[0], "curl -fsSLk -o crsp-join.sh https://192.168.1.170:8460/install/") || c.Steps[2] != "sudo sh crsp-join.sh" {
			t.Fatalf("steps = %v", c.Steps)
		}
	}
}

func TestScriptWorksOnlyWhileItsJoinCodeWaits(t *testing.T) {
	e := lanEnv(t)
	created, err := e.Svc.CreateJoinCode(context.Background(), "owner", 0)
	if err != nil {
		t.Fatal(err)
	}
	set := e.Svc.InstallFor(context.Background(), machines.InstallRequest{Code: created.Code, CodeID: created.JoinCode.ID, Expires: created.JoinCode.ExpiresAt, Target: "192.168.1.159"})
	var cmd string
	for _, c := range set.Commands {
		if c.OS == "linux" {
			cmd = c.Command
		}
	}
	_ = scriptOf(t, e.Svc, cmd) // served while the code waits
	if err := e.Svc.RevokeJoinCode(context.Background(), "owner", created.JoinCode.ID); err != nil {
		t.Fatal(err)
	}
	u := strings.TrimPrefix(strings.SplitN(cmd, "\n", 2)[0], "U=")
	rec := httptest.NewRecorder()
	e.Svc.ScriptHandler().ServeHTTP(rec, httptest.NewRequestWithContext(t.Context(), http.MethodGet, u[strings.Index(u, machines.InstallPath):], nil))
	if rec.Code != http.StatusNotFound {
		t.Fatalf("a withdrawn code still serves its script: %d", rec.Code)
	}
	// and a made-up token never does
	rec = httptest.NewRecorder()
	e.Svc.ScriptHandler().ServeHTTP(rec, httptest.NewRequestWithContext(t.Context(), http.MethodGet, machines.InstallPath+"nope", nil))
	if rec.Code != http.StatusNotFound {
		t.Fatalf("unknown token answered %d", rec.Code)
	}
}

func TestInstallScriptIsValidShell(t *testing.T) {
	if _, err := exec.LookPath("sh"); err != nil {
		t.Skip("no sh")
	}
	e := lanEnv(t)
	for _, c := range e.Svc.InstallFor(context.Background(), machines.InstallRequest{Code: "CODE1", Target: "192.168.1.159"}).Commands {
		if c.OS == "windows" {
			continue
		}
		cmd := exec.CommandContext(t.Context(), "sh", "-n")
		cmd.Stdin = strings.NewReader(scriptOf(t, e.Svc, c.Command))
		if out, err := cmd.CombinedOutput(); err != nil {
			t.Fatalf("%s: the install script is not valid sh: %v %s", c.OS, err, out)
		}
	}
}
