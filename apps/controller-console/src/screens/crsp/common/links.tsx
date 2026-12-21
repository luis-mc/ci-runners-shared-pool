// CRSP724 WP0 (prototype LOOK212 `links.tsx`): the ONE way to link a thing of the pool, and the one path builder each.
// Every run, job, repository, runner and machine link of the CRSP, Pool and Setup pages is one of these parts (on the
// shared TextLink); the GitHub pages (PR, branch, commit) open in a new tab with the external marker. A repository links
// to Runs filtered to it. A job that ran on GitHub-hosted has no machine or runner page: its where is text. No other file
// of these pages writes a run, job or pool path: it imports the constant from here. The old addresses
// (under Pool Now, History and the old Setup) are gone and answer Not found (no redirects, owner decision).
import { TextLink } from '@crsp/ui';
import type { ReactNode } from 'react';
import { repoShort, runnerShort } from './format';
import { GITHUB_HOSTED } from './model/types';
import { runWord } from './words';
import {
  machinePath,
  machineTabPath,
  repoRunsPath,
  runPath,
  runnerPath,
  type MachineTab,
} from './paths';

export * from './paths';
// ------------------------------------------------------------------------------------------ links

export function RunLink({
  run,
  job,
  children,
}: {
  run: { id: number; number?: number | undefined; title: string };
  /** Pick this job's log on the run page. */
  job?: number | undefined;
  children?: ReactNode;
}) {
  return <TextLink to={runPath(run.id, job)}>{children ?? runWord(run)}</TextLink>;
}

export function JobLink({
  job,
  children,
}: {
  job: { id: number; runId: number; name: string };
  children?: ReactNode;
}) {
  return <TextLink to={runPath(job.runId, job.id)}>{children ?? job.name}</TextLink>;
}

export function RepoLink({ repo, history = false }: { repo: string; history?: boolean }) {
  return <TextLink to={repoRunsPath(repo, history)}>{repoShort(repo)}</TextLink>;
}

export function MachineLink({
  id,
  name,
  children,
  tab,
}: {
  id: string;
  name?: string | undefined;
  children?: ReactNode;
  /** LOOK393 (D713): the tab of the machine page the link opens (the fleet list opens the Runners tab). */
  tab?: MachineTab | undefined;
}) {
  const label = children ?? name ?? id;
  if (id === GITHUB_HOSTED) return <>{children ?? name ?? 'GitHub-hosted'}</>;
  return (
    <TextLink to={tab ? machineTabPath(id, tab) : machinePath(id)}>{label}</TextLink>
  );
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

/**
 * The GitHub web address of a repository, read from the run's own `html_url` that the controller built from its GitHub
 * address (CRSP_GITHUB_URL). The console writes no host. Undefined when the run carries no address.
 */
export const githubRepoBase = (runUrl: string | undefined): string | undefined => {
  const m = runUrl ? /^(.*?)\/actions\/runs\/\d+/.exec(runUrl) : null;
  return m?.[1];
};

/** A GitHub page of the run's repository; plain text when the controller gave no address. */
function RepoPage({
  runUrl,
  path,
  children,
}: {
  runUrl: string | undefined;
  path: string;
  children: ReactNode;
}) {
  const base = githubRepoBase(runUrl);
  return base ? (
    <GitHubLink href={`${base}/${path}`}>{children}</GitHubLink>
  ) : (
    <>{children}</>
  );
}

export const PrLink = ({ runUrl, n }: { runUrl: string | undefined; n: number }) => (
  <RepoPage runUrl={runUrl} path={`pull/${n}`}>
    PR #{n}
  </RepoPage>
);
export const BranchLink = ({
  runUrl,
  branch,
}: {
  runUrl: string | undefined;
  branch: string;
}) => (
  <RepoPage runUrl={runUrl} path={`tree/${branch}`}>
    {branch}
  </RepoPage>
);
export const CommitLink = ({
  runUrl,
  sha,
}: {
  runUrl: string | undefined;
  sha: string;
}) => (
  <RepoPage runUrl={runUrl} path={`commit/${sha}`}>
    {sha}
  </RepoPage>
);
