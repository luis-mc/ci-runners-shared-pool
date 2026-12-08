package api

// The rules of the recommendations route (CRSP730). Each rule is a small pure function over facts the store reads;
// the thresholds are constants so a test can pin each one. Nothing here is stored.

import (
	"fmt"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/consolepath"
	"math"
	"sort"
	"strconv"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api/gen"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/jobsdata"
)

// Thresholds of the four rules.
const (
	// machine_busy: a load sample is busy at CPU or memory at or over these lines; the machine is busy when at
	// least recBusyShare of its samples of the last 24 hours were, with at least recMinLoadSamples of them
	// (one hour at 15 second steps) so a new machine is not judged.
	recBusyCPUPct     = 85.0
	recBusyMemPct     = 90.0
	recBusyShare      = 0.60
	recMinLoadSamples = 240
	recBusyWarnShare  = 0.85
	recLoadWindow     = 24 * time.Hour
	// repo_waits: a repository with at least recMinWaitJobs finished jobs in 24 hours, whose median wait is at
	// least recWaitP50 or whose 95th percentile is at least recWaitP95. It is a warning when the median is over.
	recMinWaitJobs = 5
	recWaitP50     = 2 * time.Minute
	recWaitP95     = 10 * time.Minute
	recWaitWindow  = 24 * time.Hour
	// runner_idle: a persistent runner, older than this, whose last job ended before it (or that never ran one).
	recRunnerIdle = 3 * 24 * time.Hour
	// machine_offline: an active machine that has not been seen for this long.
	recOfflineAfter = 10 * time.Minute
	// recWarnOfflineAfter is when an offline machine becomes a warning.
	recWarnOfflineAfter = time.Hour
	// recMaxItems bounds the answer.
	recMaxItems = 100
)

func recQuery(now time.Time) jobsdata.PoolFactsQuery {
	return jobsdata.PoolFactsQuery{Now: now, LoadSince: now.Add(-recLoadWindow), BusyCPUPct: recBusyCPUPct, BusyMemPct: recBusyMemPct,
		WaitSince: now.Add(-recWaitWindow), RunnerIdleBefore: now.Add(-recRunnerIdle)}
}

// recommend applies every rule and orders the result: warnings first, then by kind and subject name.
func recommend(f jobsdata.PoolFacts, now time.Time) []gen.Recommendation {
	out := []gen.Recommendation{}
	for _, m := range f.Machines {
		out = appendOpt(out, ruleMachineOffline(m, now))
		out = appendOpt(out, ruleMachineBusy(m))
	}
	for _, w := range f.Waits {
		out = appendOpt(out, ruleRepoWaits(w))
	}
	for _, r := range f.Runners {
		out = appendOpt(out, ruleRunnerIdle(r, now))
	}
	sort.SliceStable(out, func(i, j int) bool {
		a, b := out[i], out[j]
		if a.Severity != b.Severity {
			return a.Severity == gen.RecommendationSeverityWarn
		}
		if a.Kind != b.Kind {
			return a.Kind < b.Kind
		}
		return a.Subject.Name < b.Subject.Name
	})
	if len(out) > recMaxItems {
		out = out[:recMaxItems]
	}
	return out
}

func appendOpt(out []gen.Recommendation, r *gen.Recommendation) []gen.Recommendation {
	if r == nil {
		return out
	}
	return append(out, *r)
}

func ev(key string, v float64, unit string) gen.RecommendationEvidence {
	e := gen.RecommendationEvidence{Key: key, Value: float32(math.Round(v*100) / 100)}
	if unit != "" {
		e.Unit = &unit
	}
	return e
}

func ruleMachineBusy(m jobsdata.MachineFact) *gen.Recommendation {
	if m.Samples < recMinLoadSamples || m.BusySamples == 0 {
		return nil
	}
	share := float64(m.BusySamples) / float64(m.Samples)
	if share < recBusyShare {
		return nil
	}
	sev := gen.RecommendationSeverityInfo
	if share >= recBusyWarnShare {
		sev = gen.RecommendationSeverityWarn
	}
	return &gen.Recommendation{
		Id: "machine_busy:" + m.ID, Kind: gen.RecommendationKindMachineBusy, Severity: sev,
		Subject: gen.RecommendationSubject{Type: gen.RecommendationSubjectTypeMachine, Id: m.ID, Name: m.Name},
		Text: fmt.Sprintf("%s was busy for %d%% of the last day. Add a machine or lower its job slots so jobs do not slow down.",
			m.Name, int(math.Round(share*100))),
		Evidence: []gen.RecommendationEvidence{ev("busy_share", share*100, "percent"), ev("busy_samples", float64(m.BusySamples), "samples"),
			ev("samples", float64(m.Samples), "samples"), ev("cpu_line", recBusyCPUPct, "percent"), ev("memory_line", recBusyMemPct, "percent")},
		Path: consolepath.Machine(m.ID),
	}
}

func ruleMachineOffline(m jobsdata.MachineFact, now time.Time) *gen.Recommendation {
	if m.Online {
		return nil
	}
	var away time.Duration
	text := fmt.Sprintf("%s is offline and has never been seen. Check that its agent is running.", m.Name)
	if !m.LastSeen.IsZero() {
		away = now.Sub(m.LastSeen)
		if away < recOfflineAfter {
			return nil
		}
		text = fmt.Sprintf("%s has been offline for %s. Check that the machine is on and its agent is running.", m.Name, spoken(away))
	}
	sev := gen.RecommendationSeverityInfo
	if away >= recWarnOfflineAfter || m.LastSeen.IsZero() {
		sev = gen.RecommendationSeverityWarn
	}
	evs := []gen.RecommendationEvidence{}
	if !m.LastSeen.IsZero() {
		evs = append(evs, ev("offline_minutes", away.Minutes(), "minutes"))
	}
	return &gen.Recommendation{
		Id: "machine_offline:" + m.ID, Kind: gen.RecommendationKindMachineOffline, Severity: sev,
		Subject: gen.RecommendationSubject{Type: gen.RecommendationSubjectTypeMachine, Id: m.ID, Name: m.Name},
		Text:    text, Evidence: evs, Path: consolepath.Machine(m.ID),
	}
}

func ruleRepoWaits(w jobsdata.RepoWaitFact) *gen.Recommendation {
	if len(w.Waits) < recMinWaitJobs {
		return nil
	}
	p50, p95 := percentile(w.Waits, 0.50), percentile(w.Waits, 0.95)
	over50, over95 := p50 >= recWaitP50.Seconds(), p95 >= recWaitP95.Seconds()
	if !over50 && !over95 {
		return nil
	}
	sev := gen.RecommendationSeverityInfo
	if over50 {
		sev = gen.RecommendationSeverityWarn
	}
	return &gen.Recommendation{
		Id: "repo_waits:" + strconv.FormatInt(w.RepositoryID, 10), Kind: gen.RecommendationKindRepoWaits, Severity: sev,
		Subject: gen.RecommendationSubject{Type: gen.RecommendationSubjectTypeRepository, Id: strconv.FormatInt(w.RepositoryID, 10), Name: w.Repository},
		Text: fmt.Sprintf("Jobs of %s wait %s for a runner in the middle and %s at the slowest. Add a runner or pick a bigger size.",
			w.Repository, spoken(recSeconds(p50)), spoken(recSeconds(p95))),
		Evidence: []gen.RecommendationEvidence{ev("wait_p50_seconds", p50, "seconds"), ev("wait_p95_seconds", p95, "seconds"),
			ev("jobs", float64(len(w.Waits)), "jobs")},
		Path: consolepath.PoolRunners,
	}
}

func ruleRunnerIdle(r jobsdata.RunnerFact, now time.Time) *gen.Recommendation {
	since := r.LastJob
	if since.IsZero() {
		since = r.Created
	}
	if since.IsZero() || now.Sub(since) < recRunnerIdle {
		return nil
	}
	days := now.Sub(since).Hours() / 24
	text := fmt.Sprintf("%s has not run a job for %d days. Remove it if nothing needs it.", r.Name, int(days))
	if r.LastJob.IsZero() {
		text = fmt.Sprintf("%s has never run a job in %d days. Remove it if nothing needs it.", r.Name, int(days))
	}
	return &gen.Recommendation{
		Id: "runner_idle:" + r.ID, Kind: gen.RecommendationKindRunnerIdle, Severity: gen.RecommendationSeverityInfo,
		Subject:  gen.RecommendationSubject{Type: gen.RecommendationSubjectTypeRunner, Id: r.ID, Name: r.Name},
		Text:     text,
		Evidence: []gen.RecommendationEvidence{ev("idle_days", math.Floor(days), "days")},
		Path:     consolepath.PoolRunners,
	}
}

// percentile is the nearest-rank percentile of values (not sorted); p is 0 to 1.
func percentile(values []float64, p float64) float64 {
	if len(values) == 0 {
		return 0
	}
	s := append([]float64(nil), values...)
	sort.Float64s(s)
	i := int(math.Ceil(p*float64(len(s)))) - 1
	if i < 0 {
		i = 0
	}
	return s[i]
}

func recSeconds(f float64) time.Duration { return time.Duration(f * float64(time.Second)) }

// spoken is a duration in words: "45 seconds", "12 minutes", "5 hours", "3 days".
func spoken(d time.Duration) string {
	n, unit := int(d.Round(time.Second)/time.Second), "second"
	switch {
	case d >= 48*time.Hour:
		n, unit = int(d.Hours()/24), "day"
	case d >= 2*time.Hour:
		n, unit = int(d.Hours()), "hour"
	case d >= 2*time.Minute:
		n, unit = int(d.Minutes()), "minute"
	}
	if n == 1 {
		return "1 " + unit
	}
	return fmt.Sprintf("%d %ss", n, unit)
}
