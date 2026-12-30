package agent

import (
	"errors"
	"math"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"sync"
	"time"
	"unicode/utf16"

	agentv1 "github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/gen/agent/v1"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/machines"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/poolsize"
)

// The WSL cap (owner decision D769, machines R5.99): on a Windows PC whose Linux
// jobs run in WSL 2, crsp writes `memory` and `processors` under [wsl2] of the
// owner's `.wslconfig` so they follow the machine's CI share, and runs
// `wsl --shutdown` only when nothing uses WSL. Every other line of the file is
// kept as it was. Elsewhere than Windows the feature does nothing.

// WSLCapBackupSuffix is added to the file name for the copy made before a change.
const WSLCapBackupSuffix = ".crsp-backup"

// WSL cap states reported to the controller.
const (
	WSLCapApplied     = "applied"
	WSLCapPendingIdle = "pending_idle"
	WSLCapRestarting  = "restarting"
	WSLCapFailed      = "failed"
)

// wslMemCeilingPct is the most of the PC's RAM WSL may be given, whatever the
// share says: the rest stays for Windows itself.
const wslMemCeilingPct = 95

// WSLCapOS is every OS call of the WSL cap, so tests run with an in-memory fake
// and never touch a real `.wslconfig` or run wsl.exe.
type WSLCapOS interface {
	// ReadConfig returns the file text; exists is false when there is no file.
	ReadConfig() (text string, exists bool, err error)
	// WriteBackup saves text as the backup copy next to the file.
	WriteBackup(text string) error
	// WriteConfig replaces the file atomically (temp file in the same folder, then rename).
	WriteConfig(text string) error
	// RestoreBackup puts the backup copy back as the file.
	RestoreBackup() error
	// RemoveConfig deletes the file (undo of a create).
	RemoveConfig() error
	// Shutdown runs `wsl --shutdown`.
	Shutdown() error
	// RunningLinuxJobs counts the Linux jobs that run now.
	RunningLinuxJobs() int
	// InteractiveSession reports whether the owner has a WSL session open (a
	// wsl.exe process that crsp did not start).
	InteractiveSession() (bool, error)
	// TotalMemoryBytes is the RAM of the PC; 0 when unknown.
	TotalMemoryBytes() int64
	// LogicalCPUs is the logical processor count; 0 when unknown.
	LogicalCPUs() int
}

// ComputeWSLCap derives the `.wslconfig` values from the share of the PC and its
// real capacity. memory is memPct of the RAM in GiB, rounded, at least 1 and
// never above 95% of the RAM (floored); processors is cpuPct of the logical
// CPUs, rounded, at least 1 and at most all of them. ok is false when the
// capacity is unknown.
func ComputeWSLCap(memPct, cpuPct int, totalBytes int64, cpus int) (memGiB, procs int, ok bool) {
	if totalBytes <= 0 || cpus <= 0 {
		return 0, 0, false
	}
	totalGiB := float64(totalBytes) / (1 << 30)
	memGiB = int(math.Round(totalGiB * float64(clampPct(memPct)) / 100))
	if ceil := int(math.Floor(totalGiB * wslMemCeilingPct / 100)); memGiB > ceil {
		memGiB = ceil
	}
	if memGiB < 1 {
		memGiB = 1
	}
	procs = int(math.Round(float64(cpus) * float64(clampPct(cpuPct)) / 100))
	procs = min(max(procs, 1), cpus)
	return memGiB, procs, true
}

func clampPct(p int) int { return min(max(p, 1), 100) }

// MergeWSLCap sets `memory` and `processors` under [wsl2] and keeps every other
// byte of text: comments, other keys, key order, and the line ending style (CRLF
// or LF). Key and section names match without case. A missing key is added at
// the end of the section; a missing section at the end of the file. Empty text
// gives a new file with CRLF.
func MergeWSLCap(text string, memGiB, procs int) string {
	crlf := text == "" || strings.Contains(text, "\r\n")
	eol := "\n"
	if crlf {
		eol = "\r\n"
	}
	want := map[string]string{"memory": strconv.Itoa(memGiB) + "GB", "processors": strconv.Itoa(procs)}
	lines := strings.Split(text, "\n")
	inSec, lastIn := false, -1 // lastIn: last non-blank line of [wsl2]
	have := map[string]bool{}
	sawSection := false
	for i, ln := range lines {
		t := strings.TrimSpace(strings.TrimPrefix(ln, "\xef\xbb\xbf"))
		switch {
		case t == "":
			continue
		case t[0] == '[':
			inSec = strings.EqualFold(strings.TrimSpace(strings.Trim(t, "[]")), "wsl2")
			sawSection = sawSection || inSec
			if inSec {
				lastIn = i
			}
			continue
		}
		if !inSec {
			continue
		}
		lastIn = i
		if t[0] == '#' || t[0] == ';' {
			continue
		}
		k, _, ok := strings.Cut(t, "=")
		key := strings.ToLower(strings.TrimSpace(k))
		if v, own := want[key]; ok && own {
			lines[i] = replaceValue(ln, v)
			have[key] = true
		}
	}
	var add []string
	for _, k := range []string{"memory", "processors"} {
		if !have[k] {
			add = append(add, k+"="+want[k])
		}
	}
	if len(add) == 0 {
		return strings.Join(lines, "\n")
	}
	if !sawSection {
		if strings.TrimSpace(text) == "" {
			return "[wsl2]" + eol + strings.Join(add, eol) + eol
		}
		out := text
		if !strings.HasSuffix(out, "\n") {
			out += eol
		}
		return out + eol + "[wsl2]" + eol + strings.Join(add, eol) + eol
	}
	atEnd := lastIn == len(lines)-1 // the last line has no line break
	if atEnd && crlf && !strings.HasSuffix(lines[lastIn], "\r") {
		lines[lastIn] += "\r"
	}
	ins := make([]string, 0, len(add))
	for _, a := range add {
		if crlf {
			a += "\r"
		}
		ins = append(ins, a)
	}
	if atEnd && crlf {
		ins[len(ins)-1] = strings.TrimSuffix(ins[len(ins)-1], "\r")
	}
	out := append(append(append([]string{}, lines[:lastIn+1]...), ins...), lines[lastIn+1:]...)
	return strings.Join(out, "\n")
}

// replaceValue swaps the value of a `key = value` line, keeping the key as it
// was spelled, the spacing around "=", an inline comment and the line break.
func replaceValue(line, val string) string {
	i := strings.Index(line, "=")
	head, rest := line[:i+1], line[i+1:]
	cr := ""
	if strings.HasSuffix(rest, "\r") {
		cr, rest = "\r", strings.TrimSuffix(rest, "\r")
	}
	lead := rest[:len(rest)-len(strings.TrimLeft(rest, " \t"))]
	tail := ""
	if c := strings.IndexAny(rest, "#;"); c >= 0 {
		tail = " " + rest[c:]
	}
	return head + lead + val + tail + cr
}

// WSLCapStatus is what one sync did.
type WSLCapStatus struct {
	State             string
	Detail            string
	DesiredMemoryGiB  int
	DesiredProcessors int
	AppliedMemoryGiB  int
	AppliedProcessors int
	RunningLinuxJobs  int
	RestartedIdle     bool
}

// Report is the message for the controller.
func (s WSLCapStatus) Report() *agentv1.WslCapReport {
	return &agentv1.WslCapReport{
		DesiredMemoryGib: int32(s.DesiredMemoryGiB), DesiredProcessors: int32(s.DesiredProcessors), //nolint:gosec // small
		AppliedMemoryGib: int32(s.AppliedMemoryGiB), AppliedProcessors: int32(s.AppliedProcessors), //nolint:gosec // small
		State: s.State, Detail: s.Detail, RunningLinuxJobs: int32(s.RunningLinuxJobs), RestartedIdle: s.RestartedIdle, //nolint:gosec // small
	}
}

// WSLCap keeps the `.wslconfig` caps in step with the share of the PC.
type WSLCap struct {
	os WSLCapOS

	mu          sync.Mutex
	needRestart bool // the file holds values WSL has not been restarted for
	restarted   bool // the last change was restarted while no Linux job ran
}

// NewWSLCap makes a syncer over os.
func NewWSLCap(os WSLCapOS) *WSLCap { return &WSLCap{os: os} }

// Sync brings the file to the share and restarts WSL when nothing uses it. ok
// is false when the PC's capacity is unknown, so there is nothing to report.
// The first sync of a new agent finding the file already right is applied: WSL
// is taken to run with the file, since no restart of ours is pending.
func (w *WSLCap) Sync(memPct, cpuPct int) (st WSLCapStatus, ok bool) {
	w.mu.Lock()
	defer w.mu.Unlock()
	mem, procs, ok := ComputeWSLCap(memPct, cpuPct, w.os.TotalMemoryBytes(), w.os.LogicalCPUs())
	if !ok {
		return st, false
	}
	st = WSLCapStatus{DesiredMemoryGiB: mem, DesiredProcessors: procs}
	text, exists, err := w.os.ReadConfig()
	if err != nil {
		st.State, st.Detail = WSLCapFailed, "the .wslconfig file could not be read: "+err.Error()
		return st, true
	}
	am, ap := appliedOf(text)
	if am != mem || ap != procs || !exists {
		if msg := w.write(text, exists, mem, procs); msg != "" {
			st.State, st.Detail = WSLCapFailed, msg
			st.AppliedMemoryGiB, st.AppliedProcessors = am, ap
			return st, true
		}
		am, ap = mem, procs
		w.needRestart, w.restarted = true, false
	}
	st.AppliedMemoryGiB, st.AppliedProcessors = am, ap
	if !w.needRestart {
		st.State, st.RestartedIdle = WSLCapApplied, w.restarted
		return st, true
	}
	st.RunningLinuxJobs = w.os.RunningLinuxJobs()
	if st.RunningLinuxJobs > 0 {
		st.State, st.Detail = WSLCapPendingIdle, "WSL restarts when the Linux jobs have finished"
		return st, true
	}
	busy, err := w.os.InteractiveSession()
	switch {
	case err != nil:
		st.State, st.Detail = WSLCapPendingIdle, "could not tell whether WSL is in use, so it was not restarted: "+err.Error()
		return st, true
	case busy:
		st.State, st.Detail = WSLCapPendingIdle, "WSL restarts when the open WSL session is closed"
		return st, true
	}
	if err := w.os.Shutdown(); err != nil {
		st.State, st.Detail = WSLCapFailed, "the file is written but WSL could not be restarted (wsl --shutdown): "+err.Error()
		return st, true
	}
	w.needRestart, w.restarted = false, true
	st.State, st.RestartedIdle = WSLCapRestarting, true
	return st, true
}

// write merges the keys into the file: backup first, then the atomic write; a
// failed write puts the old file back. It returns the reason in words, or "".
func (w *WSLCap) write(old string, exists bool, mem, procs int) string {
	next := MergeWSLCap(old, mem, procs)
	backed := false
	if exists && next != old {
		if err := w.os.WriteBackup(old); err != nil {
			return "the backup of .wslconfig could not be written, so the file was not changed: " + err.Error()
		}
		backed = true
	}
	werr := w.os.WriteConfig(next)
	if werr == nil {
		return ""
	}
	var rerr error
	switch {
	case backed:
		rerr = w.os.RestoreBackup()
	case !exists:
		rerr = w.os.RemoveConfig()
	}
	msg := "the .wslconfig file could not be written: " + werr.Error()
	if rerr != nil {
		msg += "; the old file could not be put back: " + rerr.Error()
	} else if backed || !exists {
		msg += "; the old file was put back"
	}
	return msg
}

// appliedOf reads the caps the file holds, in whole GiB; 0 when a key is not set.
func appliedOf(text string) (memGiB, procs int) {
	c := poolsize.ParseWSLConfig(text)
	return int(math.Round(float64(c.MemoryBytes) / (1 << 30))), c.Processors
}

// AtomicWriteFile writes data to path through a temp file in the same folder and
// a rename, so a reader sees the old file or the new one, never half of it.
func AtomicWriteFile(path string, data []byte) error {
	tmp, err := os.CreateTemp(filepath.Dir(path), filepath.Base(path)+".tmp-*")
	if err != nil {
		return err
	}
	name := tmp.Name()
	_, werr := tmp.Write(data)
	cerr := tmp.Close()
	if err := errors.Join(werr, cerr); err != nil {
		_ = os.Remove(name)
		return err
	}
	if err := os.Rename(name, path); err != nil {
		_ = os.Remove(name)
		return err
	}
	return nil
}

// wslConfigPathScript prints where the `.wslconfig` of the console user is (or
// would be), whether or not the file exists.
const wslConfigPathScript = `$ErrorActionPreference='SilentlyContinue';` +
	`$u=(Get-CimInstance Win32_ComputerSystem).UserName;$p=$null;` +
	`if($u){$p=Join-Path $env:SystemDrive ('Users\'+$u.Split('\')[-1]+'\.wslconfig')};` +
	`if(-not $p -or -not (Test-Path (Split-Path $p))){$p=Join-Path $env:USERPROFILE '.wslconfig'};$p`

// wslSessionScript prints the number of wsl.exe processes that crsp did not
// start: a person's open WSL session. The docker and crsp calls and the
// list/shutdown calls do not count.
const wslSessionScript = `$ErrorActionPreference='Stop';` +
	`@(Get-CimInstance Win32_Process -Filter "Name='wsl.exe'" | Where-Object {` +
	`$_.CommandLine -notmatch '(?i)\bdocker\b|crsp|--shutdown|--list|\s-l(\s|$)|--status|--version'}).Count`

type sysWSLCapOS struct {
	sys  Sys
	jobs func() int
}

// NewWSLCapOS is the real WSLCapOS: it reads and writes the console user's
// `.wslconfig` and runs wsl.exe through sys. jobs counts the running Linux jobs.
func NewWSLCapOS(sys Sys, jobs func() int) WSLCapOS { return sysWSLCapOS{sys: sys, jobs: jobs} }

func (o sysWSLCapOS) path() (string, error) {
	res, ok := o.sys.Run([]string{"powershell", "-NoProfile", "-Command", wslConfigPathScript})
	p := strings.TrimSpace(res.Out)
	if !ok || res.Code != 0 || !filepath.IsAbs(p) || !strings.EqualFold(filepath.Base(strings.ReplaceAll(p, `\`, "/")), ".wslconfig") {
		return "", errors.New("the place of .wslconfig is not known")
	}
	return p, nil
}

func (o sysWSLCapOS) ReadConfig() (string, bool, error) {
	p, err := o.path()
	if err != nil {
		return "", false, err
	}
	b, err := os.ReadFile(p) //nolint:gosec // the owner's .wslconfig
	if errors.Is(err, os.ErrNotExist) {
		return "", false, nil
	}
	return string(b), err == nil, err
}

func (o sysWSLCapOS) WriteBackup(text string) error {
	p, err := o.path()
	if err != nil {
		return err
	}
	return AtomicWriteFile(p+WSLCapBackupSuffix, []byte(text))
}

func (o sysWSLCapOS) WriteConfig(text string) error {
	p, err := o.path()
	if err != nil {
		return err
	}
	return AtomicWriteFile(p, []byte(text))
}

func (o sysWSLCapOS) RestoreBackup() error {
	p, err := o.path()
	if err != nil {
		return err
	}
	b, err := os.ReadFile(p + WSLCapBackupSuffix) //nolint:gosec // our own backup
	if err != nil {
		return err
	}
	return AtomicWriteFile(p, b)
}

func (o sysWSLCapOS) RemoveConfig() error {
	p, err := o.path()
	if err != nil {
		return err
	}
	return os.Remove(p)
}

func (o sysWSLCapOS) Shutdown() error {
	res, ok := fixRun(o.sys, []string{"wsl", "--shutdown"})
	if !ok || res.Code != 0 {
		return errors.New(WSLShutdownText(res.Code, res.Out))
	}
	return nil
}

// WSLShutdownText is the reason `wsl --shutdown` failed, in words: wsl.exe writes UTF-16, which is decoded here
// (OPS143 D8), and an exit code of -1 that came as 4294967295 is shown as the signed number.
func WSLShutdownText(code int, out string) string {
	if code > math.MaxInt32 {
		code = int(int32(uint32(code))) //nolint:gosec // exit codes are 32-bit
	}
	text := "wsl --shutdown failed (exit code " + strconv.Itoa(code) + ")"
	if d := strings.TrimSpace(DecodeWSLOutput([]byte(out))); d != "" {
		text += ": " + d
	}
	return text
}

// DecodeWSLOutput turns what wsl.exe wrote into text. It writes UTF-16LE (with or without a byte order mark); a
// reader that takes the bytes as UTF-8 shows a NUL byte between the letters. Text that is not UTF-16 only loses
// its NULs.
func DecodeWSLOutput(b []byte) string {
	if len(b) >= 2 && b[0] == 0xFF && b[1] == 0xFE {
		b = b[2:]
	} else if !looksUTF16LE(b) {
		return strings.ReplaceAll(string(b), "\x00", "")
	}
	u := make([]uint16, 0, len(b)/2)
	for i := 0; i+1 < len(b); i += 2 {
		u = append(u, uint16(b[i])|uint16(b[i+1])<<8)
	}
	return strings.ReplaceAll(string(utf16.Decode(u)), "\x00", "")
}

// looksUTF16LE is true when every second byte of a text of at least 2 bytes is a NUL for most of it (letters
// of the Latin range, as wsl.exe writes them).
func looksUTF16LE(b []byte) bool {
	if len(b) < 2 {
		return false
	}
	zeros := 0
	for i := 1; i < len(b); i += 2 {
		if b[i] == 0 {
			zeros++
		}
	}
	return zeros*2 >= len(b)/2
}

func (o sysWSLCapOS) RunningLinuxJobs() int {
	if o.jobs == nil {
		return 0
	}
	return o.jobs()
}

func (o sysWSLCapOS) InteractiveSession() (bool, error) {
	res, ok := o.sys.Run([]string{"powershell", "-NoProfile", "-Command", wslSessionScript})
	if !ok || res.Code != 0 {
		return false, errors.New("the process list could not be read")
	}
	n, err := strconv.Atoi(strings.TrimSpace(res.Out))
	if err != nil {
		return false, errors.New("the process list could not be read")
	}
	return n > 0, nil
}

func (o sysWSLCapOS) TotalMemoryBytes() int64 {
	_, total, err := o.sys.WinMemory()
	if err != nil {
		return 0
	}
	return total
}

func (o sysWSLCapOS) LogicalCPUs() int { return o.sys.NumCPU() }

// wslCapEvery is how often the WSL cap is looked at again while all is well;
// a pending or failed one is retried at wslCapRetry.
const (
	wslCapEvery = time.Minute
	wslCapRetry = 15 * time.Second
)

// wslCapLink is the link's memory of the WSL cap.
type wslCapLink struct {
	mu       sync.Mutex
	syncer   *WSLCap
	at       time.Time
	memPct   int
	cpuPct   int
	last     *agentv1.WslCapReport
	lastDone bool // last is a final answer (applied), not a retry
}

// syncWSLCap reports the WSL cap for the share in set, or nil on a machine that
// has none: not Windows, or Linux jobs do not run in WSL 2. The answer is reused
// until the share changes or the interval has passed.
func (l *link) syncWSLCap(set machines.Settings) *agentv1.WslCapReport {
	w := &l.wsl
	w.mu.Lock()
	defer w.mu.Unlock()
	sys := l.cfg.sys()
	if sys.GOOS() != "windows" {
		return nil
	}
	every := wslCapEvery
	if !w.lastDone {
		every = wslCapRetry
	}
	if !w.at.IsZero() && w.memPct == set.BudgetMemoryPct && w.cpuPct == set.BudgetCPUPct && time.Since(w.at) < every {
		return w.last
	}
	w.at, w.memPct, w.cpuPct = time.Now(), set.BudgetMemoryPct, set.BudgetCPUPct
	if e := DetectEngine(sys); !e.Usable || e.ContainerOS != "linux" {
		w.last, w.lastDone = nil, true
		return nil
	}
	if w.syncer == nil {
		o := l.cfg.WSLCapOS
		if o == nil {
			o = NewWSLCapOS(sys, l.cfg.Gate.SlotsUsed)
		}
		w.syncer = NewWSLCap(o)
	}
	st, ok := w.syncer.Sync(set.BudgetMemoryPct, set.BudgetCPUPct)
	if !ok {
		w.last, w.lastDone = nil, true
		return nil
	}
	if st.State == WSLCapFailed {
		l.cfg.Logger.Warn("the WSL cap could not be set", "detail", st.Detail)
	}
	w.last, w.lastDone = st.Report(), st.State == WSLCapApplied
	return w.last
}
