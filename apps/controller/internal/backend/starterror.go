package backend

import (
	"strconv"
	"strings"
)

// LogTailLines is how many lines of the runner log a failed start keeps.
const LogTailLines = 40

// logMarker starts the log part of a StartError's text. The agent link carries
// an error as plain text, so the controller splits it again with SplitStartError.
const logMarker = "--- runner log"

// StartError is a failed start with the evidence the rollback would delete: the
// last lines of the runner log and the exit code of ./run.sh when it ran and
// ended (CRSP844). Summary is one line.
type StartError struct {
	Summary  string
	LogTail  string
	ExitCode *int
}

// Error is the summary, then the log tail under a marker line.
func (e *StartError) Error() string {
	if e.LogTail == "" && e.ExitCode == nil {
		return e.Summary
	}
	head := logMarker + " (last " + strconv.Itoa(LogTailLines) + " lines)"
	if e.ExitCode != nil {
		head += ", exit code " + strconv.Itoa(*e.ExitCode)
	}
	head += " ---"
	out := e.Summary + "\n" + head
	if e.LogTail != "" {
		out += "\n" + e.LogTail
	}
	return out
}

// SplitStartError reads the text of a StartError back: the one-line summary,
// the log tail and the exit code. Text with no marker is all summary, so an
// error of any other kind passes through. The summary is the first line.
func SplitStartError(text string) (summary, tail string, exit *int) {
	text = strings.TrimSpace(text)
	i := strings.Index(text, "\n"+logMarker)
	if i < 0 {
		return text, "", nil
	}
	summary = strings.TrimSpace(text[:i])
	rest := text[i+1:]
	head, tail, _ := strings.Cut(rest, "\n")
	if _, code, ok := strings.Cut(head, "exit code "); ok {
		if n, err := strconv.Atoi(strings.TrimSpace(strings.TrimSuffix(strings.TrimSpace(code), "---"))); err == nil {
			exit = &n
		}
	}
	return summary, strings.TrimSpace(tail), exit
}

// LastLines keeps the last n non-empty-trailing lines of s.
func LastLines(s string, n int) string {
	s = strings.TrimRight(s, "\r\n \t")
	if s == "" {
		return ""
	}
	lines := strings.Split(s, "\n")
	if len(lines) > n {
		lines = lines[len(lines)-n:]
	}
	return strings.Join(lines, "\n")
}
