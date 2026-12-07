// CRSP724 WP0 (prototype LOOK212 `links.tsx`): the ONE way to link a thing of the pool, and the one path builder each.
// Every run, job, repository, runner and machine link of the CRSP, Pool and Setup pages is one of these parts (on the
// shared TextLink); the GitHub pages (PR, branch, commit) open in a new tab with the external marker. A repository links
// to Runs filtered to it. A job that ran on GitHub-hosted has no machine or runner page: its where is text. No other file
// of these pages writes a `/runs`, `/jobs` or `/pool` path: it imports the constant from here. The old addresses
// (under Pool Now, History and the old Setup) are gone and answer Not found (no redirects, owner decision).
import { TextLink } from '@crsp/ui';
import type { ReactNode } from 'react';
import { repoShort, runnerShort } from './format';
import { GITHUB_HOSTED } from './model/types';
import { jobPath, machinePath, repoRunsPath, runPath, runnerPath } from './paths';

export * from './paths';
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

export function MachineLink({
  id,
  name,
  children,
}: {
  id: string;
  name?: string | undefined;
  children?: ReactNode;
}) {
  const label = children ?? name ?? id;
  if (id === GITHUB_HOSTED) return <>{children ?? name ?? 'GitHub-hosted'}</>;
  return <TextLink to={machinePath(id)}>{label}</TextLink>;
}

/** A runner by its id and name; text when no runner took the job or it ran on GitHub-hosted. */
export function RunnerLink({
  machine,
  machineName,
  runnerId,
  runner,
}: {
  machine: string;
  machineName?: string | undefined;
  runnerId: string;
  runner: string;
}) {
  if (!runner) return <>no runner</>;
  const short = machine === GITHUB_HOSTED ? runner : runnerShort(runner, machineName);
  if (machine === GITHUB_HOSTED || !runnerId) return <>{short}</>;
  return <TextLink to={runnerPath(runnerId)}>{short}</TextLink>;
}

/** "pool-2 on GameRoomPC": the runner on its machine, each a link. */
export function RanOn({
  machine,
  machineName,
  runnerId,
  runner,
}: {
  machine: string;
  machineName?: string | undefined;
  runnerId: string;
  runner: string;
}) {
  if (machine === GITHUB_HOSTED) return <>{runner || 'ubuntu-latest'} on GitHub-hosted</>;
  return (
    <>
      <RunnerLink
        machine={machine}
        machineName={machineName}
        runnerId={runnerId}
        runner={runner}
      />{' '}
      on <MachineLink id={machine} name={machineName} />
    </>
  );
}

/** A page on GitHub, in a new tab, marked as such. */
export function GitHubLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <TextLink to={href} external>
      {children}
    </TextLink>
  );
}

const gh = (repo: string) => `https://github.com/${repo}`;
export const githubRunHref = (repo: string, runId: number): string =>
  `${gh(repo)}/actions/runs/${runId}`;
export const githubJobHref = (repo: string, runId: number, jobId: number): string =>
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
