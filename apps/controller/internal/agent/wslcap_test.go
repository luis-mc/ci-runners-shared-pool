package agent_test

import (
	"errors"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"unicode/utf16"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/agent"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/load"
)

// fakeWSLOS is an in-memory host: no real file, no real wsl.exe.
type fakeWSLOS struct {
	file, backup           *string
	jobs                   int
	session                bool
	sessionErr             error
	writeErr, shutdownErr  error
	partialOnWriteFailure  bool
	total                  int64
	cpus                   int
	shutdowns, writes      int
	backups, restores, rms int
}

func newFakeWSL(file *string) *fakeWSLOS {
	return &fakeWSLOS{file: file, total: 32 << 30, cpus: 16}
}

func (f *fakeWSLOS) ReadConfig() (string, bool, error) {
	if f.file == nil {
		return "", false, nil
	}
	return *f.file, true, nil
}
func (f *fakeWSLOS) WriteBackup(t string) error { f.backups++; f.backup = &t; return nil }
func (f *fakeWSLOS) WriteConfig(t string) error {
	f.writes++
	if f.writeErr != nil {
		if f.partialOnWriteFailure {
			p := t[:len(t)/2]
			f.file = &p
		}
		return f.writeErr
	}
	f.file = &t
	return nil
}
func (f *fakeWSLOS) RestoreBackup() error { f.restores++; b := *f.backup; f.file = &b; return nil }
func (f *fakeWSLOS) RemoveConfig() error  { f.rms++; f.file = nil; return nil }
func (f *fakeWSLOS) Shutdown() error      { f.shutdowns++; return f.shutdownErr }
func (f *fakeWSLOS) RunningLinuxJobs() int {
	return f.jobs
}
func (f *fakeWSLOS) InteractiveSession() (bool, error) { return f.session, f.sessionErr }
func (f *fakeWSLOS) TotalMemoryBytes() int64           { return f.total }
func (f *fakeWSLOS) LogicalCPUs() int                  { return f.cpus }

func sp(s string) *string { return &s }

// 32 GiB at 50% is 16, 16 CPUs at 25% is 4.
func TestComputeWSLCap(t *testing.T) {
	for _, c := range []struct {
		name         string
		mem, cpu     int
		total        int64
		cpus         int
		wantM, wantP int
		ok           bool
	}{
		{"half", 50, 25, 32 << 30, 16, 16, 4, true},
		{"rounds", 85, 60, 16 << 30, 8, 14, 5, true},
		{"min one", 1, 1, 2 << 30, 4, 1, 1, true},
		{"ceiling 95 percent", 100, 100, 16 << 30, 8, 15, 8, true},
		{"unknown RAM", 50, 50, 0, 8, 0, 0, false},
		{"unknown CPUs", 50, 50, 8 << 30, 0, 0, 0, false},
	} {
		m, p, ok := agent.ComputeWSLCap(c.mem, c.cpu, c.total, c.cpus)
		if m != c.wantM || p != c.wantP || ok != c.ok {
			t.Errorf("%s: got %d %d %v", c.name, m, p, ok)
		}
	}
}

func TestMergeWSLCap(t *testing.T) {
	for _, c := range []struct{ name, in, want string }{
		{"no file", "", "[wsl2]\r\nmemory=16GB\r\nprocessors=4\r\n"},
		{"other keys kept byte for byte", "# my note\n[wsl2]\nnestedVirtualization=true ; keep\nswap=0\n\n[experimental]\nsparseVhd=true\n",
			"# my note\n[wsl2]\nnestedVirtualization=true ; keep\nswap=0\nmemory=16GB\nprocessors=4\n\n[experimental]\nsparseVhd=true\n"},
		{"crsp keys replaced in place", "[wsl2]\nMemory = 4GB # old\nswap=0\nPROCESSORS=2\n",
			"[wsl2]\nMemory = 16GB # old\nswap=0\nPROCESSORS=4\n"},
		{"section name case", "[WSL2]\nmemory=1GB\n", "[WSL2]\nmemory=16GB\nprocessors=4\n"},
		{"keys of another section untouched", "[experimental]\nmemory=1GB\n", "[experimental]\nmemory=1GB\n\n[wsl2]\nmemory=16GB\nprocessors=4\n"},
		{"CRLF kept", "[wsl2]\r\nswap=0\r\nmemory=1GB\r\n", "[wsl2]\r\nswap=0\r\nmemory=16GB\r\nprocessors=4\r\n"},
		{"no final newline", "[wsl2]\nswap=0", "[wsl2]\nswap=0\nmemory=16GB\nprocessors=4"},
		{"comment-only file", "# nothing\n", "# nothing\n\n[wsl2]\nmemory=16GB\nprocessors=4\n"},
	} {
		if got := agent.MergeWSLCap(c.in, 16, 4); got != c.want {
			t.Errorf("%s:\n got %q\nwant %q", c.name, got, c.want)
		}
	}
}

func TestWSLCapSync(t *testing.T) {
	const right = "[wsl2]\nmemory=16GB\nprocessors=4\n"
	for _, c := range []struct {
		name      string
		file      *string
		mod       func(*fakeWSLOS)
		state     string
		shutdowns int
		wantFile  string // "" = no file
		backups   int
		idle      bool
		jobs      int
	}{
		{name: "no file, idle: created and restarted", file: nil, state: "restarting", shutdowns: 1, wantFile: "[wsl2]\r\nmemory=16GB\r\nprocessors=4\r\n", idle: true},
		{name: "other keys kept, backup made", file: sp("# c\n[wsl2]\nswap=0\n"), state: "restarting", shutdowns: 1,
			wantFile: "# c\n[wsl2]\nswap=0\nmemory=16GB\nprocessors=4\n", backups: 1, idle: true},
		{name: "crsp keys replaced", file: sp("[wsl2]\nmemory=4GB\nprocessors=2\n"), state: "restarting", shutdowns: 1, wantFile: right, backups: 1, idle: true},
		{name: "already right: applied, nothing touched", file: sp(right), state: "applied", wantFile: right},
		{name: "job runs: pending, no shutdown", file: sp("[wsl2]\nmemory=4GB\n"), mod: func(f *fakeWSLOS) { f.jobs = 2 },
			state: "pending_idle", wantFile: "[wsl2]\nmemory=16GB\nprocessors=4\n", backups: 1, jobs: 2},
		{name: "interactive session: pending", file: sp("[wsl2]\n"), mod: func(f *fakeWSLOS) { f.session = true },
			state: "pending_idle", wantFile: "[wsl2]\nmemory=16GB\nprocessors=4\n", backups: 1},
		{name: "session probe fails: pending", file: sp("[wsl2]\n"), mod: func(f *fakeWSLOS) { f.sessionErr = errors.New("no list") },
			state: "pending_idle", wantFile: "[wsl2]\nmemory=16GB\nprocessors=4\n", backups: 1},
		{name: "shutdown fails: file stays, failed", file: sp("[wsl2]\n"), mod: func(f *fakeWSLOS) { f.shutdownErr = errors.New("access denied") },
			state: "failed", shutdowns: 1, wantFile: "[wsl2]\nmemory=16GB\nprocessors=4\n", backups: 1},
		{name: "write fails: old file restored", file: sp("[wsl2]\nswap=0\n"), mod: func(f *fakeWSLOS) { f.writeErr = errors.New("disk full"); f.partialOnWriteFailure = true },
			state: "failed", wantFile: "[wsl2]\nswap=0\n", backups: 1},
		{name: "write fails on create: nothing left", file: nil, mod: func(f *fakeWSLOS) { f.writeErr = errors.New("denied"); f.partialOnWriteFailure = true },
			state: "failed", wantFile: ""},
	} {
		t.Run(c.name, func(t *testing.T) {
			f := newFakeWSL(c.file)
			if c.mod != nil {
				c.mod(f)
			}
			st, ok := agent.NewWSLCap(f).Sync(50, 25)
			if !ok || st.State != c.state || st.DesiredMemoryGiB != 16 || st.DesiredProcessors != 4 {
				t.Fatalf("status = %+v ok=%v", st, ok)
			}
			if f.shutdowns != c.shutdowns || f.backups != c.backups || st.RestartedIdle != c.idle || st.RunningLinuxJobs != c.jobs {
				t.Fatalf("shutdowns=%d backups=%d idle=%v jobs=%d", f.shutdowns, f.backups, st.RestartedIdle, st.RunningLinuxJobs)
			}
			got := ""
			if f.file != nil {
				got = *f.file
			}
			if got != c.wantFile {
				t.Fatalf("file = %q, want %q", got, c.wantFile)
			}
			if c.state == "failed" && st.Detail == "" {
				t.Fatal("failed without a reason")
			}
			if c.backups > 0 && (f.backup == nil || *f.backup != *c.file) {
				t.Fatalf("backup = %v, want the old file", f.backup)
			}
		})
	}
}

// A pending restart goes through once the machine is idle; a failed one is retried.
func TestWSLCapRetries(t *testing.T) {
	f := newFakeWSL(sp("[wsl2]\n"))
	f.jobs = 1
	w := agent.NewWSLCap(f)
	if st, _ := w.Sync(50, 25); st.State != "pending_idle" || f.shutdowns != 0 {
		t.Fatalf("busy: %+v", st)
	}
	f.jobs, f.session = 0, true
	if st, _ := w.Sync(50, 25); st.State != "pending_idle" || f.shutdowns != 0 {
		t.Fatalf("session: %+v", st)
	}
	f.session, f.shutdownErr = false, errors.New("boom")
	if st, _ := w.Sync(50, 25); st.State != "failed" || f.shutdowns != 1 {
		t.Fatalf("failing: %+v", st)
	}
	f.shutdownErr = nil
	if st, _ := w.Sync(50, 25); st.State != "restarting" || !st.RestartedIdle || f.shutdowns != 2 || f.writes != 1 {
		t.Fatalf("retry: %+v shutdowns=%d writes=%d", st, f.shutdowns, f.writes)
	}
	if st, _ := w.Sync(50, 25); st.State != "applied" || !st.RestartedIdle || f.shutdowns != 2 {
		t.Fatalf("done: %+v", st)
	}
}

func TestWSLCapShareChangeRecomputes(t *testing.T) {
	f := newFakeWSL(sp("[wsl2]\nmemory=16GB\nprocessors=4\n"))
	w := agent.NewWSLCap(f)
	if st, _ := w.Sync(50, 25); st.State != "applied" || f.shutdowns != 0 {
		t.Fatalf("first sync: %+v", st)
	}
	st, _ := w.Sync(75, 50)
	if st.State != "restarting" || st.DesiredMemoryGiB != 24 || st.DesiredProcessors != 8 || st.AppliedMemoryGiB != 24 {
		t.Fatalf("after change: %+v", st)
	}
	if *f.file != "[wsl2]\nmemory=24GB\nprocessors=8\n" || *f.backup != "[wsl2]\nmemory=16GB\nprocessors=4\n" {
		t.Fatalf("file %q backup %q", *f.file, *f.backup)
	}
}

func TestWSLCapUnknownCapacityReportsNothing(t *testing.T) {
	f := newFakeWSL(nil)
	f.total = 0
	if _, ok := agent.NewWSLCap(f).Sync(50, 25); ok || f.writes != 0 {
		t.Fatalf("ok=%v writes=%d", ok, f.writes)
	}
}

func TestAtomicWriteFile(t *testing.T) {
	dir := t.TempDir()
	p := filepath.Join(dir, ".wslconfig")
	for _, body := range []string{"one", "two"} {
		if err := agent.AtomicWriteFile(p, []byte(body)); err != nil {
			t.Fatal(err)
		}
		if b, _ := os.ReadFile(p); string(b) != body {
			t.Fatalf("file = %q", b)
		}
	}
	if es, _ := os.ReadDir(dir); len(es) != 1 {
		t.Fatalf("a temp file was left: %v", es)
	}
	if err := agent.AtomicWriteFile(filepath.Join(dir, "missing", "x"), []byte("x")); err == nil {
		t.Fatal("a write into a missing folder succeeded")
	}
}

// The real OS over a fake Sys: files only in a temp dir, wsl.exe never run.
func TestSysWSLCapOS(t *testing.T) {
	dir := t.TempDir()
	path := filepath.Join(dir, ".wslconfig")
	b := linuxBox()
	b.goos = "windows"
	b.cmds = []cmdRule{
		{[]string{"powershell", "-NoProfile", "-Command", agent.WSLConfigScript}, load.Result{}, true},
		{[]string{"wsl", "--shutdown"}, load.Result{}, true},
		{[]string{"powershell"}, load.Result{Out: path + "\n"}, true},
	}
	// the path script and the session script share a prefix; order matters for the fake
	o := agent.NewWSLCapOS(&fakeSys{b}, func() int { return 3 })
	if _, ex, err := o.ReadConfig(); err != nil || ex {
		t.Fatalf("read of a missing file: %v %v", ex, err)
	}
	if err := o.WriteConfig("[wsl2]\n"); err != nil {
		t.Fatal(err)
	}
	if err := o.WriteBackup("[wsl2]\n"); err != nil {
		t.Fatal(err)
	}
	if err := o.WriteConfig("[wsl2]\nmemory=1GB\n"); err != nil {
		t.Fatal(err)
	}
	if err := o.RestoreBackup(); err != nil {
		t.Fatal(err)
	}
	if txt, ex, _ := o.ReadConfig(); !ex || txt != "[wsl2]\n" {
		t.Fatalf("after restore: %q", txt)
	}
	if _, err := os.Stat(path + agent.WSLCapBackupSuffix); err != nil {
		t.Fatal(err)
	}
	if err := o.Shutdown(); err != nil || o.RunningLinuxJobs() != 3 {
		t.Fatalf("shutdown %v jobs %d", err, o.RunningLinuxJobs())
	}
	if err := o.RemoveConfig(); err != nil {
		t.Fatal(err)
	}
	// A path that is not a .wslconfig is refused.
	b.cmds = []cmdRule{{[]string{"powershell"}, load.Result{Out: filepath.Join(dir, "other.txt")}, true}}
	if _, _, err := agent.NewWSLCapOS(&fakeSys{b}, nil).ReadConfig(); err == nil || !strings.Contains(err.Error(), "not known") {
		t.Fatalf("err = %v", err)
	}
}

// utf16LE is what wsl.exe writes: UTF-16 little endian, optionally with a byte order mark.
func utf16LE(s string, bom bool) string {
	var b []byte
	if bom {
		b = append(b, 0xFF, 0xFE)
	}
	for _, u := range utf16.Encode([]rune(s)) {
		b = append(b, byte(u), byte(u>>8))
	}
	return string(b)
}

// OPS143 D8: the output of wsl.exe is decoded, so no NUL sits between the letters of the error.
func TestDecodeWSLOutputReadsUTF16(t *testing.T) {
	for name, in := range map[string]string{
		"no mark":   utf16LE("The Windows Subsystem for Linux has no installed distributions.", false),
		"with mark": utf16LE("The Windows Subsystem for Linux has no installed distributions.", true),
		"plain":     "The Windows Subsystem for Linux has no installed distributions.",
	} {
		got := agent.DecodeWSLOutput([]byte(in))
		if got != "The Windows Subsystem for Linux has no installed distributions." {
			t.Errorf("%s: %q", name, got)
		}
	}
	if got := agent.DecodeWSLOutput([]byte("a\x00b")); strings.Contains(got, "\x00") {
		t.Errorf("a stray NUL is kept: %q", got)
	}
	if agent.DecodeWSLOutput(nil) != "" {
		t.Error("empty")
	}
}

func TestWSLShutdownTextIsReadable(t *testing.T) {
	got := agent.WSLShutdownText(4294967295, utf16LE("Wsl/Service/E_UNEXPECTED\r\n", true))
	if strings.Contains(got, "\x00") || !strings.Contains(got, "exit code -1") || !strings.Contains(got, "Wsl/Service/E_UNEXPECTED") {
		t.Fatalf("%q", got)
	}
	if got := agent.WSLShutdownText(1, ""); got != "wsl --shutdown failed (exit code 1)" {
		t.Fatalf("%q", got)
	}
}
