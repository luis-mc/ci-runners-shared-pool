package agent

import (
	"errors"
	"fmt"
	"math"
	"os"
	"path/filepath"
	"runtime"
	"strconv"
	"strings"
	"sync"
	"time"
	"unicode/utf16"

	agentv1 "github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/gen/agent/v1"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/load"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/machines"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/poolsize"
)

// The WSL cap (machines R5.105, CRSP975): crsp writes `.wslconfig` and restarts
// WSL only after the owner approves it, each time, and only when nothing uses
// WSL. ApplyWSLCap is the one way to change the file, and only the consent
// keeper (wslconsent.go, CRSP976) calls it, with an approval. The console's
// approval screen is a later task (CRSP944).

// WSLCapBackupSuffix is added to the file name for the copy made before a change.
const WSLCapBackupSuffix = ".crsp-backup"

// WSLCapApplied is the state of a cap nothing is proposed for: the values are the
// ones the file holds. The other states are in wslconsent.go.
const WSLCapApplied = "applied"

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
}

// MergeWSLCap sets `memory` and `processors` under [wsl2] and keeps every other
// byte of text: comments, other keys, key order, and the line ending style (CRLF
// or LF). Key and section names match without case. A missing key is added at
// the end of the section; a missing section at the end of the file. Empty text
// gives a new file with CRLF.
func MergeWSLCap(text string, memGiB, procs int) string {
	return mergeSection(text, "wsl2", []string{"memory", "processors"},
		map[string]string{"memory": strconv.Itoa(memGiB) + "GB", "processors": strconv.Itoa(procs)})
}

// reclaimKey is where WSL reads how it gives cached memory back to Windows.
const reclaimKey = "autoMemoryReclaim"

// MergeWSLReclaim sets autoMemoryReclaim under [experimental], with the rules of
// MergeWSLCap.
func MergeWSLReclaim(text, value string) string {
	return mergeSection(text, "experimental", []string{reclaimKey}, map[string]string{reclaimKey: value})
}

// WSLReclaim is the autoMemoryReclaim the file sets; "" when it sets none.
func WSLReclaim(text string) string {
	in, out := false, ""
	for _, ln := range strings.Split(text, "\n") {
		t := strings.TrimSpace(strings.TrimPrefix(ln, "\xef\xbb\xbf"))
		if strings.HasPrefix(t, "[") {
			in = strings.EqualFold(strings.TrimSpace(strings.Trim(t, "[]")), "experimental")
			continue
		}
		k, v, ok := strings.Cut(t, "=")
		if in && ok && strings.EqualFold(strings.TrimSpace(k), reclaimKey) {
			if c := strings.IndexAny(v, "#;"); c >= 0 {
				v = v[:c]
			}
			out = strings.TrimSpace(v)
		}
	}
	return out
}

// mergeSection sets the keys of one section and keeps every other byte.
func mergeSection(text, section string, keys []string, values map[string]string) string {
	crlf := text == "" || strings.Contains(text, "\r\n")
	eol := "\n"
	if crlf {
		eol = "\r\n"
	}
	want := map[string]string{}
	for _, k := range keys {
		want[strings.ToLower(k)] = values[k]
	}
	lines := strings.Split(text, "\n")
	inSec, lastIn := false, -1 // lastIn: last non-blank line of the section
	have := map[string]bool{}
	sawSection := false
	for i, ln := range lines {
		t := strings.TrimSpace(strings.TrimPrefix(ln, "\xef\xbb\xbf"))
		switch {
		case t == "":
			continue
		case t[0] == '[':
			inSec = strings.EqualFold(strings.TrimSpace(strings.Trim(t, "[]")), section)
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
	for _, k := range keys {
		if !have[strings.ToLower(k)] {
			add = append(add, k+"="+values[k])
		}
	}
	if len(add) == 0 {
		return strings.Join(lines, "\n")
	}
	if !sawSection {
		if strings.TrimSpace(text) == "" {
			return "[" + section + "]" + eol + strings.Join(add, eol) + eol
		}
		out := text
		if !strings.HasSuffix(out, "\n") {
			out += eol
		}
		return out + eol + "[" + section + "]" + eol + strings.Join(add, eol) + eol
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

// WSLApproval is the owner's yes to one change of the WSL cap: who gave it and
// the exact values. The zero value approves nothing.
type WSLApproval struct {
	ApprovedBy            string
	MemoryGiB, Processors int
	// Reclaim is the autoMemoryReclaim to set; "" leaves the file's value.
	Reclaim string
}

// The refusals of ApplyWSLCap.
var (
	ErrWSLNotApproved = errors.New("the change of .wslconfig is not approved")
	ErrWSLInUse       = errors.New("WSL is in use, so .wslconfig was not changed")
)

// ApplyWSLCap writes the approved values into `.wslconfig` and restarts WSL. It
// refuses, and touches nothing, without an approval or while a Linux job runs or
// a WSL session is open. It asks again right before the restart, and puts the old
// file back when something arrived in between (CRSP976).
func ApplyWSLCap(o WSLCapOS, a WSLApproval) error {
	if a.ApprovedBy == "" || a.MemoryGiB <= 0 || a.Processors <= 0 {
		return ErrWSLNotApproved
	}
	if err := wslFree(o); err != nil {
		return err
	}
	text, exists, err := o.ReadConfig()
	if err != nil {
		return fmt.Errorf("the .wslconfig file could not be read: %w", err)
	}
	next := MergeWSLCap(text, a.MemoryGiB, a.Processors)
	if a.Reclaim != "" {
		next = MergeWSLReclaim(next, a.Reclaim)
	}
	if msg := writeWSLCap(o, text, exists, next); msg != "" {
		return errors.New(msg)
	}
	if err := wslFree(o); err != nil {
		if rerr := undoWSLCap(o, text, exists); rerr != nil {
			return fmt.Errorf("%w; the old file could not be put back: %w", err, rerr)
		}
		return err
	}
	if err := o.Shutdown(); err != nil {
		return fmt.Errorf("%w (wsl --shutdown): %w", errWSLRestart, err)
	}
	return nil
}

var errWSLRestart = errors.New("the file is written but WSL could not be restarted")

// wslFree is nil when no Linux job runs and no WSL session is open.
func wslFree(o WSLCapOS) error {
	if o.RunningLinuxJobs() > 0 {
		return ErrWSLInUse
	}
	busy, err := o.InteractiveSession()
	if err != nil {
		return err
	}
	if busy {
		return ErrWSLInUse
	}
	return nil
}

// undoWSLCap puts back what the file held before.
func undoWSLCap(o WSLCapOS, old string, exists bool) error {
	if !exists {
		return o.RemoveConfig()
	}
	return o.WriteConfig(old)
}

// writeWSLCap writes the new text: backup first, then the atomic write; a
// failed write puts the old file back. It returns the reason in words, or "".
func writeWSLCap(o WSLCapOS, old string, exists bool, next string) string {
	backed := false
	if exists && next != old {
		if err := o.WriteBackup(old); err != nil {
			return "the backup of .wslconfig could not be written, so the file was not changed: " + err.Error()
		}
		backed = true
	}
	werr := o.WriteConfig(next)
	if werr == nil {
		return ""
	}
	var rerr error
	switch {
	case backed:
		rerr = o.RestoreBackup()
	case !exists:
		rerr = o.RemoveConfig()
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

// wslCapEvery is how often the WSL cap is read again.
const wslCapEvery = time.Minute

// wslCapSoon is the step of a change that waits or restarts.
const wslCapSoon = 10 * time.Second

// wslCapLink is the link's memory of the WSL cap.
type wslCapLink struct {
	mu   sync.Mutex
	at   time.Time
	last *agentv1.WslCapReport

	keeper   *WSLKeeper
	stepAt   time.Time
	stepped  *agentv1.WslCapReport
	approval string
	waiting  bool
}

// readWSLCap reports the cap `.wslconfig` holds, or nil on a machine that has
// none: not Windows, Linux jobs do not run in WSL 2, the file cannot be read or
// it sets no memory. It only reads. The answer is reused for wslCapEvery.
func (l *link) readWSLCap() *agentv1.WslCapReport {
	w := &l.wsl
	w.mu.Lock()
	defer w.mu.Unlock()
	sys := l.cfg.sys()
	if sys.GOOS() != "windows" {
		return nil
	}
	if !w.at.IsZero() && time.Since(w.at) < wslCapEvery {
		return w.last
	}
	w.at, w.last = time.Now(), nil
	if e := DetectEngine(sys); !e.Usable || e.ContainerOS != "linux" {
		return nil
	}
	o := l.cfg.WSLCapOS
	if o == nil {
		o = NewWSLCapOS(sys, l.cfg.Gate.SlotsUsed)
	}
	text, _, err := o.ReadConfig()
	if err != nil {
		l.cfg.Logger.Warn("the WSL cap could not be read", "err", err)
		return nil
	}
	mem, procs := appliedOf(text)
	if mem <= 0 {
		return nil
	}
	w.last = &agentv1.WslCapReport{
		DesiredMemoryGib: int32(mem), DesiredProcessors: int32(procs), //nolint:gosec // small
		AppliedMemoryGib: int32(mem), AppliedProcessors: int32(procs), //nolint:gosec // small
		State: WSLCapApplied,
	}
	return w.last
}

// wslCapReport is the report of the WSL cap with the proposal and the approved
// change (CRSP976). It is nil where there is no WSL to speak of.
func (l *link) wslCapReport() *agentv1.WslCapReport {
	sys := l.cfg.sys()
	if sys.GOOS() != "windows" {
		return nil
	}
	base := l.readWSLCap()
	w := &l.wsl
	w.mu.Lock()
	defer w.mu.Unlock()
	set, have := l.cfg.Gate.Settings()
	if !have {
		return base
	}
	approval := ""
	if set.WSLApproval != nil {
		approval = set.WSLApproval.ID
	}
	every := wslCapEvery
	if w.keeper != nil && w.waiting {
		every = wslCapSoon
	}
	if !w.stepAt.IsZero() && approval == w.approval && time.Since(w.stepAt) < every {
		return w.stepped
	}
	if w.keeper == nil {
		o := l.cfg.WSLCapOS
		if o == nil {
			o = NewWSLCapOS(sys, l.cfg.Gate.SlotsUsed)
		}
		w.keeper = &WSLKeeper{OS: o, Gate: l.cfg.Gate, Sys: sys, Facts: l.wslFacts, Now: time.Now, Log: l.cfg.Logger}
		if l.cfg.DataDir != "" {
			w.keeper.Path = filepath.Join(l.cfg.DataDir, "wslcap.json")
		}
	}
	e := DetectEngine(sys)
	w.stepAt, w.approval = time.Now(), approval
	w.stepped = w.keeper.Step(set, base, e.Usable && e.ContainerOS == "linux")
	s := w.stepped.GetState()
	w.waiting = s == machines.WSLCapRestarting || s == machines.WSLCapApprovedWaiting
	return w.stepped
}

// wslFacts are the sampler's figures for a proposal.
func (l *link) wslFacts() WSLFacts {
	f := WSLFacts{LogicalCPUs: runtime.NumCPU()}
	if l.cfg.Sampler == nil {
		return f
	}
	l.factMu.Lock()
	f.TotalBytes = uint64(max(l.facts.GetMemoryBytes(), 0)) //nolint:gosec // not negative
	l.factMu.Unlock()
	f.Host, f.WSL = l.cfg.Sampler.HostUse().Stats(time.Now()), l.cfg.Sampler.WSLUse().Stats(time.Now())
	// Asking a stopped WSL would start it: ask only while its machine is up.
	if rep, ok := l.cfg.Sampler.Latest(); !ok || rep.WSLVMBytes <= 0 {
		return f
	}
	if res, ok := l.cfg.sys().Run(load.WSLMemoryArgs); ok && res.Code == 0 {
		if g, ok := load.ParseGuestMemory(res.Out); ok {
			f.GuestTotalBytes = uint64(max(g.TotalBytes, 0))
		}
	}
	return f
}
