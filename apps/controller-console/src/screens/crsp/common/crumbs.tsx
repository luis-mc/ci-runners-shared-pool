// CRSP724 WP0: the trails of the run and job pages, handed to the frame's one breadcrumb (CRSP715) with `usePageCrumbs`.
// A run is "#2731 Fix cache key" under Timeline (D532: Pool / Timeline / run); a job is its name under its run. A page calls these and passes the result.
import { Text, TextLink } from '@crsp/ui';
import { usePageCrumbs, type Crumb } from '../../../shell/pageCrumbs';
import { BranchLink, CommitLink, JobLink, PrLink, RepoLink, RunLink } from './links';
import { jobPath, runPath, JOBS_LIVE, POOL_TIMELINE, REPOSITORIES_LIVE } from './paths';
import type { JobView, RunDef, RunView } from './model/types';
import { RUN_WORDS as WORDS } from './runPageWords';
import { runWord } from './words';

export { usePageCrumbs };
export type { Crumb };

const POOL: Crumb = { label: 'Pool', to: REPOSITORIES_LIVE };

export function runCrumbs(run: RunView): Crumb[] {
  return [POOL, { label: 'Timeline', to: POOL_TIMELINE }, { label: runWord(run.def) }];
}

export function jobCrumbs(job: JobView, run: RunView): Crumb[] {
  return [
    POOL,
    { label: 'Timeline', to: POOL_TIMELINE },
    { label: runWord(run.def), to: runPath(run.def.id) },
    { label: job.def.name },
  ];
}

export function jobsCrumbs(job: JobView): Crumb[] {
  return [
    POOL,
    { label: 'Jobs', to: JOBS_LIVE },
    { label: job.def.name, to: jobPath(job.def.id) },
  ];
}

/** The line under a run's or a job's title: repository, run, PR, branch, commit and author, each a link. */
export function RunLead({
  run,
  job,
  extra,
  started,
  checksTo,
}: {
  run: RunDef;
  job?: JobView | undefined;
  /** More words at the end (the attempt of a re-run). */
  extra?: string | undefined;
  /** The run summary only (LOOK306, D535): when it started, and where the checks of its commit are. */
  started?: string | undefined;
  checksTo?: string | undefined;
}) {
  return (
    <Text>
      {job ? 'Job in ' : 'Run of '}
      <RepoLink repo={run.repo} /> {job ? <RunLink run={run} job={job.def.id} /> : null}
      {run.pr ? (
        <>
          {job ? ', ' : ''}
          <PrLink runUrl={run.htmlUrl} n={run.pr.number} />
        </>
      ) : null}
      {' · '}
      <BranchLink runUrl={run.htmlUrl} branch={run.branch} />
      {' · commit '}
      <CommitLink runUrl={run.htmlUrl} sha={run.sha} />
      {` · by ${run.actor}`}
      {job?.def.matrix ? ` · matrix ${job.def.matrix}` : ''}
      {extra ? ` · ${extra}` : ''}
      {started ? ` · ${WORDS.started} ${started}` : ''}
      {checksTo ? (
        <>
          {' · '}
          <TextLink to={checksTo}>{WORDS.allChecksOf(run.sha.slice(0, 7))}</TextLink>
        </>
      ) : null}
    </Text>
  );
}

/** "‹ Prev job · Next job ›" inside the job's run, in the order of the run's timeline. */
export function JobStepper({ job, run }: { job: JobView; run: RunView }) {
  const ids = run.jobs.map((j) => j.def.id);
  const at = ids.indexOf(job.def.id);
  if (at < 0) return null;
  const prev = at > 0 ? ids[at - 1] : undefined;
  const next = at < ids.length - 1 ? ids[at + 1] : undefined;
  return (
    <nav aria-label={WORDS.otherJobs}>
      {prev === undefined ? (
        <span aria-disabled="true">{WORDS.prevJob}</span>
      ) : (
        <JobLink job={{ id: prev, name: WORDS.prevJob }} />
      )}
      <span aria-hidden="true"> · </span>
      {next === undefined ? (
        <span aria-disabled="true">{WORDS.nextJob}</span>
      ) : (
        <JobLink job={{ id: next, name: WORDS.nextJob }} />
      )}{' '}
      <span>
        ({at + 1} of {ids.length})
      </span>
    </nav>
  );
}
