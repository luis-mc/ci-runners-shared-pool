// CRSP724 WP0: the trails of the run and job pages, handed to the frame's one breadcrumb (CRSP715) with `usePageCrumbs`.
// A run is "#2731 Fix cache key" under Runs; a job is its name under its run. A page calls these and passes the result.
import { Link } from 'react-router-dom';
import { usePageCrumbs, type Crumb } from '../../../shell/pageCrumbs';
import { jobPath, runPath, JOBS_LIVE, REPOSITORIES_LIVE, RUNS_LIVE } from './paths';
import type { JobView, RunView } from './model/types';

export { usePageCrumbs };
export type { Crumb };

const POOL: Crumb = { label: 'Pool', to: REPOSITORIES_LIVE };

export function runCrumbs(run: RunView): Crumb[] {
  return [
    POOL,
    { label: 'Runs', to: RUNS_LIVE },
    { label: `#${run.def.number} ${run.def.title}` },
  ];
}

export function jobCrumbs(job: JobView, run: RunView): Crumb[] {
  return [
    POOL,
    { label: 'Runs', to: RUNS_LIVE },
    { label: `#${run.def.number} ${run.def.title}`, to: runPath(run.def.id) },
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

/** The run's own line under the title: where it ran, linked once ("RunLead"). */
export function RunLead({ run }: { run: RunView }) {
  return (
    <span>
      <Link to={runPath(run.def.id)}>{run.def.workflow}</Link> · {run.def.repo}
    </span>
  );
}
