// What a repository needs (CRSP498, github-integration R5.131): the pool's scan of the workflow files, the status
// words of Pool setup and the needs of a repository (drawn by the shared Needs part in check.tsx; Done of the
// repository wizard says the result in one sentence, CRSP514). The page passes data; the shared parts draw (UX-4,
// UX-6, UX-13, UX-30, UX-38, CORE-1 to CORE-7). The words are in content.md, "Repository needs words".
import { type StatusKind } from '@snap/ui';
import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { type Schemas } from '../../api/api';

export type NeedsStatus = Schemas['RepositoryNeedsStatus'];
export type RepositoryNeeds = Schemas['RepositoryNeeds'];
export type RepositoryNeed = Schemas['RepositoryNeed'];

const WORDS: Record<NeedsStatus, { kind: StatusKind; word: string }> = {
  ready: { kind: 'ok', word: 'ready' },
  needs_runner: { kind: 'failed', word: 'needs a runner' },
  needs_fix: { kind: 'failed', word: 'needs a fix' },
  getting_ready: { kind: 'running', word: 'getting ready' },
  not_served: { kind: 'info', word: 'runs on GitHub only' },
  not_scanned: { kind: 'off', word: 'not scanned' },
};

/** The status of one repository's needs; a server that sends none has not scanned it. */
export function needsWord(status: NeedsStatus | undefined): {
  kind: StatusKind;
  word: string;
} {
  return WORDS[status ?? 'not_scanned'];
}

/** Whether a need is not met: the status then links straight to the needs pane of the repository (LOOK113). */
export const needNotMet = (r: { needs_status?: NeedsStatus | undefined }): boolean =>
  r.needs_status === 'needs_fix' || r.needs_status === 'needs_runner';

/** Whether the repository's jobs can really run in the pool. */
export const canRunJobs = (r: { needs_status?: NeedsStatus | undefined }): boolean =>
  r.needs_status === 'ready';

const SYSTEMS = { linux: 'Linux', windows: 'Windows', macos: 'macOS' } as const;

/** What one need asks for, as one line: system, architecture, size, container backend and labels. */
export function needText(n: RepositoryNeed): string {
  if (n.layer) return `${n.layer.title} layer`;
  if (n.unresolved) return `Could not tell: ${n.unresolved}`;
  const parts = [
    n.os ? SYSTEMS[n.os] : undefined,
    n.arch,
    n.size,
    n.container ? 'container backend' : undefined,
    n.labels.length > 0 ? `labels ${n.labels.join(', ')}` : undefined,
  ].filter((x): x is string => Boolean(x));
  const text = parts.length > 0 ? parts.join(', ') : 'any runner';
  return n.hosted ? `GitHub-hosted runner: ${text}` : text;
}

export type NeedsWhy = Schemas['RepositoryNeedsWhy'];

/** The words of the link of each next step in a Pool setup row; those of check.tsx NEXT_STEP, one for every action. */
const WHY_STEP: Record<NeedsWhy['action'], string> = {
  none: 'Open what this repository needs',
  add_runner: 'Open the machine runners',
  add_machine: 'Add a machine',
  fix_variables: 'Fix the labels and variables',
  fix_runner: 'Open Runners',
  change_workflow: 'Open Switch to crsp runners',
  hosted_fallback: 'Open Where jobs run',
  set_variable: 'Open what this repository needs',
  add_layer: 'Open what this repository needs',
  rebuild_for_layer: 'Open what this repository needs',
};

/**
 * Why a repository that uses the pool is not ready, as one sentence and the console page whose button fixes it
 * (OPS99). Undefined when the server names no reason (the repository is ready, runs on GitHub only or is not scanned).
 */
export function needsWhyLine(r: {
  id: number;
  full_name: string;
  needs_status?: NeedsStatus | undefined;
  needs_why?: NeedsWhy | undefined;
}): { text: string; label: string; to: string } | undefined {
  if (r.needs_status !== 'needs_fix' && r.needs_status !== 'needs_runner')
    return undefined;
  const w = r.needs_why;
  const more = w?.more
    ? ` ${w.more} more ${w.more === 1 ? 'need waits' : 'needs wait'} too.`
    : '';
  const text = `${r.full_name}: ${w?.problem ?? 'Its jobs cannot start in the pool yet.'}${more}`;
  switch (w?.action) {
    case 'fix_variables':
      return {
        text,
        label: WHY_STEP.fix_variables,
        to: repairPath(r.id, r.full_name, '/pool/repositories'),
      };
    case 'fix_runner':
      return { text, label: WHY_STEP.fix_runner, to: '/pool/runners' };
    default:
      return { text, label: WHY_STEP[w?.action ?? 'none'], to: needsPath(r.full_name) };
  }
}

/** The address of a repository's page. */
export const repoPath = (fullName: string) => `/pool/repositories/${fullName}`;

/** The address of a repository's page, at its needs pane. */
export const needsPath = (fullName: string) => `/pool/repositories/${fullName}#needs`;

/**
 * LOOK393 (owner D715): the address a missing-runner link opens. Runners are made on a machine's Runners tab, so a need that names
 * the machine the controller picked opens that tab with the Add form open and filled (count, size, labels from the link). A need
 * with no machine opens the old address, which finds a machine of that system, or offers Add a machine for it.
 */
export function addRunnerPath(a: NonNullable<RepositoryNeed['add_runner']>): string {
  const q = new URLSearchParams();
  const size = (a as { size?: string }).size;
  if (a.machine_id) {
    q.set('tab', 'runners');
    q.set('add', '1');
  } else q.set('os', a.os);
  q.set('count', String(Math.max(1, a.count)));
  if (size) q.set('size', size);
  if (a.labels.length > 0) q.set('labels', a.labels.join(','));
  return a.machine_id
    ? `/pool/machines/${encodeURIComponent(a.machine_id)}?${q.toString()}`
    : `/pool/runners/add?${q.toString()}`;
}

/** The repair wizard for one repository, coming back to its needs pane. */
export const repairPath = (repositoryId: number, fullName: string, back?: string) =>
  `/pool/repositories/change?to=repair&repo=${repositoryId}&return=${encodeURIComponent(back ?? needsPath(fullName))}`;

/** Scroll to the pane the address ends in, once the page has drawn it (the doctor links to `#needs`). */
export function useHashScroll(ready: boolean) {
  const { hash } = useLocation();
  useEffect(() => {
    if (!ready || hash.length < 2) return;
    document.getElementById(hash.slice(1))?.scrollIntoView?.({ block: 'start' });
  }, [ready, hash]);
}
