// LOOK418 (F8, F9; owner D779, D800): what Turn on leaves behind in this tab.
//  - The pull request that changes a repository's runs-on lines to crsp's labels is part of Turn on (D779). It opens when the plan
//    ends, stays "open" until the owner merges it on GitHub, and the demo plays the webhook: it reads "merged" a short time later.
//  - "Run a test job now" (D800) starts one small job per repository, which the Done page shows live: queued, running on a
//    machine, passed. The same job is in the Pool > Repositories activity while it runs.

const PRS = 'crsp-proto-switch-prs';
const JOBS = 'crsp-proto-test-jobs';

/** How long a pull request stays open before the demo's webhook reports it merged. */
export const MERGE_AFTER_MS = 45_000;
/** The test job: queued first, then running on a machine, then passed. */
export const QUEUED_MS = 2_500;
export const RUNNING_MS = 9_000;

type Prs = Record<string, { number: number; opened: number; merged?: number; blocked?: boolean }>;
type Jobs = Record<string, { at: number; id: number; machine: string; /** LOOK448: the sim second it started, for the job's own page. */ simT?: number }>;

/** D805: the repositories whose branch protection asks for a review, so crsp cannot merge their pull request: the person does it on GitHub. */
export const NEEDS_REVIEW: readonly string[] = ['luis-mc/build-server'];

const read = <T>(key: string): T => {
  try {
    return JSON.parse(window.sessionStorage.getItem(key) ?? '{}') as T;
  } catch {
    return {} as T;
  }
};
const write = (key: string, v: unknown) => {
  try {
    window.sessionStorage.setItem(key, JSON.stringify(v));
  } catch {
    // A tab without storage keeps nothing; the page reads the sample state.
  }
};

export type SwitchPr =
  | { state: 'none' }
  | { state: 'open' | 'merged'; number: number; url: string; /** D805: crsp tried to merge it and GitHub wants a review first. */ needs_review?: boolean };

export function switchPrOf(repositoryId: number, full: string): SwitchPr {
  const hit = read<Prs>(PRS)[String(repositoryId)];
  if (!hit) return { state: 'none' };
  // The demo plays the webhook: a pull request the person merged on GitHub reads "merged" a while after it opened.
  const merged = hit.merged !== undefined || Date.now() - hit.opened >= MERGE_AFTER_MS;
  return {
    state: merged ? 'merged' : 'open',
    number: hit.number,
    url: `https://github.com/${full}/pull/${hit.number}`,
    ...(!merged && hit.blocked ? { needs_review: true } : {}),
  };
}

/**
 * D805: "Merge them for me". crsp merges each open pull request it opened; one whose repository needs a review stays open and says so
 * (the person opens it on GitHub). Returns the state of each pull request after the press.
 */
export function mergeSwitchPrs(repos: readonly { id: number; full: string }[]): { id: number; state: SwitchPr }[] {
  const all = read<Prs>(PRS);
  for (const r of repos) {
    const hit = all[String(r.id)];
    if (!hit || hit.merged !== undefined) continue;
    if (NEEDS_REVIEW.includes(r.full)) hit.blocked = true;
    else hit.merged = Date.now();
  }
  write(PRS, all);
  return repos.map((r) => ({ id: r.id, state: switchPrOf(r.id, r.full) }));
}

export function openSwitchPr(repositoryId: number): void {
  const all = read<Prs>(PRS);
  if (all[String(repositoryId)]) return;
  const next = 41 + Object.keys(all).length;
  write(PRS, { ...all, [String(repositoryId)]: { number: next, opened: Date.now() } });
}

export type TestJobState = 'queued' | 'running' | 'passed';
export interface TestJob {
  repository_id: number;
  job_id: number;
  name: string;
  state: TestJobState;
  machine: string;
  seconds: number;
}

/** The test job runs on the machine the plan picked for the repository (N3): `machineOf` names it from the pool as it is now. */
export function startTestJobs(ids: readonly number[], machineOf: (id: number) => string, simT?: number): void {
  const all = read<Jobs>(JOBS);
  const now = Date.now();
  let seq = Object.keys(all).length;
  for (const id of ids) {
    seq += 1;
    all[String(id)] = { at: now, id: 90_000 + seq, machine: machineOf(id), ...(simT !== undefined ? { simT } : {}) };
  }
  write(JOBS, all);
}

/** LOOK448: where each test job started on the sim clock, to build its run and job pages (see firstJobRun.ts). */
export const testJobStarts = (): { repositoryId: number; id: number; simT: number }[] =>
  Object.entries(read<Jobs>(JOBS)).flatMap(([id, j]) =>
    j.simT === undefined ? [] : [{ repositoryId: Number(id), id: j.id, simT: j.simT }],
  );

export function testJobsOf(ids?: readonly number[]): TestJob[] {
  const all = read<Jobs>(JOBS);
  const now = Date.now();
  return Object.entries(all)
    .filter(([id]) => !ids || ids.includes(Number(id)))
    .map(([id, j]) => {
      const ms = now - j.at;
      return {
        repository_id: Number(id),
        job_id: j.id,
        name: 'crsp test job',
        state: ms < QUEUED_MS ? 'queued' : ms < RUNNING_MS ? 'running' : 'passed',
        machine: j.machine,
        seconds: Math.max(0, Math.round(ms / 1000)),
      } satisfies TestJob;
    });
}

/** LOOK424 (R3-5): a merged pull request starts the repository's own workflow on the pool; the demo shows that run this long after the merge. */
export const MERGED_RUN_MS = 15_000;

export interface FinishedRun {
  id: number;
  repository_id: number;
  title: string;
  trigger: 'workflow_dispatch' | 'push';
  /** Seconds since the run ended, and how long it took. */
  endedAgo: number;
  seconds: number;
  machine: string;
}

/**
 * LOOK424 (R3-5): the runs the first job leaves behind, so the overview and the Repositories list count them: each test job that has passed,
 * and the run a merged pull request of Turn on starts on the pool.
 */
export function finishedTestRuns(): FinishedRun[] {
  const out: FinishedRun[] = [];
  for (const j of testJobsOf()) {
    if (j.state !== 'passed') continue;
    out.push({
      id: j.job_id,
      repository_id: j.repository_id,
      title: 'crsp test job',
      trigger: 'workflow_dispatch',
      endedAgo: Math.max(0, j.seconds - Math.round(RUNNING_MS / 1000)),
      seconds: Math.round((RUNNING_MS - QUEUED_MS) / 1000),
      machine: j.machine,
    });
  }
  const now = Date.now();
  for (const [id, hit] of Object.entries(read<Prs>(PRS))) {
    const mergedAt = hit.merged ?? (now - hit.opened >= MERGE_AFTER_MS ? hit.opened + MERGE_AFTER_MS : undefined);
    if (mergedAt === undefined || now - mergedAt < MERGED_RUN_MS) continue;
    out.push({
      id: 80_000 + hit.number,
      repository_id: Number(id),
      title: `Merge pull request #${hit.number} from crsp/switch-to-crsp-runners`,
      trigger: 'push',
      endedAgo: Math.round((now - mergedAt - MERGED_RUN_MS) / 1000),
      seconds: 8,
      machine: '',
    });
  }
  return out;
}
