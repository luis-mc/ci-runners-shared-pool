// LOOK207 / LOOK212: the frame's one breadcrumb (CRSP715) and the line under a run's or a job's title. `runCrumbs` /
// `jobCrumbs` build the trail job -> run -> repository from the one model; a page hands it to the frame with
// `usePageCrumbs` and the frame (main.tsx `Shell`) draws it once with the shared `Breadcrumbs`. Every link is a
// links.tsx part (the repository opens Runs filtered to it).
import { createContext, useContext, useEffect } from 'react';
import { repoShort } from './data';
import type { JobView, RunDef } from './model';
import {
  BranchLink,
  CommitLink,
  JobLink,
  PrLink,
  RUNS_LIVE,
  RepoLink,
  RunLink,
  repoRunsPath,
  runPath,
} from './links';
import { runWord } from './words';

export interface Crumb {
  label: string;
  to?: string;
}

type SetCrumbs = (trail: readonly Crumb[] | null) => void;
export const CrumbContext = createContext<SetCrumbs>(() => undefined);

/** The page's trail for the frame's breadcrumb; cleared when the page goes. */
export function usePageCrumbs(trail: readonly Crumb[] | null): void {
  const set = useContext(CrumbContext);
  const key = JSON.stringify(trail);
  useEffect(() => {
    set(JSON.parse(key) as Crumb[] | null);
    return () => set(null);
  }, [key, set]);
}

/** LOOK222 (D363): a Setup element page's trail (Setup > Machines > <machine>): the section tabs do not name the
 * element, so its page keeps the breadcrumb. */
export function setupCrumbs(section: string, to: string, name: string): Crumb[] {
  return [{ label: 'Setup', to: '/pool' }, { label: section, to }, { label: name }];
}

export function runCrumbs(run: RunDef): Crumb[] {
  return [
    { label: 'Pool' },
    { label: 'Runs', to: RUNS_LIVE },
    { label: repoShort(run.repo), to: repoRunsPath(run.repo) },
    { label: runWord(run) },
  ];
}

export function jobCrumbs(job: JobView): Crumb[] {
  const trail = runCrumbs(job.run);
  return [
    ...trail.slice(0, -1),
    { label: runWord(job.run), to: runPath(job.run.id, job.def.id) },
    { label: job.def.name },
  ];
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
  return (
    <p className="p-lead207">
      {job ? 'Job in ' : 'Run of '}
      <RepoLink repo={run.repo} /> {job ? <RunLink run={run} job={job.def.id} /> : null}
      {run.pr ? (
        <>
          {job ? ', ' : ''}
          <PrLink repo={run.repo} n={run.pr.number} />
        </>
      ) : null}
      {' · '}
      <BranchLink repo={run.repo} branch={run.branch} />
      {' · commit '}
      <CommitLink repo={run.repo} sha={run.sha} />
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
        <JobLink job={{ id: prev, name: '‹ Prev job' }} />
      )}
      <span aria-hidden="true"> · </span>
      {next === undefined ? (
        <span aria-disabled="true">Next job ›</span>
      ) : (
        <JobLink job={{ id: next, name: 'Next job ›' }} />
      )}
      <span className="p-step207__where">
        {' '}
        ({at + 1} of {ids.length})
      </span>
    </nav>
  );
}
