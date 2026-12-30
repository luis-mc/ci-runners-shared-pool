package agent

import (
	"regexp"
	"strings"
	"sync"
	"time"
)

// gitVersionRe takes the numbers of `git version 2.45.0.windows.1` or `git version 2.39.3 (Apple Git-146)`.
var gitVersionRe = regexp.MustCompile(`(?i)git version (\d+(?:\.\d+){1,2})`)

// ParseGitVersion reads the version out of `git --version` (CRSP848): the first three numbers, never a suffix. It is ""
// when the text is not a Git version line.
func ParseGitVersion(out string) string {
	m := gitVersionRe.FindStringSubmatch(strings.ReplaceAll(out, "\x00", ""))
	if m == nil {
		return ""
	}
	return m[1]
}

// gitProbeEvery is how long a Git answer is kept: the health report runs often, a Git update rarely.
const gitProbeEvery = 10 * time.Minute

// NewGitProbe runs `git --version` through sys and keeps the answer for gitProbeEvery (CRSP848).
func NewGitProbe(sys Sys, now func() time.Time) func() string {
	var (
		mu   sync.Mutex
		at   time.Time
		last string
	)
	return func() string {
		mu.Lock()
		defer mu.Unlock()
		if !at.IsZero() && now().Sub(at) < gitProbeEvery {
			return last
		}
		last = ""
		if r, ok := sys.Run([]string{"git", "--version"}); ok && r.Code == 0 {
			last = ParseGitVersion(r.Out)
		}
		at = now()
		return last
	}
}
