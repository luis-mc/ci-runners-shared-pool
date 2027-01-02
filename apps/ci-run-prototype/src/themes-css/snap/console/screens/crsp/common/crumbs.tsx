// The line under a run's or a job's title (CRSP724 WP0). LOOK350 (D544, LOOK310): no page draws a breadcrumb, so the
// trails of the run and job pages are gone; the line below holds the links.
import { Text, TextLink } from '@snap/ui';
import { BranchLink, CommitLink, PrLink, RepoLink, RunLink } from './links';
import type { JobView, RunDef } from './model/types';
import { RUN_WORDS as WORDS } from './runPageWords';
import { RunsOnChips } from './runsOn';
import { RUNS_ON_WORDS } from './words';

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
      {run.actor ? ` · ${WORDS.by(run.actor)}` : ''}
      {' · '}
      {RUNS_ON_WORDS.runsOn} <RunsOnChips on={job ? job.def.runsOn : run.runsOn} />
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
