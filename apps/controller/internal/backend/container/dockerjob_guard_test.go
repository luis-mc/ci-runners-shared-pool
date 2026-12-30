package container

import (
	"errors"
	"slices"
	"strings"
	"testing"
)

func goodDaemon(t *testing.T) ([]string, DaemonSpec) {
	t.Helper()
	d := DaemonSpec{Key: "k1", UID: 64001, Image: "crsp-dockerd:abc123abc123", SeccompPath: "/mnt/c/x/seccomp/" + SeccompFileName(),
		AppArmor: true, MemoryMB: 1024, CPUs: 2, CPUSet: "0-1", Mounts: []string{"type=bind,src=/c/a,dst=/cache"}, Mirror: "http://10.0.0.5:5000"}
	a, err := DaemonArgs(d)
	if err != nil {
		t.Fatal(err)
	}
	return a, d
}

// R5.232 / R6.1: the guard of the daemon container is an allow list. Each change below is refused.
func TestCheckDaemonArgsRefuses(t *testing.T) {
	good, d := goodDaemon(t)
	with := func(extra ...string) []string { // flags go before the image
		i := slices.Index(good, d.Image)
		return slices.Concat(good[:i], extra, good[i:])
	}
	swap := func(from, to string) []string {
		a := slices.Clone(good)
		i := slices.Index(a, from)
		if i < 0 {
			t.Fatalf("%q not in args", from)
		}
		a[i] = to
		return a
	}
	cases := map[string][]string{
		"privileged":         with("--privileged"),
		"host network":       swap("container:"+DockerJobName("k1"), "host"),
		"another container":  swap("container:"+DockerJobName("k1"), "container:crsp-job-other"),
		"extra capability":   with("--cap-add", "SYS_ADMIN"),
		"another device":     with("--device", "/dev/kvm"),
		"unconfined seccomp": swap("seccomp="+d.SeccompPath, "seccomp=unconfined"),
		"foreign profile":    swap("seccomp="+d.SeccompPath, "seccomp=/etc/evil.json"),
		"unconfined label":   with("--security-opt", "label=disable"),
		"host socket":        with("-v", "/var/run/docker.sock:/var/run/docker.sock"),
		"foreign volume":     with("-v", "crsp-jobdata-other:"+DaemonData),
		"host path":          with("-v", "/etc:/etc"),
		"root user":          swap("64001:64001", "0:0"),
		"pid host":           with("--pid", "host"),
		"published port":     with("-p", "5432:5432"),
		"other env":          with("-e", "DOCKER_HOST=tcp://x:2375"),
		"foreign mount":      with("--mount", "type=bind,src=/,dst=/host"),
		"restart":            swap("no", "always"),
		"unknown flag":       with("--ipc", "host"),
		"daemon arg":         append(slices.Clone(good), "--host=tcp://0.0.0.0:2375"),
		"mirror shell":       append(slices.Clone(good), "--registry-mirror=http://a;rm"),
	}
	for name, args := range cases {
		err := CheckDaemonArgs(args, "k1", 64001, d.Mounts)
		if !errors.Is(err, ErrUnsafeRun) {
			t.Errorf("%s: err = %v, want ErrUnsafeRun\n%s", name, err, strings.Join(args, " "))
		}
	}
	if err := CheckDaemonArgs(good, "k1", 64001, d.Mounts); err != nil {
		t.Errorf("the good arguments are refused: %v", err)
	}
	if err := CheckDaemonArgs(good, "k2", 64001, d.Mounts); err == nil {
		t.Error("the arguments of another key pass")
	}
	if err := CheckDaemonArgs(good, "k1", 0, d.Mounts); err == nil {
		t.Error("a root daemon passes")
	}
}

// CheckRunArgs is not loosened: the job container of a pair still passes it, and the daemon's own
// arguments do not (R6.1).
func TestRunGuardStaysStrictForTheDaemon(t *testing.T) {
	good, _ := goodDaemon(t)
	if err := CheckRunArgs(good); err == nil {
		t.Fatal("CheckRunArgs accepts the daemon's arguments")
	}
	a, err := RunArgs(PoolSpec{Owner: "o", Repo: "r", ImageTag: "img", ImageKey: "k", UID: 64001, Pair: &PairSpec{Key: "k1"}})
	if err != nil {
		t.Fatal(err)
	}
	joined := strings.Join(a, " ")
	for _, want := range []string{"--name " + DockerJobName("k1"), "--label " + LabelDockerJob + "=k1", "--restart no", "-v crsp-jobhome-k1:" + RunnerHome,
		"-v crsp-jobtmp-k1:/tmp", "-v crsp-jobsock-k1:" + EngineDirInJob} {
		if !strings.Contains(joined, want) {
			t.Errorf("the job container lacks %q: %s", want, joined)
		}
	}
	if _, err := RunArgs(PoolSpec{Owner: "o", Repo: "r", ImageTag: "img", ImageKey: "k", Pair: &PairSpec{Key: "Bad Key"}}); err == nil {
		t.Error("a bad key names a container")
	}
}

func TestPairVolumesAreTmpfsOwnedByTheUID(t *testing.T) {
	calls := VolumeArgs("k1", 64001, 4096)
	if len(calls) != 4 {
		t.Fatalf("calls = %v", calls)
	}
	home := strings.Join(calls[0], " ")
	for _, want := range []string{"volume create", "--label " + LabelDockerJob + "=k1", "type=tmpfs", "uid=64001", "gid=64001", "crsp-jobhome-k1"} {
		if !strings.Contains(home, want) {
			t.Errorf("home volume lacks %q: %s", want, home)
		}
	}
	if strings.Contains(strings.Join(calls[3], " "), "tmpfs") {
		t.Errorf("the image store is on disk, not RAM: %v", calls[3])
	}
}

// The data owner step is root with one capability and no network, and names only its own volume.
func TestDataOwnArgsAreNarrow(t *testing.T) {
	a := strings.Join(DataOwnArgs("k1", 64001, "img"), " ")
	for _, want := range []string{"--network none", "--cap-drop " + CapDrop, "--cap-add CHOWN", "--read-only", "-v crsp-jobdata-k1:" + DaemonData, "--entrypoint chown img 64001:64001 " + DaemonData} {
		if !strings.Contains(a, want) {
			t.Errorf("lacks %q: %s", want, a)
		}
	}
	for _, bad := range []string{"--privileged", "docker.sock", "--device"} {
		if strings.Contains(a, bad) {
			t.Errorf("holds %q", bad)
		}
	}
}

// A Windows temp folder has short names (RUNNER~1) and may have a user name with a space or a bracket.
func TestSeccompPathAcceptsWindowsFolders(t *testing.T) {
	for _, p := range []string{`C:\Users\RUNNER~1\AppData\Local\Temp\crsp-image-build\seccomp\crsp-dockerd-0123456789ab.json`,
		`/mnt/c/Users/Luis Carvalho/Temp/crsp-dockerd-0123456789ab.json`, `C:\Users\a(b)@x+y\crsp-dockerd-0123456789ab.json`} {
		if !seccompPathRe.MatchString(p) {
			t.Errorf("refused %s", p)
		}
	}
	for _, p := range []string{`/tmp/x;rm/crsp-dockerd-0123456789ab.json`, `/tmp/crsp-dockerd-0123456789ab.json,x`, "/tmp/$(x)/crsp-dockerd-0123456789ab.json", `/tmp/crsp-dockerd-0123456789ab.json `} {
		if seccompPathRe.MatchString(p) {
			t.Errorf("accepted %s", p)
		}
	}
}
