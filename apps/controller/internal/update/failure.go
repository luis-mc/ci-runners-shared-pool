package update

import (
	"context"
	"io"
	"os"
	"path/filepath"
	"strings"
)

const (
	logTailBytes = 96 << 10
	logLineMax   = 300
	errorLinesN  = 12
)

// relevant says a log line belongs to an update, a restart, a drain or an installer run, or is
// a warning or error: the lines that explain why one failed.
func relevant(line string) bool {
	l := strings.ToLower(line)
	for _, k := range []string{"update", "restart", "drain", "msiexec", "installer", "install", "error", "warn", "fail", "refus", "return value 3", "rollback", "lock"} {
		if strings.Contains(l, k) {
			return true
		}
	}
	return false
}

// tailLines reads the last logTailBytes of path and returns its relevant lines, oldest first.
func tailLines(path string) []string {
	f, err := os.Open(path) //nolint:gosec // a log of this product
	if err != nil {
		return nil
	}
	defer func() { _ = f.Close() }()
	fi, err := f.Stat()
	if err != nil {
		return nil
	}
	if fi.Size() > logTailBytes {
		if _, err := f.Seek(fi.Size()-logTailBytes, io.SeekStart); err != nil {
			return nil
		}
	}
	b, err := io.ReadAll(f)
	if err != nil {
		return nil
	}
	s := decodeLog(b)
	var out []string
	for _, ln := range strings.Split(strings.ReplaceAll(s, "\r\n", "\n"), "\n") {
		ln = strings.TrimSpace(ln)
		if ln == "" || !relevant(ln) {
			continue
		}
		if len(ln) > logLineMax {
			ln = ln[:logLineMax] + "…"
		}
		out = append(out, ln)
	}
	return out
}

// errorLines returns the last relevant lines of the controller's own logs for a failed update or
// restart: the controller reads them itself, because the owner cannot read the data folder
// without admin rights (CRSP418). The installer log of an MSI update comes first (it is the
// cause), then the update log, then the controller's own log. At most errorLinesN lines.
func (m *Manager) errorLines(sg *Stage) []string {
	var paths []string
	if sg != nil && sg.LogPath != "" {
		paths = append(paths, sg.LogPath)
	}
	paths = append(paths, filepath.Join(m.o.Dir, LogFile))
	paths = append(paths, m.o.LogFiles...)
	seen := map[string]bool{}
	var all [][]string
	for _, p := range paths {
		if p == "" || seen[p] {
			continue
		}
		seen[p] = true
		if ls := tailLines(p); len(ls) > 0 {
			all = append(all, ls)
		}
	}
	// Take the newest lines of each file in turn, so one noisy log does not hide the others.
	var out []string
	per := errorLinesN / max(len(all), 1)
	for _, ls := range all {
		if len(ls) > per {
			ls = ls[len(ls)-per:]
		}
		out = append(out, ls...)
	}
	if len(out) > errorLinesN {
		out = out[len(out)-errorLinesN:]
	}
	return out
}

// FailureDetail is the cause and the log lines of the last failed or refused update or restart:
// the error the manager holds, else the stage file's (a failure from before a restart).
func (m *Manager) FailureDetail(context.Context) (string, []string) {
	m.mu.Lock()
	cause := m.errText
	m.mu.Unlock()
	sg, ok := ReadStage(m.o.Dir)
	var sp *Stage
	if ok {
		sp = &sg
		if cause == "" && sg.Name == StageFailed {
			cause = sg.Error
		}
	}
	if cause == "" {
		return "", nil
	}
	return cause, m.errorLines(sp)
}
