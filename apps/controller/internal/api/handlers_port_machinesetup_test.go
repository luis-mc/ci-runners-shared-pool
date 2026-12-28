package api

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"log/slog"
	"net/http"
	"strings"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api/gen"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/auth"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/depsetup"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/machines"
)

// TestPortMachineSetupRoutes: the Get ready and Check routes keep their contract route and role (LOOK438, LOOK431).
func TestPortMachineSetupRoutes(t *testing.T) {
	checkPortRoutes(t, []portRoute{
		{"createMachineSetup", "POST", "/api/v1/machine-setups", "admin"},
		{"getMachineSetup", "GET", "/api/v1/machine-setups/{setupId}", "user"},
		{"actOnMachineSetup", "POST", "/api/v1/machine-setups/{setupId}/{setupAction}", "admin"},
		{"createMachineCheck", "POST", "/api/v1/machine-checks", "admin"},
		{"getMachineCheck", "GET", "/api/v1/machine-checks/{checkId}", "user"},
		{"retryMachineCheck", "POST", "/api/v1/machine-checks/{checkId}/retry", "admin"},
	})
}

// setupMux serves the machines and Get ready of one joined, online Windows machine, wired as cmd/crsp does.
func setupMux(t *testing.T) (*http.ServeMux, *depsFakeLink, string) {
	t.Helper()
	repo := machines.NewMemRepo()
	svc := machines.New(machines.Options{Repo: repo, ControllerAddress: "pool.lan", AgentPort: 8461, Fingerprint: strings.Repeat("ab", 32)})
	code, err := svc.CreateJoinCode(context.Background(), "owner", 0)
	if err != nil {
		t.Fatal(err)
	}
	res, err := svc.Join(context.Background(), machines.JoinInput{Code: code.Code, Facts: machines.Facts{HostName: "pc-1", OS: "windows", Arch: "x64", Threads: 8, MemoryBytes: 32 << 30}})
	if err != nil {
		t.Fatal(err)
	}
	m, _ := repo.GetMachine(context.Background(), res.MachineID)
	m.Online = true
	if err := repo.UpdateMachine(context.Background(), m); err != nil {
		t.Fatal(err)
	}
	l := &depsFakeLink{}
	list := depsetup.List{Release: "t", Items: []depsetup.Pinned{
		{ID: "docker-in-wsl2", Name: "Docker Engine in WSL2", Version: "apt", OS: "windows", Source: "download.docker.com", DiskBytes: 1 << 30, Undo: "u", ManualSteps: []string{"s"}},
	}}
	deps := depsetup.NewService(depsetup.Options{Link: l, Repo: depsetup.NewMemRepo(), Audit: depsAuditNop{}, Machines: depsetup.MachinesFrom(svc), List: list})
	mux := http.NewServeMux()
	Register(mux, Options{Version: "t", DB: fakeDB{}, Logger: slog.New(slog.NewTextHandler(io.Discard, nil)), Machines: svc, Deps: deps, CA: fakeCA{}, Authn: asRole(auth.RoleOwner)})
	return mux, l, res.MachineID
}

func joinStateOf(t *testing.T, mux *http.ServeMux, id string) gen.Machine {
	t.Helper()
	var m gen.Machine
	rec := doM(t, mux, "GET", "/api/v1/machines/"+id, nil)
	if rec.Code != 200 || json.Unmarshal(rec.Body.Bytes(), &m) != nil || m.JoinState == nil {
		t.Fatalf("%d %s", rec.Code, rec.Body)
	}
	return m
}

// TestMachineSetupAskInstallAndJoinState: Get ready of a machine found by name lists what is missing, Install
// sends the install to the agent, an unknown action is 400 and an unknown setup 404; the machine reads joining
// while Get ready runs (D706, D807).
func TestMachineSetupAskInstallAndJoinState(t *testing.T) {
	mux, link, id := setupMux(t)
	rec := doM(t, mux, "POST", "/api/v1/machine-setups", map[string]any{"name": "PC-1", "os": "windows"})
	var su gen.MachineSetup
	if rec.Code != 201 || json.Unmarshal(rec.Body.Bytes(), &su) != nil {
		t.Fatalf("create %d %s", rec.Code, rec.Body)
	}
	if su.Phase != gen.MachineSetupPhaseAsking || su.MachineId == nil || *su.MachineId != id || len(su.Items) == 0 {
		t.Fatalf("asking %+v", su)
	}
	if m := joinStateOf(t, mux, id); *m.JoinState != gen.MachineJoinStateJoining {
		t.Fatalf("join state %v", *m.JoinState)
	}
	rec = doM(t, mux, "POST", "/api/v1/machine-setups/"+su.Id+"/install", nil)
	if rec.Code != 200 || json.Unmarshal(rec.Body.Bytes(), &su) != nil || su.Phase != gen.MachineSetupPhaseInstalling || link.installs != 1 {
		t.Fatalf("install %d %s installs %d", rec.Code, rec.Body, link.installs)
	}
	if rec := doM(t, mux, "GET", "/api/v1/machine-setups/"+su.Id, nil); rec.Code != 200 {
		t.Fatalf("get %d", rec.Code)
	}
	if rec := doM(t, mux, "POST", "/api/v1/machine-setups/"+su.Id+"/explode", nil); rec.Code != 400 {
		t.Fatalf("bad action %d %s", rec.Code, rec.Body)
	}
	if rec := doM(t, mux, "GET", "/api/v1/machine-setups/su_nope", nil); rec.Code != 404 {
		t.Fatalf("unknown %d", rec.Code)
	}
	if rec := doM(t, mux, "POST", "/api/v1/machine-setups", map[string]any{"name": "ghost", "os": "linux"}); rec.Code != 404 {
		t.Fatalf("not joined %d %s", rec.Code, rec.Body)
	}
}

// TestMachineCheckStartGetRetry: a check starts with its first row active, reads by id, runs again on retry,
// and an unknown check is 404 (D707).
func TestMachineCheckStartGetRetry(t *testing.T) {
	mux, _, id := setupMux(t)
	rec := doM(t, mux, "POST", "/api/v1/machine-checks", map[string]any{"name": "pc-1", "os": "windows", "machine_id": id})
	var c gen.MachineCheck
	if rec.Code != 201 || json.Unmarshal(rec.Body.Bytes(), &c) != nil {
		t.Fatalf("create %d %s", rec.Code, rec.Body)
	}
	if c.State != gen.MachineCheckStateRunning || len(c.Rows) < 2 || c.Rows[0].Status != gen.MachineCheckRowStatusActive || c.Rows[0].Name != "The agent is connected" {
		t.Fatalf("check %+v", c)
	}
	if rec := doM(t, mux, "GET", "/api/v1/machine-checks/"+c.Id, nil); rec.Code != 200 {
		t.Fatalf("get %d", rec.Code)
	}
	if rec := doM(t, mux, "POST", "/api/v1/machine-checks/"+c.Id+"/retry", nil); rec.Code != 200 {
		t.Fatalf("retry %d %s", rec.Code, rec.Body)
	}
	if rec := doM(t, mux, "GET", "/api/v1/machine-checks/mc_nope", nil); rec.Code != 404 {
		t.Fatalf("unknown %d", rec.Code)
	}
	if rec := doM(t, mux, "POST", "/api/v1/machine-checks", map[string]any{"name": "ghost", "os": "linux"}); rec.Code != 404 {
		t.Fatalf("not joined %d", rec.Code)
	}
}

type refusingSSH struct{ sshStub }

func (*refusingSSH) Run(context.Context, machines.SSHTarget, string) (string, error) {
	return "", errors.New("ssh: handshake failed: ssh: unable to authenticate, attempted methods [none publickey], no supported methods remain")
}

// TestSSHJoinRootRefused: an SSH join as root that the machine refuses answers 403 root_password_refused,
// so Add a machine offers a key file for another user or a link (LOOK421 N12).
func TestSSHJoinRootRefused(t *testing.T) {
	svc := machines.New(machines.Options{Repo: machines.NewMemRepo(), ControllerAddress: "pool.lan", AgentPort: 8461, Fingerprint: strings.Repeat("ab", 32), SSH: &refusingSSH{}})
	mux := http.NewServeMux()
	Register(mux, Options{Version: "test", DB: fakeDB{}, Logger: slog.New(slog.NewTextHandler(io.Discard, nil)), Machines: svc, CA: fakeCA{}, Authn: asRole(auth.RoleOwner)})
	body := map[string]any{"os": "linux", "host": "192.168.1.62", "user": "root", "identity": "KEY" + "FILE", "host_fingerprint": "SHA256:hostkey"}
	rec := doM(t, mux, "POST", "/api/v1/join-codes/ssh", body)
	if rec.Code != 403 {
		t.Fatalf("%d %s", rec.Code, rec.Body)
	}
	assertEnvelope(t, rec, machines.ReasonRootPasswordRefused)
	body["user"] = "ci"
	if rec := doM(t, mux, "POST", "/api/v1/join-codes/ssh", body); rec.Code != 400 {
		t.Fatalf("another user's refusal stays a bad request: %d %s", rec.Code, rec.Body)
	}
}

type containerSSH struct{ sshStub }

func (*containerSSH) Run(_ context.Context, _ machines.SSHTarget, cmd string) (string, error) {
	if cmd == "systemd-detect-virt --container" {
		return "lxc\n", nil
	}
	return "", errors.New("the install must not run")
}

// TestSSHJoinContainerStops: a machine that reads as a container answers 403 machine_is_container and installs nothing
// (CRSP825); Add a machine then lists it on Found but not valid.
func TestSSHJoinContainerStops(t *testing.T) {
	svc := machines.New(machines.Options{Repo: machines.NewMemRepo(), ControllerAddress: "pool.lan", AgentPort: 8461, Fingerprint: strings.Repeat("ab", 32), SSH: &containerSSH{}})
	mux := http.NewServeMux()
	Register(mux, Options{Version: "test", DB: fakeDB{}, Logger: slog.New(slog.NewTextHandler(io.Discard, nil)), Machines: svc, CA: fakeCA{}, Authn: asRole(auth.RoleOwner)})
	body := map[string]any{"os": "linux", "host": "192.168.1.152", "user": "root", "identity": "KEY" + "FILE", "host_fingerprint": "SHA256:hostkey"}
	rec := doM(t, mux, "POST", "/api/v1/join-codes/ssh", body)
	if rec.Code != 403 {
		t.Fatalf("%d %s", rec.Code, rec.Body)
	}
	assertEnvelope(t, rec, machines.ReasonMachineIsContainer)
	if !strings.Contains(rec.Body.String(), "192.168.1.152 is a container, not a machine.") {
		t.Fatalf("the words name the address: %s", rec.Body)
	}
}
