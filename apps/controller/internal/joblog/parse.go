// Package joblog serves the log of one finished job from GitHub, split by step, with error and warning
// lines marked and secrets redacted (Port round 1, task P6). GitHub's log is complete only after the job
// ends (Q-X6), so a running job answers "not available yet". These are GitHub job logs; the controller's
// own logs are internal/logs and are not mixed in here.
package joblog

import (
	"bufio"
	"io"
	"regexp"
	"strings"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/redact"
)

// Kind is how a line is shown.
type Kind string

// The kinds a line can have.
const (
	KindPlain   Kind = "plain"
	KindCommand Kind = "command"
	KindGroup   Kind = "group"
	KindError   Kind = "error"
	KindWarning Kind = "warning"
)

// Line is one redacted line of a step. N counts from 1 inside the step.
type Line struct {
	N    int
	At   time.Time
	Kind Kind
	Text string
}

// Step is a step of the job as GitHub names it.
type Step struct {
	Number      int
	Name        string
	Status      string // queued, in_progress, completed
	Conclusion  string // success, failure, skipped, cancelled, timed_out
	StartedAt   time.Time
	CompletedAt time.Time
}

// MaxLineBytes cuts a single line; GitHub lines can be huge (minified output).
const MaxLineBytes = 8 << 10

var (
	stamp    = regexp.MustCompile(`^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z) ?`)
	failExit = regexp.MustCompile(`(?i)^(error: )?process completed with exit code [1-9]\d*\.?$`)
)

// rawLine is a log line with the timestamp split off.
type rawLine struct {
	at   time.Time
	text string
}

// readLines reads the whole log, redacts it as one text (so multi-line secrets are caught), and splits it.
// maxBytes caps what is read; over is true when the log was longer.
func readLines(r io.Reader, rd *redact.Redactor, maxBytes int64) (lines []rawLine, over bool, err error) {
	lr := &io.LimitedReader{R: r, N: maxBytes + 1}
	b, err := io.ReadAll(lr)
	if err != nil {
		return nil, false, err
	}
	if int64(len(b)) > maxBytes {
		over = true
		b = b[:maxBytes]
	}
	text := strings.TrimPrefix(string(b), "\xef\xbb\xbf")
	if rd != nil {
		text = rd.Redact(text)
	}
	sc := bufio.NewScanner(strings.NewReader(text))
	sc.Buffer(make([]byte, 64<<10), 16<<20)
	for sc.Scan() {
		l := strings.TrimRight(sc.Text(), "\r")
		var at time.Time
		if m := stamp.FindStringSubmatch(l); m != nil {
			at, _ = time.Parse(time.RFC3339Nano, m[1])
			l = l[len(m[0]):]
		}
		if len(l) > MaxLineBytes {
			l = strings.ToValidUTF8(l[:MaxLineBytes], "") + " ... (line cut)"
		}
		lines = append(lines, rawLine{at: at, text: l})
	}
	return lines, over, sc.Err()
}

// classify turns a raw text into a kind and the text to show. ok is false for lines that are not shown
// (##[endgroup], ##[debug]).
func classify(text string) (Kind, string, bool) {
	switch {
	case strings.HasPrefix(text, "##[group]"):
		return KindGroup, strings.TrimPrefix(text, "##[group]"), true
	case strings.HasPrefix(text, "##[endgroup]"), strings.HasPrefix(text, "##[debug]"):
		return "", "", false
	case strings.HasPrefix(text, "##[error]"):
		return KindError, strings.TrimPrefix(text, "##[error]"), true
	case strings.HasPrefix(text, "##[warning]"):
		return KindWarning, strings.TrimPrefix(text, "##[warning]"), true
	case strings.HasPrefix(text, "##[notice]"):
		return KindPlain, strings.TrimPrefix(text, "##[notice]"), true
	case strings.HasPrefix(text, "[command]"):
		return KindCommand, strings.TrimPrefix(text, "[command]"), true
	case failExit.MatchString(strings.TrimSpace(text)):
		return KindError, text, true
	}
	return KindPlain, text, true
}

// isBoundary says a group line starts a step of the workflow: GitHub writes "Run <command>" for a run or
// uses step and "Post Run <action>" for a post step.
func isBoundary(text string) bool {
	if !strings.HasPrefix(text, "##[group]") {
		return false
	}
	g := strings.TrimPrefix(text, "##[group]")
	return strings.HasPrefix(g, "Run ") || strings.HasPrefix(g, "Post ")
}

// completeJobStart is the first line GitHub writes for the last step, "Complete job".
const completeJobStart = "Cleaning up orphan processes"

// skipped says the step has no log lines.
func skipped(s Step) bool {
	return s.Conclusion == "skipped" || s.Status == "queued" || s.Status == "pending"
}

// Split assigns the lines to the steps. The first step ("Set up job") owns the lines before the first
// "Run" or "Post" group; each such group, in order, starts the next step that ran; "Cleaning up orphan
// processes" starts the last step. A boundary beyond the steps that ran stays with the step before. The
// result has one slice (possibly empty) per step, in step order. Lines are classified and numbered here.
func Split(lines []rawLine, steps []Step) [][]Line {
	out := make([][]Line, len(steps))
	if len(steps) == 0 {
		return out
	}
	var order []int // indexes of steps that ran, between first and last
	for i := 1; i < len(steps)-1; i++ {
		if !skipped(steps[i]) {
			order = append(order, i)
		}
	}
	last := len(steps) - 1
	cur, next := 0, 0
	lastStarted := len(steps) == 1
	for _, l := range lines {
		switch {
		case isBoundary(l.text) && next < len(order):
			cur = order[next]
			next++
		case !lastStarted && last > 0 && strings.HasPrefix(l.text, completeJobStart) && !skipped(steps[last]):
			cur = last
			lastStarted = true
		}
		k, text, ok := classify(l.text)
		if !ok {
			continue
		}
		out[cur] = append(out[cur], Line{N: len(out[cur]) + 1, At: l.at, Kind: k, Text: text})
	}
	return out
}
