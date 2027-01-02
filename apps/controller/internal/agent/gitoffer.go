package agent

import (
	"errors"
	"fmt"
	"regexp"
	"strings"
	"sync"
	"time"
)

// CRSP937: on Debian, Ubuntu and Fedora the package manager installs the distribution's Git, which trails upstream by
// months. The newest version crsp can put on such a machine is what the package manager offers, not upstream's.

var (
	aptInstalledRe = regexp.MustCompile(`(?m)^\s*Installed:\s*(\S+)`)
	aptCandidateRe = regexp.MustCompile(`(?m)^\s*Candidate:\s*(\S+)`)
	// pkgVersionRe takes the upstream numbers of a package version: `1:2.47.3-0+deb13u1` gives 2.47.3.
	pkgVersionRe = regexp.MustCompile(`^(?:\d+:)?(\d+(?:\.\d+){1,2})`)
)

// parsePackageVersion reads the numbers of a Debian or RPM package version ("" when it has none).
func parsePackageVersion(s string) string {
	m := pkgVersionRe.FindStringSubmatch(strings.TrimSpace(s))
	if m == nil {
		return ""
	}
	return m[1]
}

// gitOffer asks the package manager what it can install for Git. fromDistribution is true when the installed Git belongs to
// the package manager (apt or rpm); candidate is then the version it offers, "" when that could not be read. On Windows and
// macOS, and on a Linux whose Git the package manager does not own, it is false and the upstream check stands.
func gitOffer(sys Sys) (candidate string, fromDistribution bool) {
	if sys.GOOS() != "linux" {
		return "", false
	}
	if r, ok := sys.Run([]string{"apt-cache", "policy", "git"}); ok && r.Code == 0 {
		inst := aptInstalledRe.FindStringSubmatch(r.Out)
		if inst == nil || inst[1] == "(none)" {
			return "", false
		}
		if c := aptCandidateRe.FindStringSubmatch(r.Out); c != nil && c[1] != "(none)" {
			return parsePackageVersion(c[1]), true
		}
		return "", true
	}
	if r, ok := sys.Run([]string{"rpm", "-q", "--qf", "%{VERSION}", "git"}); ok && r.Code == 0 {
		if r2, ok := sys.Run([]string{"dnf", "-q", "repoquery", "--latest-limit=1", "--qf", "%{version}", "git"}); ok && r2.Code == 0 {
			return parsePackageVersion(lastLine(r2.Out)), true
		}
		return "", true
	}
	return "", false
}

// NewGitOfferProbe runs gitOffer through sys and keeps the answer for gitProbeEvery (CRSP937).
func NewGitOfferProbe(sys Sys, now func() time.Time) func() (string, bool) {
	var (
		mu   sync.Mutex
		at   time.Time
		cand string
		from bool
	)
	return func() (string, bool) {
		mu.Lock()
		defer mu.Unlock()
		if at.IsZero() || now().Sub(at) >= gitProbeEvery {
			cand, from = gitOffer(sys)
			at = now()
		}
		return cand, from
	}
}

// UpdateGit updates Git with the machine's package manager and returns the version it has after (CRSP937). Every failure is
// plain words that name what failed and carry the last line the program said, so the console can show the real reason.
func UpdateGit(sys Sys) (string, error) {
	var argv []string
	switch sys.GOOS() {
	case "linux":
		if r, ok := sys.Run([]string{"apt-cache", "policy", "git"}); ok && r.Code == 0 {
			argv = []string{"env", "DEBIAN_FRONTEND=noninteractive", "apt-get", "install", "-y", "--only-upgrade", "git"}
		} else if _, ok := sys.Run([]string{"rpm", "-q", "git"}); ok {
			argv = []string{"dnf", "-y", "upgrade", "git"}
		} else {
			return "", errors.New("git does not come from a package manager crsp knows on this machine (apt or dnf); update it the way it was installed")
		}
	case "windows":
		argv = []string{"winget", "upgrade", "--id", "Git.Git", "-e", "--silent", "--accept-source-agreements", "--accept-package-agreements"}
	default:
		return "", errors.New("crsp does not update git on this system; run brew upgrade git as your own user")
	}
	r, ok := sys.Run(argv)
	if !ok {
		return "", fmt.Errorf("%s could not be started on this machine, so Git was not updated", pkgManagerName(argv))
	}
	if r.TimedOut {
		return "", fmt.Errorf("%s did not answer in time, so Git was not updated", pkgManagerName(argv))
	}
	if r.Code != 0 {
		say := lastLine(r.Out)
		if say == "" {
			say = fmt.Sprintf("it exited with code %d and said nothing", r.Code)
		}
		return "", fmt.Errorf("%s could not update Git: %s", pkgManagerName(argv), say)
	}
	v := ""
	if g, ok := sys.Run([]string{"git", "--version"}); ok && g.Code == 0 {
		v = ParseGitVersion(g.Out)
	}
	return v, nil
}

// pkgManagerName names the program of an update command ("apt-get" when it runs under env).
func pkgManagerName(argv []string) string {
	if len(argv) > 0 && argv[0] == "env" {
		for _, a := range argv[1:] {
			if !strings.Contains(a, "=") {
				return a
			}
		}
	}
	return argv[0]
}
