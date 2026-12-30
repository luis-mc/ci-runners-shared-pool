package agent

import (
	"context"
	"errors"
	"io/fs"
	"strings"
	"sync"
	"testing"
	"testing/fstest"
	"time"

	agentv1 "github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/gen/agent/v1"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/load"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/machines"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runnercache"
)

type fixRule struct {
	prefix string
	res    load.Result
	ok     bool
	// then, when set, replaces the rule after the first use (an engine that comes up).
	then *fixRule
}

// fixSys is a table-driven Sys for the fix actions.
type fixSys struct {
	mu    sync.Mutex
	goos  string
	files map[string]bool
	rules []*fixRule
	calls []string
}

func (f *fixSys) GOOS() string                       { return f.goos }
func (f *fixSys) ReadFile(string) (string, error)    { return "", errors.New("no") }
func (f *fixSys) Exists(p string) bool               { return f.files[p] }
func (f *fixSys) NumCPU() int                        { return 2 }
func (f *fixSys) WinMemory() (float64, int64, error) { return 0, 0, load.ErrNoWindows }
func (f *fixSys) WinTimes() (load.Counters, error)   { return load.Counters{}, load.ErrNoWindows }
func (f *fixSys) Now() time.Time                     { return time.Now() }
func (f *fixSys) Hostname() (string, error)          { return "h", nil }
func (f *fixSys) Disk(string) (int64, int64, error)  { return 1, 1, nil }
func (f *fixSys) ReadWritable(string) bool           { return false }
func (f *fixSys) Arch() string                       { return "x64" }
func (f *fixSys) Run(argv []string) (load.Result, bool) {
	f.mu.Lock()
	defer f.mu.Unlock()
	cmd := strings.Join(argv, " ")
	f.calls = append(f.calls, cmd)
	for _, r := range f.rules {
		if strings.HasPrefix(cmd, r.prefix) {
			res, ok := r.res, r.ok
			if r.then != nil {
				*r = *r.then
			}
			return res, ok
		}
	}
	return load.Result{}, false
}
func (f *fixSys) ran(prefix string) bool {
	f.mu.Lock()
	defer f.mu.Unlock()
	for _, c := range f.calls {
		if strings.HasPrefix(c, prefix) {
			return true
		}
	}
	return false
}

func okRule(prefix, out string) *fixRule {
	return &fixRule{prefix: prefix, res: load.Result{Out: out}, ok: true}
}
func codeRule(prefix string, code int, out string) *fixRule {
	return &fixRule{prefix: prefix, res: load.Result{Code: code, Out: out}, ok: true}
}

// engineDown makes `docker version` fail now and answer after the first start.
func engineThatComesUp(startPrefix string) []*fixRule {
	up := okRule("docker version", "27.0.1")
	return []*fixRule{
		{prefix: "docker version", res: load.Result{Code: 1}, ok: true, then: up},
		okRule(startPrefix, ""),
	}
}

type fakeNet struct {
	mu      sync.Mutex
	woke    []string
	wakeErr error
	answers bool
	probed  []string
}

func (n *fakeNet) Wake(mac string) error {
	n.mu.Lock()
	n.woke = append(n.woke, mac)
	n.mu.Unlock()
	return n.wakeErr
}
func (n *fakeNet) Answers(_ context.Context, ip string, _ time.Duration) bool {
	n.mu.Lock()
	n.probed = append(n.probed, ip)
	n.mu.Unlock()
	return n.answers
}

// sent collects what the agent sends.
type sent struct {
	mu   sync.Mutex
	msgs []*agentv1.SessionRequest
}

func (s *sent) out(m *agentv1.SessionRequest) error {
	s.mu.Lock()
	s.msgs = append(s.msgs, m)
	s.mu.Unlock()
	return nil
}
func (s *sent) fix(t *testing.T) *agentv1.FixResult {
	t.Helper()
	s.mu.Lock()
	defer s.mu.Unlock()
	for _, m := range s.msgs {
		if r := m.GetFixResult(); r != nil {
			return r
		}
	}
	t.Fatal("no FixResult sent")
	return nil
}

func newFixLink(sys Sys, cfg Config) (*link, *sent) {
	s := &sent{}
	cfg.Sys = sys
	cfg.FixSleep = func(time.Duration) {}
	cfg.defaults()
	return &link{cfg: cfg, out: s.out, facts: &agentv1.Facts{Os: "linux"}}, s
}

func TestStartEngineLinux(t *testing.T) {
	sys := &fixSys{goos: "linux", rules: append(engineThatComesUp("systemctl start docker"), okRule("systemctl cat docker.service", "[Unit]"))}
	l, s := newFixLink(sys, Config{})
	l.startEngine(t.Context(), &agentv1.StartEngine{CommandId: "c1"})
	r := s.fix(t)
	if !r.GetOk() || r.GetOutcome() != FixDone || r.GetCommandId() != "c1" {
		t.Fatalf("result %v", r)
	}
	if !sys.ran("systemctl start docker") {
		t.Fatalf("calls %v", sys.calls)
	}
}

func TestStartEngineLinuxPodman(t *testing.T) {
	sys := &fixSys{goos: "linux", rules: append(engineThatComesUp("systemctl start podman.socket"),
		codeRule("systemctl cat docker.service", 1, ""), okRule("systemctl cat podman.socket", "[Unit]"))}
	l, s := newFixLink(sys, Config{})
	l.startEngine(t.Context(), &agentv1.StartEngine{CommandId: "c1"})
	if r := s.fix(t); !r.GetOk() || !sys.ran("systemctl start podman.socket") {
		t.Fatalf("result %v calls %v", r, sys.calls)
	}
}

func TestStartEngineLinuxNothingInstalled(t *testing.T) {
	sys := &fixSys{goos: "linux", rules: []*fixRule{codeRule("docker version", 1, ""), codeRule("systemctl cat", 1, "")}}
	l, s := newFixLink(sys, Config{})
	l.startEngine(t.Context(), &agentv1.StartEngine{CommandId: "c1"})
	if r := s.fix(t); r.GetOutcome() != FixNotSupported || r.GetOk() || r.GetReason() == "" {
		t.Fatalf("result %v", r)
	}
}

func TestStartEngineMacColimaAndApp(t *testing.T) {
	sys := &fixSys{goos: "darwin", rules: append(engineThatComesUp("colima start"), okRule("colima version", "colima 0.8"))}
	l, s := newFixLink(sys, Config{})
	l.startEngine(t.Context(), &agentv1.StartEngine{CommandId: "c1"})
	if r := s.fix(t); !r.GetOk() || !sys.ran("colima start") {
		t.Fatalf("colima: %v %v", r, sys.calls)
	}
	sys2 := &fixSys{goos: "darwin", files: map[string]bool{"/Applications/Docker.app": true},
		rules: append(engineThatComesUp("open -a Docker"), codeRule("colima version", 127, ""))}
	l2, s2 := newFixLink(sys2, Config{})
	l2.startEngine(t.Context(), &agentv1.StartEngine{CommandId: "c2"})
	if r := s2.fix(t); !r.GetOk() || !sys2.ran("open -a Docker") {
		t.Fatalf("app: %v %v", r, sys2.calls)
	}
}

func TestStartEngineWindowsServiceAndDesktop(t *testing.T) {
	sys := &fixSys{goos: "windows", rules: append(engineThatComesUp("sc start docker"), okRule("sc query docker", "STATE: 1 STOPPED"))}
	l, s := newFixLink(sys, Config{})
	l.startEngine(t.Context(), &agentv1.StartEngine{CommandId: "c1"})
	if r := s.fix(t); !r.GetOk() || !sys.ran("sc start docker") {
		t.Fatalf("service: %v %v", r, sys.calls)
	}
	// Docker Desktop only: no docker service. The agent starts it in the session of the person signed in, with a
	// one-shot task that needs no password, and removes the task after.
	const exe = `C:\Program Files\Docker\Docker\Docker Desktop.exe`
	desk := func(user string) *fixSys {
		return &fixSys{goos: "windows", files: map[string]bool{exe: true}, rules: append(engineThatComesUp("schtasks /Run"),
			codeRule("sc query docker", 1060, ""), okRule("powershell", user), okRule("schtasks /Create", ""), okRule("schtasks /Delete", ""))}
	}
	sys2 := desk("GAMEROOMPC\\luis\r\n")
	l2, s2 := newFixLink(sys2, Config{})
	l2.startEngine(t.Context(), &agentv1.StartEngine{CommandId: "c2"})
	if r := s2.fix(t); !r.GetOk() {
		t.Fatalf("desktop: %v %v", r, sys2.calls)
	}
	var create string
	for _, c := range sys2.calls {
		if strings.HasPrefix(c, "schtasks /Create") {
			create = c
		}
	}
	for _, want := range []string{"/RU GAMEROOMPC\\luis", "/IT", "/TN crsp-start-docker-desktop"} {
		if !strings.Contains(create, want) {
			t.Fatalf("create %q lacks %q", create, want)
		}
	}
	if strings.Contains(create, "/RP") || !sys2.ran("schtasks /Run /TN crsp-start-docker-desktop") || !sys2.ran("schtasks /Delete /F /TN crsp-start-docker-desktop") {
		t.Fatalf("calls %v", sys2.calls)
	}
	// Nobody signed in, or Docker Desktop not installed: not_supported with a plain reason, nothing is created.
	for name, sys := range map[string]*fixSys{
		"nobody":  desk("\r\n"),
		"odd":     desk("evil user; calc"),
		"missing": {goos: "windows", rules: []*fixRule{codeRule("docker version", 1, ""), codeRule("sc query docker", 1060, "")}},
	} {
		l, s := newFixLink(sys, Config{})
		l.startEngine(t.Context(), &agentv1.StartEngine{CommandId: "c3"})
		if r := s.fix(t); r.GetOutcome() != FixNotSupported || r.GetReason() == "" {
			t.Fatalf("%s: %v", name, r)
		}
		if sys.ran("schtasks") {
			t.Fatalf("%s: must not create a task: %v", name, sys.calls)
		}
	}
	// The plain reasons differ: nobody at the screen, an unusable account name, Docker Desktop missing.
	for name, c := range map[string]struct {
		sys  *fixSys
		want string
	}{
		"nobody":  {desk("\r\n"), "nobody is at the screen"},
		"odd":     {desk("evil user; calc"), "name crsp cannot use"},
		"unicode": {desk("PC\\José"), ""},
		"missing": {&fixSys{goos: "windows", rules: []*fixRule{codeRule("docker version", 1, ""), codeRule("sc query docker", 1060, "")}}, "Docker Desktop is not installed"},
	} {
		l, s := newFixLink(c.sys, Config{})
		l.startEngine(t.Context(), &agentv1.StartEngine{CommandId: "c5"})
		r := s.fix(t)
		if c.want == "" {
			if r.GetOutcome() == FixNotSupported {
				t.Fatalf("%s: a Unicode name must be accepted: %v", name, r)
			}
			continue
		}
		if r.GetOutcome() != FixNotSupported || !strings.Contains(r.GetReason(), c.want) {
			t.Fatalf("%s: %v", name, r)
		}
	}
	// The task could not be made: failed with the reason, and the task is still removed.
	sys4 := desk("GAMEROOMPC\\luis")
	sys4.rules = append([]*fixRule{codeRule("schtasks /Create", 1, "ERROR: Access is denied.\n")}, sys4.rules...)
	l4, s4 := newFixLink(sys4, Config{})
	l4.startEngine(t.Context(), &agentv1.StartEngine{CommandId: "c4"})
	if r := s4.fix(t); r.GetOutcome() != FixFailed || !strings.Contains(r.GetReason(), "Access is denied") || sys4.ran("schtasks /Run") {
		t.Fatalf("denied: %v %v", r, sys4.calls)
	}
}

func TestStartEngineFailsAndAlreadyUp(t *testing.T) {
	sys := &fixSys{goos: "linux", rules: []*fixRule{codeRule("docker version", 1, ""), okRule("systemctl cat docker.service", ""), codeRule("systemctl start docker", 5, "Unit docker.service not found\n")}}
	l, s := newFixLink(sys, Config{})
	l.startEngine(t.Context(), &agentv1.StartEngine{CommandId: "c1"})
	if r := s.fix(t); r.GetOutcome() != FixFailed || !strings.Contains(r.GetReason(), "not found") {
		t.Fatalf("%v", r)
	}
	up := &fixSys{goos: "linux", rules: []*fixRule{okRule("docker version", "27.0.1")}}
	l2, s2 := newFixLink(up, Config{})
	l2.startEngine(t.Context(), &agentv1.StartEngine{CommandId: "c2"})
	if r := s2.fix(t); !r.GetOk() || up.ran("systemctl start") {
		t.Fatalf("already up: %v %v", r, up.calls)
	}
}

func TestParseReclaimed(t *testing.T) {
	for in, want := range map[string]int64{
		"Total reclaimed space: 1.5GB": 1_500_000_000, "Total reclaimed space: 0B": 0, "Total reclaimed space: 200MB\n": 200_000_000,
		"nothing": 0, "total reclaimed space: 2GiB": 2 << 30,
	} {
		if got := parseReclaimed(in); got != want {
			t.Errorf("%q: %d want %d", in, got, want)
		}
	}
}

// memFS is a runnercache.FS over an in-memory tree.
type memFS struct {
	mu sync.Mutex
	m  fstest.MapFS
	// real maps a path to where its links resolve to; a path not in it resolves to itself.
	real map[string]string
}

// Lstat is Stat: a MapFS entry with ModeSymlink is described, never followed.
func (f *memFS) Lstat(p string) (fs.FileInfo, error) { return fs.Lstat(f.m, p) }
func (f *memFS) EvalSymlinks(p string) (string, error) {
	if r, ok := f.real[p]; ok {
		return r, nil
	}
	return p, nil
}

func (f *memFS) ReadDir(d string) ([]fs.DirEntry, error) { return fs.ReadDir(f.m, d) }
func (f *memFS) Stat(p string) (fs.FileInfo, error)      { return fs.Stat(f.m, p) }
func (f *memFS) RemoveAll(p string) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	for k := range f.m {
		if k == p || strings.HasPrefix(k, p+"/") {
			delete(f.m, k)
		}
	}
	return nil
}
func (f *memFS) has(p string) bool { _, err := fs.Lstat(f.m, p); return err == nil }

type fakeRunners []CacheRunner

func (r fakeRunners) Runners(context.Context) ([]CacheRunner, error) { return r, nil }

func cleanFixture(goos string) (*fixSys, *memFS, Config) {
	sys := &fixSys{goos: goos, rules: []*fixRule{
		okRule("docker version", "27.0.1"),
		okRule("docker image prune --all --force --filter label=crsp.image-key --filter until=168h", "Total reclaimed space: 2GB"),
		okRule("docker builder prune --all --force", "Total reclaimed space: 500MB"),
	}}
	mem := &memFS{m: fstest.MapFS{
		"r/a/_work/job1/file":   {Data: make([]byte, 1000)},
		"r/a/_work/job2/file":   {Data: make([]byte, 500)},
		"r/a/keep/user.txt":     {Data: []byte("user data")},
		"r/b/_work/running/big": {Data: make([]byte, 7000)},
	}}
	return sys, mem, Config{CacheFS: mem, Caches: fakeRunners{{Name: "a", Folder: "r/a"}, {Name: "b", Folder: "r/b"}}}
}

func TestCleanDiskEveryOS(t *testing.T) {
	for _, goos := range []string{"linux", "darwin", "windows"} {
		t.Run(goos, func(t *testing.T) {
			sys, mem, cfg := cleanFixture(goos)
			l, s := newFixLink(sys, cfg)
			// A job runs on runner b: its work folder stays.
			l.cfg.Gate.mu.Lock()
			l.cfg.Gate.running = map[string]machines.JobRef{"k": {RunnerName: "b"}}
			l.cfg.Gate.mu.Unlock()
			l.cleanDisk(t.Context(), &agentv1.CleanDisk{CommandId: "c1"})
			r := s.fix(t)
			if !r.GetOk() || r.GetBytesFreed() != 2_000_000_000+500_000_000+1500 {
				t.Fatalf("result %v", r)
			}
			if mem.has("r/a/_work/job1") || mem.has("r/a/_work/job2") {
				t.Fatal("finished work folders stay")
			}
			if !mem.has("r/a/keep/user.txt") {
				t.Fatal("user data was removed")
			}
			if !mem.has("r/b/_work/running/big") {
				t.Fatal("the work folder of a runner with a job was removed")
			}
			if sys.ran("docker volume") || sys.ran("docker system prune") {
				t.Fatalf("volumes or system prune ran: %v", sys.calls)
			}
		})
	}
}

func TestCleanDiskOnlyChosenTargetsAndEngineDown(t *testing.T) {
	sys, _, cfg := cleanFixture("linux")
	l, s := newFixLink(sys, cfg)
	l.cleanDisk(t.Context(), &agentv1.CleanDisk{CommandId: "c1", Targets: []agentv1.CleanTarget{agentv1.CleanTarget_CLEAN_TARGET_BUILD_CACHE}})
	if r := s.fix(t); r.GetBytesFreed() != 500_000_000 || sys.ran("docker image prune") {
		t.Fatalf("%v %v", r, sys.calls)
	}
	down := &fixSys{goos: "linux", rules: []*fixRule{codeRule("docker version", 1, "")}}
	l2, s2 := newFixLink(down, Config{})
	l2.cleanDisk(t.Context(), &agentv1.CleanDisk{CommandId: "c2", Targets: []agentv1.CleanTarget{agentv1.CleanTarget_CLEAN_TARGET_IMAGES}})
	if r := s2.fix(t); r.GetOutcome() != FixFailed || down.ran("docker image prune") {
		t.Fatalf("%v", r)
	}
}

func peerMsg(mac, ip string) *agentv1.PeerReconnect {
	return &agentv1.PeerReconnect{CommandId: "c1", TargetMachineId: "m2", Mac: mac, Ip: ip, WaitSeconds: 1}
}

func TestPeerReconnectWakeThenRestart(t *testing.T) {
	for _, goos := range []string{"linux", "darwin", "windows"} {
		t.Run(goos, func(t *testing.T) {
			nw := &fakeNet{answers: true}
			sys := &fixSys{goos: goos, rules: []*fixRule{okRule("restart-agent-m2", "")}}
			l, s := newFixLink(sys, Config{FixNet: nw, PeerRestart: PeerRestart{"m2": {"restart-agent-m2", "--now"}}})
			l.peerReconnect(t.Context(), peerMsg("AA-BB-CC-DD-EE-FF", "192.168.1.20"))
			r := s.fix(t)
			if !r.GetOk() || !r.GetWakeSent() || !r.GetHostAnswered() || !r.GetAgentRestarted() {
				t.Fatalf("%v", r)
			}
			if len(nw.woke) != 1 || nw.woke[0] != "aa:bb:cc:dd:ee:ff" || nw.probed[0] != "192.168.1.20" {
				t.Fatalf("%v %v", nw.woke, nw.probed)
			}
		})
	}
}

func TestPeerReconnectWithoutApprovedPathReportsAndFallsBack(t *testing.T) {
	nw := &fakeNet{answers: true}
	sys := &fixSys{goos: "linux"}
	l, s := newFixLink(sys, Config{FixNet: nw})
	l.peerReconnect(t.Context(), peerMsg("aa:bb:cc:dd:ee:ff", "10.0.0.5"))
	r := s.fix(t)
	if r.GetOk() || !r.GetWakeSent() || !r.GetHostAnswered() || r.GetAgentRestarted() || r.GetOutcome() != FixFailed {
		t.Fatalf("%v", r)
	}
	if len(sys.calls) != 0 {
		t.Fatalf("no command may run without an approved path: %v", sys.calls)
	}
}

func TestPeerReconnectHostDoesNotAnswerOrBadInput(t *testing.T) {
	nw := &fakeNet{}
	l, s := newFixLink(&fixSys{goos: "linux"}, Config{FixNet: nw, PeerRestart: PeerRestart{"m2": {"x"}}})
	l.peerReconnect(t.Context(), peerMsg("aa:bb:cc:dd:ee:ff", "172.16.0.9"))
	if r := s.fix(t); !r.GetWakeSent() || r.GetHostAnswered() || r.GetOk() {
		t.Fatalf("%v", r)
	}
	for _, c := range []struct{ mac, ip string }{
		{"not-a-mac", "10.0.0.5"}, {"aa:bb:cc:dd:ee:ff", "8.8.8.8"}, {"aa:bb:cc:dd:ee:ff", "example.com"},
		{"ff:ff:ff:ff:ff:ff", "10.0.0.5"}, {"aa:bb:cc:dd:ee:ff", "127.0.0.1"},
	} {
		n2 := &fakeNet{answers: true}
		l2, s2 := newFixLink(&fixSys{goos: "linux"}, Config{FixNet: n2})
		l2.peerReconnect(t.Context(), peerMsg(c.mac, c.ip))
		if r := s2.fix(t); r.GetOk() || len(n2.woke) != 0 || len(n2.probed) != 0 {
			t.Fatalf("%v: %v", c, r)
		}
	}
	nw3 := &fakeNet{wakeErr: errors.New("network down")}
	l3, s3 := newFixLink(&fixSys{goos: "linux"}, Config{FixNet: nw3})
	l3.peerReconnect(t.Context(), peerMsg("aa:bb:cc:dd:ee:ff", "10.0.0.5"))
	if r := s3.fix(t); r.GetOk() || r.GetWakeSent() {
		t.Fatalf("%v", r)
	}
}

func TestNetworkFactsPerOS(t *testing.T) {
	lin := &fixSys{goos: "linux", rules: []*fixRule{
		okRule("ip -o link", "1: lo: <LOOPBACK> mtu 65536 link/loopback 00:00:00:00:00:00 brd 00:00:00:00:00:00\n2: eth0: <UP> mtu 1500 link/ether AA:BB:CC:DD:EE:01 brd ff:ff:ff:ff:ff:ff\n3: docker0: <UP> link/ether 02:42:ac:11:00:01 brd ff:ff:ff:ff:ff:ff\n"),
		okRule("ip -o -4 addr", "1: lo    inet 127.0.0.1/8 scope host lo\n2: eth0    inet 192.168.1.5/24 brd 192.168.1.255 scope global eth0\n3: docker0    inet 172.17.0.1/16 scope global docker0\n"),
	}}
	f := &agentv1.Facts{}
	applyNetwork(f, lin)
	if len(f.MacAddresses) != 1 || f.MacAddresses[0] != "aa:bb:cc:dd:ee:01" || len(f.IpAddresses) != 1 || f.IpAddresses[0] != "192.168.1.5" {
		t.Fatalf("linux %v %v", f.MacAddresses, f.IpAddresses)
	}
	win := &fixSys{goos: "windows", rules: []*fixRule{okRule("powershell", "AA-BB-CC-DD-EE-02|192.168.1.6,169.254.1.1\n")}}
	f = &agentv1.Facts{}
	applyNetwork(f, win)
	if len(f.MacAddresses) != 1 || f.MacAddresses[0] != "aa:bb:cc:dd:ee:02" || len(f.IpAddresses) != 1 || f.IpAddresses[0] != "192.168.1.6" {
		t.Fatalf("windows %v %v", f.MacAddresses, f.IpAddresses)
	}
	mac := &fixSys{goos: "darwin", rules: []*fixRule{okRule("ifconfig", "lo0: flags=8049<UP>\n\tinet 127.0.0.1 netmask 0xff000000\nen0: flags=8863<UP>\n\tether aa:bb:cc:dd:ee:03\n\tinet 10.0.0.7 netmask 0xffffff00 broadcast 10.0.0.255\nutun0: flags=8051\n\tinet 100.64.0.1 --> 100.64.0.1\n")}}
	f = &agentv1.Facts{}
	applyNetwork(f, mac)
	if len(f.MacAddresses) != 1 || f.MacAddresses[0] != "aa:bb:cc:dd:ee:03" || len(f.IpAddresses) != 1 || f.IpAddresses[0] != "10.0.0.7" {
		t.Fatalf("mac %v %v", f.MacAddresses, f.IpAddresses)
	}
}

// Guard 3: Clean up never follows a link or junction and never leaves the runner folder.
func TestCleanDiskNeverFollowsLinks(t *testing.T) {
	link := func() *fstest.MapFile { return &fstest.MapFile{Mode: fs.ModeSymlink, Data: []byte("/etc")} }
	junction := func() *fstest.MapFile { return &fstest.MapFile{Mode: fs.ModeIrregular} }
	cases := map[string]struct {
		files fstest.MapFS
		real  map[string]string
		gone  []string // removed
		kept  []string // untouched
	}{
		"entry is a symlink": {
			files: fstest.MapFS{"r/a/_work/lnk": link(), "r/a/_work/ok/f": {Data: []byte("x")}, "outside/secret": {Data: []byte("s")}},
			gone:  []string{"r/a/_work/ok"}, kept: []string{"r/a/_work/lnk", "outside/secret"},
		},
		"entry is a junction": {
			files: fstest.MapFS{"r/a/_work/j": junction(), "outside/secret": {Data: []byte("s")}},
			kept:  []string{"r/a/_work/j", "outside/secret"},
		},
		"link deep inside an entry": {
			files: fstest.MapFS{"r/a/_work/job/deep/lnk": link(), "r/a/_work/job/f": {Data: []byte("x")}},
			kept:  []string{"r/a/_work/job/f", "r/a/_work/job/deep/lnk"},
		},
		"work folder is a link": {
			files: fstest.MapFS{"r/a/_work": link(), "outside/secret": {Data: []byte("s")}},
			kept:  []string{"r/a/_work", "outside/secret"},
		},
		"work folder resolves outside the runner folder": {
			files: fstest.MapFS{"r/a/_work/job/f": {Data: []byte("x")}},
			real:  map[string]string{"r/a/_work": "/data/other/_work"},
			kept:  []string{"r/a/_work/job/f"},
		},
		"runner folder is a link to another place": {
			files: fstest.MapFS{"r/a/_work/job/f": {Data: []byte("x")}},
			real:  map[string]string{"r/a": "/data/x", "r/a/_work": "/data/x/other"},
			kept:  []string{"r/a/_work/job/f"},
		},
	}
	for name, c := range cases {
		t.Run(name, func(t *testing.T) {
			sys := &fixSys{goos: "linux", rules: []*fixRule{okRule("docker version", "27")}}
			mem := &memFS{m: c.files, real: c.real}
			l, s := newFixLink(sys, Config{CacheFS: mem, Caches: fakeRunners{{Name: "a", Folder: "r/a"}}})
			l.cleanDisk(t.Context(), &agentv1.CleanDisk{CommandId: "c1", Targets: []agentv1.CleanTarget{agentv1.CleanTarget_CLEAN_TARGET_RUNNER_WORK}})
			r := s.fix(t)
			if len(c.gone) == 0 && r.GetBytesFreed() != 0 {
				t.Fatalf("freed %d bytes", r.GetBytesFreed())
			}
			for _, p := range c.kept {
				if !mem.has(p) {
					t.Errorf("%s was removed", p)
				}
			}
			for _, p := range c.gone {
				if mem.has(p) {
					t.Errorf("%s stayed", p)
				}
			}
			if r.GetOutcome() != FixFailed {
				t.Errorf("a refused link must be told, got %v", r)
			}
		})
	}
}

// Guard 3: a file system that cannot tell links apart is never cleaned.
type noLinkFS struct{ fs runnercache.FS }

func (n noLinkFS) ReadDir(d string) ([]fs.DirEntry, error) { return n.fs.ReadDir(d) }
func (n noLinkFS) Stat(p string) (fs.FileInfo, error)      { return n.fs.Stat(p) }
func (n noLinkFS) RemoveAll(p string) error                { return n.fs.RemoveAll(p) }

func TestCleanDiskFailsClosedWithoutLstat(t *testing.T) {
	sys := &fixSys{goos: "linux", rules: []*fixRule{okRule("docker version", "27")}}
	mem := &memFS{m: fstest.MapFS{"r/a/_work/job/f": {Data: []byte("x")}}}
	l, s := newFixLink(sys, Config{CacheFS: noLinkFS{mem}, Caches: fakeRunners{{Name: "a", Folder: "r/a"}}})
	l.cleanDisk(t.Context(), &agentv1.CleanDisk{CommandId: "c1", Targets: []agentv1.CleanTarget{agentv1.CleanTarget_CLEAN_TARGET_RUNNER_WORK}})
	if r := s.fix(t); r.GetOutcome() != FixFailed || !mem.has("r/a/_work/job/f") {
		t.Fatalf("%v", r)
	}
}

// Image prune removes only crsp images older than the age; the default is 7 days.
func TestImagePruneOnlyOldCrspImages(t *testing.T) {
	want := "image prune --all --force --filter label=crsp.image-key --filter until=168h"
	if got := strings.Join(imagePruneArgs(0), " "); got != want {
		t.Fatalf("default: %q", got)
	}
	if got := strings.Join(imagePruneArgs(48*time.Hour), " "); !strings.HasSuffix(got, "until=48h") || !strings.Contains(got, "label=crsp.image-key") {
		t.Fatalf("48h: %q", got)
	}
	if got := strings.Join(imagePruneArgs(time.Second), " "); !strings.HasSuffix(got, "until=1h") {
		t.Fatalf("a tiny age must be raised to 1h: %q", got)
	}
	sys, _, cfg := cleanFixture("linux")
	sys.rules = append([]*fixRule{okRule("docker image prune --all --force --filter label=crsp.image-key --filter until=168h", "Total reclaimed space: 2GB")}, sys.rules...)
	l, s := newFixLink(sys, cfg)
	l.cleanDisk(t.Context(), &agentv1.CleanDisk{CommandId: "c1", Targets: []agentv1.CleanTarget{agentv1.CleanTarget_CLEAN_TARGET_IMAGES}})
	if r := s.fix(t); !r.GetOk() || !sys.ran("docker image prune --all --force --filter label=crsp.image-key --filter until=168h") {
		t.Fatalf("%v %v", r, sys.calls)
	}
}

// CRSP842: the new machine report goes out BEFORE the answer, or the controller's check right after the answer
// reads the old report and calls a start that worked a failure.
func TestStartEngineSendsTheReportBeforeTheAnswer(t *testing.T) {
	sys := &fixSys{goos: "linux", rules: append(engineThatComesUp("systemctl start docker"), okRule("systemctl cat docker.service", "[Unit]"))}
	l, s := newFixLink(sys, Config{})
	l.startEngine(t.Context(), &agentv1.StartEngine{CommandId: "c1"})
	l.bg.Wait()
	s.mu.Lock()
	defer s.mu.Unlock()
	rep, ans := -1, -1
	for i, m := range s.msgs {
		if m.GetMachineReport() != nil && rep < 0 {
			rep = i
		}
		if m.GetFixResult() != nil {
			ans = i
		}
	}
	if rep < 0 || ans < 0 || rep > ans {
		t.Fatalf("report at %d, answer at %d: the report must come first", rep, ans)
	}
}
