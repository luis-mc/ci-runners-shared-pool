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
	shutdowns, writes      int
	backups, restores, rms int
}

func newFakeWSL(file *string) *fakeWSLOS {
	return &fakeWSLOS{file: file}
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

func sp(s string) *string { return &s }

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

var approved = agent.WSLApproval{ApprovedBy: "owner", MemoryGiB: 16, Processors: 4}

// CRSP975: without an approval nothing is written and WSL is not restarted.
func TestApplyWSLCapNeedsAnApproval(t *testing.T) {
	for name, a := range map[string]agent.WSLApproval{
		"none":          {},
		"nobody":        {MemoryGiB: 16, Processors: 4},
		"no memory":     {ApprovedBy: "owner", Processors: 4},
		"no processors": {ApprovedBy: "owner", MemoryGiB: 16},
	} {
		f := newFakeWSL(sp("[wsl2]\nmemory=4GB\n"))
		if err := agent.ApplyWSLCap(f, a); !errors.Is(err, agent.ErrWSLNotApproved) {
			t.Errorf("%s: %v", name, err)
		}
		if f.writes+f.backups+f.restores+f.rms+f.shutdowns != 0 {
			t.Errorf("%s: something was touched: %+v", name, f)
		}
	}
}

func TestApplyWSLCap(t *testing.T) {
	for _, c := range []struct {
		name      string
		file      *string
		mod       func(*fakeWSLOS)
		fails     bool
		shutdowns int
		wantFile  string // "" = no file
		backups   int
	}{
		{name: "no file: created and restarted", shutdowns: 1, wantFile: "[wsl2]\r\nmemory=16GB\r\nprocessors=4\r\n"},
		{name: "other keys kept, backup made", file: sp("# c\n[wsl2]\nswap=0\n"), shutdowns: 1,
			wantFile: "# c\n[wsl2]\nswap=0\nmemory=16GB\nprocessors=4\n", backups: 1},
		{name: "job runs: refused", file: sp("[wsl2]\n"), mod: func(f *fakeWSLOS) { f.jobs = 2 }, fails: true, wantFile: "[wsl2]\n"},
		{name: "open session: refused", file: sp("[wsl2]\n"), mod: func(f *fakeWSLOS) { f.session = true }, fails: true, wantFile: "[wsl2]\n"},
		{name: "session probe fails: refused", file: sp("[wsl2]\n"), mod: func(f *fakeWSLOS) { f.sessionErr = errors.New("no list") }, fails: true, wantFile: "[wsl2]\n"},
		{name: "shutdown fails", file: sp("[wsl2]\n"), mod: func(f *fakeWSLOS) { f.shutdownErr = errors.New("access denied") },
			fails: true, shutdowns: 1, wantFile: "[wsl2]\nmemory=16GB\nprocessors=4\n", backups: 1},
		{name: "write fails: old file restored", file: sp("[wsl2]\nswap=0\n"), mod: func(f *fakeWSLOS) { f.writeErr = errors.New("disk full"); f.partialOnWriteFailure = true },
			fails: true, wantFile: "[wsl2]\nswap=0\n", backups: 1},
		{name: "write fails on create: nothing left", mod: func(f *fakeWSLOS) { f.writeErr = errors.New("denied"); f.partialOnWriteFailure = true }, fails: true},
	} {
		t.Run(c.name, func(t *testing.T) {
			f := newFakeWSL(c.file)
			if c.mod != nil {
				c.mod(f)
			}
			if err := agent.ApplyWSLCap(f, approved); (err != nil) != c.fails {
				t.Fatalf("err = %v", err)
			}
			got := ""
			if f.file != nil {
				got = *f.file
			}
			if got != c.wantFile || f.shutdowns != c.shutdowns || f.backups != c.backups {
				t.Fatalf("file=%q shutdowns=%d backups=%d", got, f.shutdowns, f.backups)
			}
			if c.backups > 0 && (f.backup == nil || *f.backup != *c.file) {
				t.Fatalf("backup = %v, want the old file", f.backup)
			}
		})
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
