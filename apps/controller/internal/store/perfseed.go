package store

import (
	"context"
	"database/sql"
	"fmt"
	"math/rand/v2"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/addresses"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/auth"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/jobsdata"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/machines"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runners"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/store/sqlcgen"
)

// ScaleSeed describes a seeded test database at the scale the console is measured at (CRSP410): thousands of past
// jobs over many days, several repositories, machines and slots, and dozens of jobs open at once. The same seed
// feeds the `crsp-seed` command (a local build to open in a browser) and the Go benchmarks, so both measure the
// same data. It touches no network.
type ScaleSeed struct {
	Jobs         int       // finished and open jobs in total
	Days         int       // the span the finished jobs cover
	Repositories int       // pool repositories
	Machines     int       // machines
	SlotsPerMach int       // job slots (and runners) per machine
	Running      int       // jobs running now
	Queued       int       // jobs waiting now
	Now          time.Time // the clock the data is laid out against
	Seed         uint64    // random seed, so two runs build the same data
	JobsPerRun   int       // jobs of one run
	Owner        auth.User // the signed-in owner
	NoHistory    bool      // skip the audit trail, notices, test results and the rest: jobs and the fleet only
}

// DefaultScaleSeed is the owner's measuring scale: 20 000 jobs over 30 days, 7 repositories, 4 machines, 12 slots,
// dozens running at once.
func DefaultScaleSeed(now time.Time) ScaleSeed {
	return ScaleSeed{Jobs: 20000, Days: 30, Repositories: 7, Machines: 4, SlotsPerMach: 3, Running: 36, Queued: 24, Now: now,
		Seed: 410, JobsPerRun: 3, Owner: auth.User{GitHubID: 4100, Login: "owner", Role: auth.RoleOwner}}
}

// SeedScale fills an empty database with the seed and returns the session cookie value that signs in as the owner.
func (s *Store) SeedScale(ctx context.Context, p ScaleSeed) (cookie string, err error) {
	rng := rand.New(rand.NewPCG(p.Seed, p.Seed^0x9e3779b97f4a7c15))
	if p.JobsPerRun < 1 {
		p.JobsPerRun = 3
	}
	if err := s.seedAccess(ctx, p); err != nil {
		return "", err
	}
	cookie = auth.RandomToken(32)
	au := s.Auth()
	if err := au.InsertSession(ctx, auth.Session{IDHash: auth.Hash(cookie), CSRFHash: auth.Hash("csrf"), UserID: p.Owner.GitHubID, Source: "web"}); err != nil {
		return "", err
	}
	if err := s.seedFleet(ctx, p); err != nil {
		return "", err
	}
	if err := s.seedJobs(ctx, p, rng); err != nil {
		return "", err
	}
	if p.NoHistory {
		return cookie, nil
	}
	return cookie, s.seedHistory(ctx, p, rng)
}

func (s *Store) seedAccess(ctx context.Context, p ScaleSeed) error {
	au := s.Auth()
	if err := au.SaveApp(ctx, auth.AppRecord{ID: 1, Slug: "crsp-perf", ClientID: "perf", OwnerLogin: "perf-org", OwnerType: "Organization",
		HTMLURL: addresses.DefaultGitHubURL + "/apps/crsp-perf", WebhookActive: true, Permissions: map[string]string{"actions": "write"}}); err != nil {
		return err
	}
	if err := au.InsertUser(ctx, p.Owner); err != nil {
		return err
	}
	now := fmtTime(p.Now)
	if _, err := s.db.ExecContext(ctx, `INSERT INTO installations (id, account_login, account_type, repository_selection, permissions, updated_at)
		VALUES (1, 'perf-org', 'Organization', 'selected', '{}', ?)`, now); err != nil {
		return err
	}
	for r := 1; r <= p.Repositories; r++ {
		if _, err := s.db.ExecContext(ctx, `INSERT INTO repositories (id, installation_id, full_name, owner, name, visibility, default_branch, pool_on, pool_changed_at, pool_changed_by, updated_at)
			VALUES (?, 1, ?, 'perf-org', ?, 'private', 'main', 1, ?, 'owner', ?)`, r, repoName(r), fmt.Sprintf("repo%d", r), now, now); err != nil {
			return err
		}
		if _, err := s.db.ExecContext(ctx, `INSERT INTO repo_policies (repository_id) VALUES (?)`, r); err != nil {
			return err
		}
	}
	return nil
}

func repoName(r int) string { return fmt.Sprintf("perf-org/repo%d", r) }

func machineID(m int) string     { return fmt.Sprintf("m%d", m) }
func runnerName(m, k int) string { return fmt.Sprintf("m%d-slot%d", m, k) }

func (s *Store) seedFleet(ctx context.Context, p ScaleSeed) error {
	mp, rp := s.MachinePersister(), s.RunnerPersister()
	oses := []string{"linux", "linux", "macos", "windows"}
	for m := 1; m <= p.Machines; m++ {
		os := oses[(m-1)%len(oses)]
		arch := "x64"
		if os == "macos" {
			arch = "arm64"
		}
		mach := machines.Machine{ID: machineID(m), Name: fmt.Sprintf("machine-%d", m), OS: os, Arch: arch, State: "active", IsController: m == 1,
			AgentVersion: "0.1.36", Online: true, Accepting: true, LastSeen: p.Now, JoinedAt: p.Now.AddDate(0, 0, -p.Days),
			Facts:    machines.Facts{HostName: fmt.Sprintf("host-%d", m), OS: os, Arch: arch, Cores: 16, Threads: 32, MemoryBytes: 64 << 30, DiskTotalBytes: 2 << 40, DiskFreeBytes: 1 << 40, AgentVersion: "0.1.36", DetectedAt: p.Now},
			Backends: []machines.Backend{{Name: "container", Present: true, Usable: true, Version: "27"}}}
		if err := mp.SaveMachine(ctx, mach); err != nil {
			return err
		}
		st := machines.Settings{Version: 1, BudgetMemoryPct: 85, BudgetCPUPct: 60, JobSlots: p.SlotsPerMach, LightSlots: 1, HeavySlots: 2,
			SlotMaxAgeMinutes: 120, GatePollSeconds: 15, GateMaxWaitMinutes: 30, GateOnTimeout: "fail", AllowedBackends: []string{"container"}}
		if err := mp.SaveSettings(ctx, mach.ID, st); err != nil {
			return err
		}
		for k := 1; k <= p.SlotsPerMach; k++ {
			rec := runners.Record{ID: fmt.Sprintf("r-%d-%d", m, k), Name: runnerName(m, k), MachineID: mach.ID, OS: os, Arch: arch, Kind: "ephemeral",
				Backend: "container", Isolation: "container", Labels: []string{"self-hosted", os}, Scope: runners.Scope{Kind: "organization", Organization: "perf-org"},
				RunnerVersion: "2.330.0", State: "idle", Managed: true}
			if err := rp.SaveRunner(ctx, rec); err != nil {
				return err
			}
		}
	}
	return nil
}

func (s *Store) seedJobs(ctx context.Context, p ScaleSeed, rng *rand.Rand) error {
	var (
		allRuns  []jobsdata.Run
		allJobs  []jobsdata.Job
		allSteps [][]jobsdata.Step
	)
	names := []string{"build", "test", "lint", "e2e", "package", "docs"}
	branches := []string{"main", "feature/a", "feature/b", "fix/c", "CRSP1-work"}
	open := p.Running + p.Queued
	finishedJobs := p.Jobs - open
	if finishedJobs < 0 {
		finishedJobs = 0
	}
	runs := (p.Jobs + p.JobsPerRun - 1) / p.JobsPerRun
	finishedRuns := finishedJobs / p.JobsPerRun
	span := time.Duration(p.Days) * 24 * time.Hour
	jobID, runID := int64(100000), int64(900000)
	results := []jobsdata.Result{jobsdata.Success, jobsdata.Success, jobsdata.Success, jobsdata.Success, jobsdata.Failure, jobsdata.Cancelled}
	for r := 0; r < runs; r++ {
		runID++
		repo := int64(r%p.Repositories + 1)
		wf := ".github/workflows/ci.yml"
		isOpen := r >= finishedRuns
		created := p.Now.Add(-span + time.Duration(float64(span)*float64(r)/float64(finishedRuns+1)))
		if isOpen {
			created = p.Now.Add(-time.Duration(rng.IntN(40)+1) * time.Minute)
		}
		run := jobsdata.Run{RepositoryID: repo, Repository: repoName(int(repo)), RunID: runID, Attempt: 1, Workflow: wf, WorkflowName: "CI", Event: "push",
			Branch: branches[rng.IntN(len(branches))], HeadSHA: fmt.Sprintf("%040x", runID), HTMLURL: fmt.Sprintf("%s/%s/actions/runs/%d", addresses.DefaultGitHubURL, repoName(int(repo)), runID),
			CreatedAt: created, StartedAt: created.Add(5 * time.Second)}
		if !isOpen {
			run.CompletedAt = created.Add(time.Duration(2+rng.IntN(20)) * time.Minute)
			run.Conclusion = results[rng.IntN(len(results))]
		}
		allRuns = append(allRuns, run)
		for k := 0; k < p.JobsPerRun; k++ {
			jobID++
			name := names[(r+k)%len(names)]
			jt, matrix := jobsdata.SplitName(name)
			m := rng.IntN(p.Machines) + 1
			slot := rng.IntN(p.SlotsPerMach) + 1
			j := jobsdata.Job{ID: jobID, RepositoryID: repo, Repository: repoName(int(repo)), RunID: runID, Attempt: 1, Workflow: wf, Name: name, JobType: jt, Matrix: matrix,
				JobKey: jobsdata.MakeKey(repoName(int(repo)), wf, name), Branch: run.Branch, HeadSHA: run.HeadSHA, Event: "push", Labels: []string{"self-hosted"},
				HTMLURL: fmt.Sprintf("%s/job/%d", run.HTMLURL, jobID), CreatedAt: created, QueuedAt: created, SlotAt: created.Add(10 * time.Second),
				StartedAt: created.Add(20 * time.Second), MachineID: machineID(m), MachineName: fmt.Sprintf("machine-%d", m), RunnerID: fmt.Sprintf("r-%d-%d", m, slot),
				RunnerName: runnerName(m, slot), RunnerKind: jobsdata.Ephemeral, Backend: "container", Isolation: "container", Cache: "warm", Light: k%2 == 0}
			switch {
			case !isOpen:
				j.State, j.Result = jobsdata.Done, results[rng.IntN(len(results))]
				j.CompletedAt = j.StartedAt.Add(time.Duration(30+rng.IntN(600)) * time.Second)
				j.CleanupMS = 800
			case (r-finishedRuns)*p.JobsPerRun+k < p.Running:
				j.State = jobsdata.Running
			default:
				j.State = jobsdata.Queued
				j.SlotAt, j.StartedAt, j.MachineID, j.MachineName, j.RunnerID, j.RunnerName = time.Time{}, time.Time{}, "", "", "", ""
				j.WaitReason, j.WaitText = "no_slot", "Waiting for a free slot"
			}
			allJobs = append(allJobs, j)
			if !isOpen && rng.IntN(10) == 0 {
				steps := []jobsdata.Step{{JobID: jobID, Number: 1, Name: "Set up job", State: "done", Result: "success", StartedAt: j.StartedAt, CompletedAt: j.StartedAt.Add(5 * time.Second)},
					{JobID: jobID, Number: 2, Name: "Run " + name, State: "done", Result: string(j.Result), StartedAt: j.StartedAt.Add(5 * time.Second), CompletedAt: j.CompletedAt}}
				allSteps = append(allSteps, steps)
			}
		}
	}
	// Written straight to the rows, a thousand to a transaction: the seed is a test fixture, so it skips the upsert's
	// state rules and follow-up links, which a month of finished jobs does not need.
	const batch = 1000
	write := func(n int, one func(ctx context.Context, q *sqlcgen.Queries, i int) error) error {
		for from := 0; from < n; from += batch {
			err := s.inTx(ctx, func(ctx context.Context, _ *sql.Tx, q *sqlcgen.Queries) error {
				for i := from; i < min(from+batch, n); i++ {
					if err := one(ctx, q, i); err != nil {
						return err
					}
				}
				return nil
			})
			if err != nil {
				return err
			}
		}
		return nil
	}
	if err := write(len(allRuns), func(ctx context.Context, q *sqlcgen.Queries, i int) error {
		return q.UpsertRunsRow(ctx, sqlcgen.UpsertRunsRowParams(runToRow(allRuns[i], p.Now)))
	}); err != nil {
		return err
	}
	if err := write(len(allJobs), func(ctx context.Context, q *sqlcgen.Queries, i int) error {
		return q.UpsertJobsRow(ctx, sqlcgen.UpsertJobsRowParams(jobToRow(allJobs[i], p.Now)))
	}); err != nil {
		return err
	}
	for _, steps := range allSteps {
		if err := s.Jobs().ReplaceSteps(ctx, steps[0].JobID, steps); err != nil {
			return err
		}
	}
	return nil
}

// seedHistory adds what a month of use leaves besides jobs: the audit trail, notices, slot events,
// resource summaries, test results, findings and Doctor runs. The pages that list them read them at this size.
func (s *Store) seedHistory(ctx context.Context, p ScaleSeed, rng *rand.Rand) error {
	span := time.Duration(p.Days) * 24 * time.Hour
	at := func(i, n int) string {
		return fmtTime(p.Now.Add(-span + time.Duration(float64(span)*float64(i)/float64(n))))
	}
	for i := 0; i < 4000; i += 200 {
		err := s.WithTx(ctx, func(tx *Tx) error {
			for k := i; k < i+200; k++ {
				if _, err := tx.InsertAudit(AuditEntry{Actor: "owner", Action: []string{"machine.update", "pool.on", "setting.change", "runner.add"}[k%4],
					TargetType: "machine", TargetID: machineID(k%p.Machines + 1)}); err != nil {
					return err
				}
			}
			return nil
		})
		if err != nil {
			return err
		}
	}
	if err := s.WithTx(ctx, func(tx *Tx) error {
		for k := 0; k < 150; k++ {
			state := "resolved"
			if k%10 == 0 {
				state = "firing"
			}
			if err := tx.InsertNotice(Notice{ID: fmt.Sprintf("n%04d", k), EventKey: fmt.Sprintf("disk:%d", k), Type: "disk_low", SubjectKind: "machine", SubjectID: machineID(k%p.Machines + 1),
				SubjectName: fmt.Sprintf("machine-%d", k%p.Machines+1), State: state, Tone: "warn", Summary: "Disk space is low", CreatedAt: at(k, 150)}); err != nil {
				return err
			}
		}
		return nil
	}); err != nil {
		return err
	}
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer func() { _ = tx.Rollback() }()
	exec := func(q string, args ...any) error { _, e := tx.ExecContext(ctx, q, args...); return e }
	if err := exec(`INSERT INTO job_resource_summary (job_id, job_ident, machine_id, samples, cpu_p50_millis, cpu_p95_millis, cpu_peak_millis, mem_p50_bytes, mem_p95_bytes, mem_peak_bytes, completed_at)
		SELECT id, job_ident, machine_id, 20, 1500, 3000, 4000, 1<<30, 2<<30, 3<<30, completed_at FROM jobs WHERE state = 'done'`); err != nil {
		return err
	}
	for k := 0; k < 3000; k++ {
		if err := exec(`INSERT INTO slot_log (machine_id, at, event, repository, run_id, run_attempt, job, runner_name, queued_at, slot_at, released_at)
			VALUES (?, ?, 'freed', ?, ?, 1, 'build', ?, ?, ?, ?)`, machineID(k%p.Machines+1), at(k, 3000), repoName(k%p.Repositories+1), 900000+k, runnerName(k%p.Machines+1, 1), at(k, 3000), at(k, 3000), at(k, 3000)); err != nil {
			return err
		}
	}
	for k := 0; k < 5000; k++ {
		res := "passed"
		if k%37 == 0 {
			res = "failed"
		}
		if err := exec(`INSERT INTO test_results (repository_id, run_id, run_attempt, job_id, job_ident, format, test_id, suite, name, kind, result, duration_ms, finished_at)
			VALUES (?, ?, 1, ?, ?, 'junit', ?, 'suite', ?, 'unit', ?, ?, ?)`, k%p.Repositories+1, 900001+k/10, 100001+k/10, repoName(k%p.Repositories+1)+" / ci / test",
			fmt.Sprintf("junit:suite:test%d", k%800), fmt.Sprintf("test%d", k%800), res, 20+rng.IntN(900), at(k, 5000)); err != nil {
			return err
		}
	}
	for k := 0; k < 40; k++ {
		if err := exec(`INSERT INTO insight_findings (kind, scope, repository_id, repository, subject, area, title, fix, evidence, minutes_saved_week, first_seen, last_seen)
			VALUES ('wait.hold', 'repo', ?, ?, ?, 'waits', 'Jobs wait for a slot', 'Add a slot', '{}', ?, ?, ?)`, k%p.Repositories+1, repoName(k%p.Repositories+1), fmt.Sprintf("s%d", k), 5+k, at(k, 40), at(k, 40)); err != nil {
			return err
		}
	}
	for k := 0; k < 30; k++ {
		id := fmt.Sprintf("d%03d", k)
		if err := exec(`INSERT INTO doctor_runs (id, trigger, state, started_at, finished_at, worst, counts) VALUES (?, 'schedule', 'done', ?, ?, 'warn', '{}')`, id, at(k, 30), at(k, 30)); err != nil {
			return err
		}
		for c := 0; c < 40; c++ {
			if err := exec(`INSERT INTO doctor_findings (run_id, check_id, subject_kind, subject_id, subject_name, severity, title, checked_at) VALUES (?, ?, 'machine', ?, ?, ?, 'Check', ?)`,
				id, fmt.Sprintf("check.%d", c), machineID(c%p.Machines+1), fmt.Sprintf("machine-%d", c%p.Machines+1), []string{"ok", "ok", "warn"}[c%3], at(k, 30)); err != nil {
				return err
			}
		}
	}
	return tx.Commit()
}
