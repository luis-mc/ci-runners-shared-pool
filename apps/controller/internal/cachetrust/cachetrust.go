// Package cachetrust decides whether a job may write the per-repository cache
// disk of a Windows VM (runners R5.162, CRSP897). Only code of the repository's
// own default branch writes the cache; a pull request, another branch, a merge
// queue run or a job whose facts are missing writes into a throwaway layer that
// vanishes with the VM. Unknown trust means no write.
package cachetrust

import "strings"

// Trust is the answer: the cache disk itself is written (Trusted) or a layer
// that vanishes is written (anything else).
type Trust string

const (
	// Trusted jobs write the cache disk.
	Trusted Trust = "trusted"
	// Untrusted jobs get a throwaway layer.
	Untrusted Trust = "untrusted"
	// Unknown is the answer when a fact is missing; it is treated as Untrusted.
	Unknown Trust = ""
)

// Facts are what is known of the job when its VM is made.
type Facts struct {
	// Event is the GitHub event of the run: push, schedule, workflow_dispatch,
	// pull_request, pull_request_target, merge_group and so on.
	Event string
	// Branch is the branch the run is for (HeadBranch).
	Branch string
	// DefaultBranch is the default branch of the repository; empty when not known.
	DefaultBranch string
	// FromFork is true for a pull request from a fork.
	FromFork bool
	// Partial is true when the job facts are still incomplete (fork status not read).
	Partial bool
}

// Of decides the trust of a job. It is strict: any missing fact is Unknown.
func Of(f Facts) Trust {
	if f.Partial {
		return Unknown
	}
	ev := strings.ToLower(strings.TrimSpace(f.Event))
	if ev == "" || f.DefaultBranch == "" || strings.TrimSpace(f.Branch) == "" {
		return Unknown
	}
	if f.FromFork {
		return Untrusted
	}
	switch ev {
	case "push", "schedule", "workflow_dispatch", "repository_dispatch":
		if f.Branch == f.DefaultBranch {
			return Trusted
		}
		return Untrusted
	default:
		// pull_request, pull_request_target, merge_group, workflow_run and every
		// event not named above: its code may be someone else's.
		return Untrusted
	}
}

// MayWrite is true only for Trusted.
func (t Trust) MayWrite() bool { return t == Trusted }

// String is the wire value ("" for Unknown).
func (t Trust) String() string { return string(t) }

// Parse reads a wire value; anything else is Unknown.
func Parse(s string) Trust {
	switch Trust(s) {
	case Trusted:
		return Trusted
	case Untrusted:
		return Untrusted
	}
	return Unknown
}

// OwnCode says whether a job runs code of the repository's own branches, so it
// may save to the cache service of its machine (CRSP971, owner decision of 02
// Jan 2027: own branches save, forks never). This is wider than Of, which the
// Windows VM cache disk keeps. A missing fact is false, and so are the events
// whose code or input can come from a fork although the run is the
// repository's own.
func OwnCode(f Facts) bool {
	if f.Partial || f.FromFork {
		return false
	}
	switch strings.ToLower(strings.TrimSpace(f.Event)) {
	case "", "pull_request_target", "workflow_run", "issue_comment":
		return false
	}
	return true
}
