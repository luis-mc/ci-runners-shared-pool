//go:build realdocker

package container

import (
	"context"
	"os/exec"
	"runtime"
	"strings"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend/sys"
	"github.com/luis-mc/ci-runners-shared-pool/images"
)

// These tests run against a real Docker engine (job `docker-jobs-real` of ci.yml, or by hand with
// `go test -tags realdocker -run RealEngine ./internal/backend/container`). They prove what the fake
// cannot: the rootless daemon starts with the arguments of DaemonArgs, a service answers on localhost,
// a folder of the job is the same folder in a service container, a Docker action runs, two jobs use
// port 5432 at once, and removing the pair leaves nothing.
//
// Every container, volume and image they make carries the key crsp872-a or crsp872-b and is removed
// at the end; nothing else on the engine is touched.

func realBackend(t *testing.T) *Backend {
	t.Helper()
	if _, err := exec.LookPath("docker"); err != nil {
		t.Skip("no docker command")
	}
	if out, err := exec.CommandContext(context.Background(), "docker", "version", "--format", "{{.Server.Version}}").Output(); err != nil || len(out) == 0 {
		t.Skip("no docker engine")
	}
	cmd := sys.ExecCommands{}
	d := sys.Deps{Cmd: cmd, Redact: func(s string) string { return s }, Secret: func(string) {}, LogLine: func(step, msg string) { t.Log(step + ": " + msg) }}
	cfg := Config{Assets: images.FS, BuildRoot: t.TempDir(), Limits: Limits{MemoryMB: 8192, CPUs: 4}, HostKernel: runtime.GOOS == "linux"}
	return New(d, &Docker{Cmd: cmd, GOOS: runtime.GOOS}, cfg)
}

func dockerIn(t *testing.T, b *Backend, key string, args ...string) string {
	t.Helper()
	full := append([]string{"exec", "-e", "DOCKER_HOST=" + DockerHostInJob, DockerJobName(key)}, args...)
	res, err := b.run(context.Background(), full...)
	if err != nil || res.ExitCode != 0 {
		t.Fatalf("docker %v: %v exit %d\n%s%s", args, err, res.ExitCode, res.Stdout, res.Stderr)
	}
	return strings.TrimSpace(res.Stdout)
}

func TestRealEngineDockerJobs(t *testing.T) {
	b := realBackend(t)
	ctx, cancel := context.WithTimeout(context.Background(), 12*time.Minute)
	defer cancel()
	image, err := b.ensureDockerdImage(ctx, runtime.GOARCH)
	if err != nil {
		t.Fatal(err)
	}
	keys := []string{"crsp872-a", "crsp872-b"}
	t.Cleanup(func() {
		for _, k := range keys {
			_ = b.removePair(context.Background(), k)
		}
		_, _ = b.run(context.Background(), "rmi", image)
	})
	uid := b.idRange().Low
	for _, k := range keys {
		if fail, log := b.createPair(ctx, k, image, uid); fail != "" {
			t.Fatalf("pair %s did not start: %s\n%s", k, fail, log)
		}
	}
	// Two jobs at once, each with its own Postgres on port 5432 and the same name: no clash.
	for _, k := range keys {
		dockerIn(t, b, k, "docker", "run", "-d", "--name", "pg", "-p", "5432:5432", "-e", "POSTGRES_PASSWORD=x", "postgres:16-alpine")
	}
	for _, k := range keys {
		// The wait is the shell's own loop inside the job container, not a sleep of the test.
		wait := `i=0; while [ $i -lt 90 ]; do docker exec pg pg_isready -h 127.0.0.1 && exit 0; i=$((i+1)); sleep 1; done; exit 1`
		if res, err := b.run(ctx, "exec", DockerJobName(k), "sh", "-c", wait); err != nil || res.ExitCode != 0 {
			t.Fatalf("postgres of %s is not ready: %v %s%s", k, err, res.Stdout, res.Stderr)
		}
		// The service answers on localhost of the job container: the daemon shares its network.
		res, err := b.run(ctx, "exec", DockerJobName(k), "sh", "-c", "nc -z 127.0.0.1 5432 && echo open")
		if err != nil || !strings.Contains(res.Stdout, "open") {
			t.Fatalf("5432 is not open on localhost of %s: %v %s%s", k, err, res.Stdout, res.Stderr)
		}
	}
	// A folder of the job is the same folder in a container the daemon starts (a bind mount).
	k := keys[0]
	if res, err := b.run(ctx, "exec", DockerJobName(k), "sh", "-c", "mkdir -p /tmp/work && echo from-the-job > /tmp/work/hello"); err != nil || res.ExitCode != 0 {
		t.Fatalf("write in the job: %v %s", err, res.Stderr)
	}
	if got := dockerIn(t, b, k, "docker", "run", "--rm", "-v", "/tmp/work:/data", "alpine:3.20", "cat", "/data/hello"); got != "from-the-job" {
		t.Fatalf("bind mount read %q", got)
	}
	// A Docker action: an image that runs and prints.
	if got := dockerIn(t, b, k, "docker", "run", "--rm", "alpine:3.20", "echo", "action-ran"); got != "action-ran" {
		t.Fatalf("docker action printed %q", got)
	}
	// The machine's own Docker is not reachable from the pair: no engine socket in the job container.
	if res, _ := b.run(ctx, "exec", DockerJobName(k), "sh", "-c", "ls /var/run/docker.sock"); res.ExitCode == 0 {
		t.Fatal("the job container has an engine socket at /var/run/docker.sock")
	}
	// A kill in the middle of the job leaves nothing.
	for _, k := range keys {
		if err := b.removePair(ctx, k); err != nil {
			t.Fatalf("remove %s: %v", k, err)
		}
		for _, kind := range [][]string{{"ps", "-a", "-q", "--filter", "label=" + LabelDockerJob + "=" + k}, {"volume", "ls", "-q", "--filter", "label=" + LabelDockerJob + "=" + k}} {
			res, _ := b.run(ctx, kind...)
			if strings.TrimSpace(res.Stdout) != "" {
				t.Fatalf("%v left %q", kind, res.Stdout)
			}
		}
	}
}

// The probe says able on an engine that can run a rootless daemon, and leaves nothing.
func TestRealEngineProbe(t *testing.T) {
	b := realBackend(t)
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Minute)
	defer cancel()
	res := b.ProbeDockerJobs(ctx, "real")
	if !res.Able {
		t.Fatalf("probe: %+v", res)
	}
	if out, _ := b.run(ctx, "ps", "-a", "-q", "--filter", "label="+LabelDockerJob+"="+probeKey); strings.TrimSpace(out.Stdout) != "" {
		t.Fatalf("the probe left %q", out.Stdout)
	}
}
