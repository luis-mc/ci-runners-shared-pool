package scheduling

import (
	"fmt"
	"time"
)

// Bounds of a job timeout. A job never gets less than MinJobTimeout, so a short job that is slow once is not killed, and never
// more than MaxJobTimeout, GitHub's own limit for a job on a self-hosted runner being 5 days but a pool job over 6 hours is a
// stuck job (D772).
const (
	MinJobTimeout = 10 * time.Minute
	MaxJobTimeout = 6 * time.Hour
	// DefaultJobTimeout is used when the job has no history yet (the first run of a workflow).
	DefaultJobTimeout = 30 * time.Minute
	// timeoutFactor is how many times the typical run a job may take before crsp calls it stuck.
	timeoutFactor = 3
)

// JobTimeout is how long one job may run: three times its typical run (the 90th percentile of the last runs of the same
// job), inside MinJobTimeout and MaxJobTimeout. A job without history gets DefaultJobTimeout. The second value is the reason
// the console shows where it matters (D775).
func JobTimeout(typical time.Duration) (time.Duration, string) {
	if typical <= 0 {
		return DefaultJobTimeout, fmt.Sprintf("No earlier run of this job, so crsp allows %s.", words(DefaultJobTimeout))
	}
	t := typical * timeoutFactor
	switch {
	case t < MinJobTimeout:
		return MinJobTimeout, fmt.Sprintf("This job usually takes %s; crsp allows at least %s.", words(typical), words(MinJobTimeout))
	case t > MaxJobTimeout:
		return MaxJobTimeout, fmt.Sprintf("This job usually takes %s; crsp stops any job after %s.", words(typical), words(MaxJobTimeout))
	}
	return t, fmt.Sprintf("This job usually takes %s; crsp allows three times that, %s.", words(typical), words(t))
}

// words writes a duration the way the console does: whole minutes, or hours and minutes.
func words(d time.Duration) string {
	m := int(d.Round(time.Minute) / time.Minute)
	if m < 60 {
		return fmt.Sprintf("%d min", m)
	}
	if m%60 == 0 {
		return fmt.Sprintf("%d h", m/60)
	}
	return fmt.Sprintf("%d h %d min", m/60, m%60)
}
