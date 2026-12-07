// LOOK207: one way to name and link the things of a run. `EntityLink` is the one link part for a repository, a run,
// a job, a runner, a machine and the GitHub pages (PR, branch, commit, with the external marker); the job page, the
// run page and the Jobs list use it. `runCrumbs` / `jobCrumbs` build the frame's one breadcrumb (CRSP715) from the
// same data, job -> run -> repository; a page hands its trail to the frame with `usePageCrumbs` and the frame (main.tsx
// `Shell`) draws it once with the shared `Breadcrumbs`.
import { createContext, useContext, useEffect, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { repoShort, type JobView, type RunDef } from './data';
import { machinePath, runPath, jobPath } from './pool';
import { runnerPath } from './places';

export interface Crumb {
  label: string;
  to?: string;
}

type SetCrumbs = (trail: readonly Crumb[] | null) => void;
export const CrumbContext = createContext<SetCrumbs>(() => undefined);

/** The page's trail for the frame's breadcrumb; cleared when the page goes. */
export function usePageCrumbs(trail: readonly Crumb[]): void {
  const set = useContext(CrumbContext);
  const key = JSON.stringify(trail);
  useEffect(() => {
    set(JSON.parse(key) as Crumb[]);
    return () => set(null);
  }, [key, set]);
}

/** Runs filtered to one repository: the repository's place among the runs. */
export const repoRunsPath = (repo: string) => `/runs?repo=${encodeURIComponent(repo)}`;
/** The run page with one of its jobs picked (its log open). */
export const runJobPath = (runId: number, jobId?: number) =>
  `${runPath(runId)}${jobId === undefined ? '' : `?job=${jobId}`}`;

export const runWord = (run: Pick<RunDef, 'number' | 'title'>) => `#${run.number} ${run.title}`;

export function runCrumbs(run: RunDef): Crumb[] {
  return [
    { label: 'Pool' },
    { label: 'Runs', to: '/runs' },
    { label: repoShort(run.repo), to: repoRunsPath(run.repo) },
    { label: runWord(run) },
  ];
}

export function jobCrumbs(job: JobView): Crumb[] {
  const trail = runCrumbs(job.run);
  return [
    ...trail.slice(0, -1),
    { label: runWord(job.run), to: runJobPath(job.run.id, job.def.id) },
    { label: job.def.name },
  ];
}

type Entity =
  | { kind: 'repo'; repo: string }
  | { kind: 'run'; run: RunDef; job?: number | undefined }
  | { kind: 'job'; id: number; name: string }
  | { kind: 'runner'; machine: string; runner: string; label: string }
  | { kind: 'machine'; id: string; name: string }
  | { kind: 'github'; href: string; label: string };

/** The one link to a thing of the pool, worded the same everywhere. */
export function EntityLink({ e }: { e: Entity }): ReactNode {
  switch (e.kind) {
    case 'repo':
      return (
        <Link className="ds-link" to={repoRunsPath(e.repo)} title={`Runs of ${e.repo}`}>
          {repoShort(e.repo)}
        </Link>
      );
    case 'run':
      return (
        <Link className="ds-link" to={runJobPath(e.run.id, e.job)}>
          {runWord(e.run)}
        </Link>
      );
    case 'job':
      return (
        <Link className="ds-link" to={jobPath(e.id)}>
          {e.name}
        </Link>
      );
    case 'runner':
      return (
        <Link className="ds-link" to={runnerPath(e.machine, e.runner)}>
          {e.label}
        </Link>
      );
    case 'machine':
      return (
        <Link className="ds-link" to={machinePath(e.id)}>
          {e.name}
        </Link>
      );
    case 'github':
      return (
        <a className="ds-link" href={e.href} target="_blank" rel="noreferrer">
          {e.label}
          <span aria-label=" (opens GitHub)"> ↗</span>
        </a>
      );
  }
}

/** The line under a run's or a job's title: repository, run, PR, branch, commit and author, each a link. */
export function RunLead({
  run,
  job,
  extra,
}: {
  run: RunDef;
  job?: JobView | undefined;
  /** More words at the end (the attempt of a re-run). */
  extra?: string | undefined;
}) {
  const gh = `https://github.com/${run.repo}`;
  return (
    <p className="p-lead207">
      {job ? 'Job in ' : 'Run of '}
      <EntityLink e={{ kind: 'repo', repo: run.repo }} />{' '}
      {job ? <EntityLink e={{ kind: 'run', run, job: job.def.id }} /> : null}
      {run.pr ? (
        <>
          {job ? ', ' : ''}
          <EntityLink e={{ kind: 'github', href: `${gh}/pull/${run.pr.number}`, label: `PR #${run.pr.number}` }} />
        </>
      ) : null}
      {' · '}
      <EntityLink e={{ kind: 'github', href: `${gh}/tree/${run.branch}`, label: run.branch }} />
      {' · commit '}
      <EntityLink e={{ kind: 'github', href: `${gh}/commit/${run.sha}`, label: run.sha }} />
      {` · by ${run.actor}`}
      {job?.def.matrix ? ` · matrix ${job.def.matrix}` : ''}
      {extra ? ` · ${extra}` : ''}
    </p>
  );
}

/** "‹ Prev job · Next job ›" inside the job's run, in the order of the run's timeline. */
export function JobStepper({ job }: { job: JobView }) {
  const ids = job.run.jobs;
  const at = ids.indexOf(job.def.id);
  const prev = at > 0 ? ids[at - 1] : undefined;
  const next = at >= 0 && at < ids.length - 1 ? ids[at + 1] : undefined;
  return (
    <nav className="p-step207" aria-label="Other jobs of this run">
      {prev === undefined ? (
        <span aria-disabled="true">‹ Prev job</span>
      ) : (
        <Link className="ds-link" to={jobPath(prev)}>
          ‹ Prev job
        </Link>
      )}
      <span aria-hidden="true"> · </span>
      {next === undefined ? (
        <span aria-disabled="true">Next job ›</span>
      ) : (
        <Link className="ds-link" to={jobPath(next)}>
          Next job ›
        </Link>
      )}
      <span className="p-step207__where">
        {' '}
        ({at + 1} of {ids.length})
      </span>
    </nav>
  );
}
