//go:build realdocker

package container

import (
	"context"
	"os/exec"
	"runtime"
	"strconv"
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

// CRSP966: on a real engine, ten jobs in a row each write to the caches, the job folder and the
// temporary folders of a pool container, and the clean-up scripts leave the volume as it was. The
// container has the arguments of RunArgs; the runner is a shell with the runner's own HOME.
// Live processes only: PID 1 is `sleep infinity`, which leaves a killed one as a zombie.
func TestRealEngineHomeStaysFlat(t *testing.T) {
	b := realBackend(t)
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Minute)
	defer cancel()
	const image = "ubuntu:24.04"
	pool := PoolName("crsp966", "flat")
	args, err := RunArgs(PoolSpec{Owner: "crsp966", Repo: "flat", ImageTag: image, ImageKey: "crsp966", Limits: Limits{MemoryMB: 2048, CPUs: 1}})
	if err != nil {
		t.Fatal(err)
	}
	if err := b.prepareHome(ctx, pool, JobUID, image); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = b.removePool(context.Background(), pool) })
	if err := b.step(ctx, "pool create", args, ""); err != nil {
		t.Fatal(err)
	}
	sh := func(script string, more ...string) string {
		t.Helper()
		res, err := b.run(ctx, append([]string{"exec", pool, "sh", "-c", script, "sh"}, more...)...)
		if err != nil || res.ExitCode != 0 {
			t.Fatalf("%v exit %d\n%s%s", err, res.ExitCode, res.Stdout, res.Stderr)
		}
		return res.Stdout
	}
	size := func() int64 {
		t.Helper()
		mb, _, ok := b.measureHome(ctx, pool)
		if !ok {
			t.Fatal("the home was not measured")
		}
		return mb
	}
	// work writes what a job writes, with a read-only folder as the Go module cache has.
	work := `d="$1"; mkdir -p "$d/home"; export HOME="$d/home"; for f in /home/runner/.cache /home/runner/.npm "$HOME/.cache" "$d/_work" /tmp/x /var/tmp/x; do mkdir -p "$f" && dd if=/dev/zero of="$f/blob" bs=1M count=20 2>/dev/null || exit 1; done; mkdir -p "$HOME/go/pkg/mod/m" && echo x >"$HOME/go/pkg/mod/m/f" && chmod -R a-w "$HOME/go/pkg/mod/m"; nohup sleep 300 >/dev/null 2>&1 &`
	before := size()
	for i := range 10 {
		name := "job-" + strconv.Itoa(i)
		sh(work, jobDir(name))
		if got := size(); got < before+80 {
			t.Fatalf("the job wrote nothing: %d MB", got)
		}
		b.mu.Lock()
		err := b.cleanUp(ctx, pool, name)
		b.mu.Unlock()
		if err != nil {
			t.Fatalf("job %d: %v", i, err)
		}
		if got := size(); got > before+5 {
			t.Fatalf("after job %d the home holds %d MB, before %d", i, got, before)
		}
		if left := sh(`find /home/runner /tmp /var/tmp -mindepth 1; ps -eo stat=,comm= | awk '$1!~/^Z/ && $2=="sleep"' | wc -l`); strings.TrimSpace(left) != "1" {
			t.Fatalf("after job %d left: %s", i, left)
		}
	}
}

// CRSP967: on a real engine, the stop writes its words to the step's output, ends the job's
// processes only, and removes its work.
func TestRealEngineStopJob(t *testing.T) {
	b := realBackend(t)
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Minute)
	defer cancel()
	const name = "crsp967-stop"
	t.Cleanup(func() { _, _ = b.run(context.Background(), "rm", "-f", name) })
	if err := b.step(ctx, "run", []string{"run", "-d", "--name", name, "--user", "1001:1001", "--tmpfs", RunnerHome + ":mode=1777,exec", "ubuntu:24.04", "sleep", "infinity"}, ""); err != nil {
		t.Fatal(err)
	}
	// Two runners; each has a "step" that writes into a pipe. What reads the pipe is not a process of
	// the job, as Runner.Worker is not one of the step.
	start := `d="$1"; mkdir -p "$d/home" "$d/_work"; HOME="$d/home" nohup sleep 300 >/dev/null 2>&1 & nohup sh -c 'HOME="$1/home" sleep 301 | cat >"$1/step.log"' sh "$d" >/dev/null 2>&1 &`
	for _, n := range []string{"a", "b"} {
		if err := b.step(ctx, "job", []string{"exec", name, "sh", "-c", start, "sh", jobDir(n)}, ""); err != nil {
			t.Fatal(err)
		}
	}
	res, err := b.run(ctx, "exec", name, "sh", "-c", stopJobScript, "sh", jobDir("a"), StoppedForDiskText("here"), "1")
	if err != nil || res.ExitCode != 0 {
		t.Fatalf("%v exit %d\n%s", err, res.ExitCode, res.Stderr)
	}
	out, err := b.run(ctx, "exec", name, "sh", "-c", `cat "$1/step.log"; cat "$1/runner.log"; test ! -e "$1/_work" && echo gone; ps -eo stat=,comm= | awk '$1!~/^Z/ && $2=="sleep"' | wc -l`, "sh", jobDir("a"))
	if err != nil {
		t.Fatal(err)
	}
	// The words are in the step's log and in the runner's log; the other runner's two sleeps live.
	want := StoppedForDiskText("here") + "\n" + StoppedForDiskText("here") + "\ngone\n3\n"
	if out.Stdout != want {
		t.Fatalf("got %q, want %q", out.Stdout, want)
	}
}
