// LOOK212 (WP-B): the ONE way to link a thing of the pool, and the one path builder each. Every run, job, repository,
// runner and machine link of the run/job path is one of these parts (on the shared TextLink); the GitHub pages (PR,
// branch, commit) open in a new tab with the external marker. A repository links to Runs filtered to it (owner, 07
// Dec). A job that ran on GitHub-hosted has no machine or runner page: its where is text. No other file of the run/job
// path writes a `/runs`, `/jobs` or `/pool` path.
import type { ReactNode } from 'react';
import { TextLink } from '@crsp/ui';
import { GITHUB_HOSTED, machineLabel, repoShort, runnerShort } from './data';
import { REPOSITORIES_PATH } from './places';

// ------------------------------------------------------------------------------------------ paths

export const RUNS_LIVE = '/runs';
export const RUNS_HISTORY = '/runs/history';
export const JOBS_LIVE = '/jobs';
export const JOBS_HISTORY = '/jobs/history';
export const REPOSITORIES_LIVE = '/repositories';
export const REPOSITORIES_HISTORY = '/repositories/history';
export const MACHINES_PATH = '/pool/machines';
export const RUNNERS_PATH = '/pool/runners';
/** LOOK219 (4b): Setup > Runners > Add runners (the shared AddRunners part, machine picker first). */
export const RUNNERS_ADD_PATH = `${RUNNERS_PATH}/add`;
/** LOOK216 (owner, 07 Dec): Machines, Runners and Jobs have tabs; each tab has its own address so a link opens it. */
export const MACHINES_DEFAULTS_PATH = `${MACHINES_PATH}/defaults`;
export const MACHINES_ISSUES_PATH = `${MACHINES_PATH}/issues`;
export const RUNNERS_ISSUES_PATH = `${RUNNERS_PATH}/issues`;
export const JOBS_ISSUES = '/jobs/issues';
/** Settings > Updates: the app version in the frame's top right opens it. */
export const UPDATES_PATH = '/settings/updates';
/** LOOK213: Setup's fifth tab, after Runners. */
export const SHARED_SERVICES_PATH = '/pool/shared';
/** LOOK213: the setup wizards. `phase` opens a wizard in one of its states (the Examples page). */
export const repoAddPath = (phase?: string, repo?: string) =>
  withQuery(`${REPOSITORIES_PATH}/add`, { wizard: phase, repo });
export const repoRemovePath = (repo: string, phase?: string) =>
  withQuery(`${REPOSITORIES_PATH}/${repo}/remove`, { wizard: phase });

/** Adds `?name=value` pairs (empty values left out) to a path. */
export function withQuery(
  path: string,
  q: Record<string, string | number | undefined>,
): string {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(q))
    if (v !== undefined && v !== '') p.set(k, String(v));
  const s = p.toString();
  return s ? `${path}${path.includes('?') ? '&' : '?'}${s}` : path;
}

/** The run page; `job` picks that job's log on it. */
export const runPath = (id: number, job?: number) =>
  withQuery(`${RUNS_LIVE}/${id}`, { job });
export const jobPath = (id: number) => `${JOBS_LIVE}/${id}`;
export const machinePath = (id: string) => `${MACHINES_PATH}/${id}`;
/** The runner page by the runner's short name (`pool-2`) or its full name. */
export const runnerPath = (machine: string, runner: string) =>
  `${RUNNERS_PATH}/${machine}/${runnerShort(runner, machine)}`;
/** Runs (live, or the finished ones) filtered to one repository. */
export const repoRunsPath = (repo: string, history = false) =>
  withQuery(history ? RUNS_HISTORY : RUNS_LIVE, { repo });
/** A list filtered by one value: `/jobs?state=waiting`. */
export const listPath = (list: string, q: Record<string, string | undefined>) =>
  withQuery(list, q);

// ------------------------------------------------------------------------------------------ links

export function RunLink({
  run,
  job,
  children,
}: {
  run: { id: number; number: number; title: string };
  /** Pick this job's log on the run page. */
  job?: number | undefined;
  children?: ReactNode;
}) {
  return (
    <TextLink to={runPath(run.id, job)}>
      {children ?? `#${run.number} ${run.title}`}
    </TextLink>
  );
}

export function JobLink({
  job,
  children,
}: {
  job: { id: number; name: string };
  children?: ReactNode;
}) {
  return <TextLink to={jobPath(job.id)}>{children ?? job.name}</TextLink>;
}

export function RepoLink({ repo, history = false }: { repo: string; history?: boolean }) {
  return <TextLink to={repoRunsPath(repo, history)}>{repoShort(repo)}</TextLink>;
}

export function MachineLink({ id, children }: { id: string; children?: ReactNode }) {
  if (id === GITHUB_HOSTED) return <>{children ?? machineLabel(id)}</>;
  return <TextLink to={machinePath(id)}>{children ?? machineLabel(id)}</TextLink>;
}

/** A runner by its machine and its name (short or full); empty when no runner took the job. */
export function RunnerLink({ machine, runner }: { machine: string; runner: string }) {
  if (!runner) return <>no runner</>;
  if (machine === GITHUB_HOSTED) return <>{runner}</>;
  const short = runnerShort(runner, machine);
  return <TextLink to={runnerPath(machine, short)}>{short}</TextLink>;
}

/** "pool-2 on GameRoomPC": the runner on its machine, each a link. */
export function RanOn({ machine, runner }: { machine: string; runner: string }) {
  if (machine === GITHUB_HOSTED) return <>{runner || 'ubuntu-latest'} on GitHub-hosted</>;
  return (
    <>
      <RunnerLink machine={machine} runner={runner} /> on <MachineLink id={machine} />
    </>
  );
}

/** A page on GitHub, in a new tab, marked as such. */
export function GitHubLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a className="ds-link" href={href} target="_blank" rel="noreferrer">
      {children}
      <span aria-label=" (opens GitHub)"> ↗</span>
    </a>
  );
}

const gh = (repo: string) => `https://github.com/${repo}`;
export const githubRunHref = (repo: string, runId: number) =>
  `${gh(repo)}/actions/runs/${runId}`;
export const githubJobHref = (repo: string, runId: number, jobId: number) =>
  `${gh(repo)}/actions/runs/${runId}/job/${jobId}`;

export const PrLink = ({ repo, n }: { repo: string; n: number }) => (
  <GitHubLink href={`${gh(repo)}/pull/${n}`}>PR #{n}</GitHubLink>
);
export const BranchLink = ({ repo, branch }: { repo: string; branch: string }) => (
  <GitHubLink href={`${gh(repo)}/tree/${branch}`}>{branch}</GitHubLink>
);
export const CommitLink = ({ repo, sha }: { repo: string; sha: string }) => (
  <GitHubLink href={`${gh(repo)}/commit/${sha}`}>{sha}</GitHubLink>
);
