// LOOK418 (F8, F9; owner D779, D800): what Turn on leaves behind in this tab.
//  - The pull request that changes a repository's runs-on lines to crsp's labels is part of Turn on (D779). It opens when the plan
//    ends, stays "open" until the owner merges it on GitHub, and the demo plays the webhook: it reads "merged" a short time later.
//  - "Run a test job now" (D800) starts one small job per repository, which the Done page shows live: queued, running on a
//    machine, passed. The same job is in the Pool > Repositories activity while it runs.
import { MACHINES } from '../../../fleet';

const PRS = 'crsp-proto-switch-prs';
const JOBS = 'crsp-proto-test-jobs';

/** How long a pull request stays open before the demo's webhook reports it merged. */
export const MERGE_AFTER_MS = 45_000;
/** The test job: queued first, then running on a machine, then passed. */
export const QUEUED_MS = 2_500;
export const RUNNING_MS = 9_000;

type Prs = Record<string, { number: number; opened: number }>;
type Jobs = Record<string, { at: number; id: number }>;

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
  | { state: 'open' | 'merged'; number: number; url: string };

export function switchPrOf(repositoryId: number, full: string): SwitchPr {
  const hit = read<Prs>(PRS)[String(repositoryId)];
  if (!hit) return { state: 'none' };
  return {
    state: Date.now() - hit.opened >= MERGE_AFTER_MS ? 'merged' : 'open',
    number: hit.number,
    url: `https://github.com/${full}/pull/${hit.number}`,
  };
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

const testMachine = () => MACHINES.find((m) => m.os === 'linux')?.name ?? 'Linux server';

export function startTestJobs(ids: readonly number[]): void {
  const all = read<Jobs>(JOBS);
  const now = Date.now();
  let seq = Object.keys(all).length;
  for (const id of ids) {
    seq += 1;
    all[String(id)] = { at: now, id: 90_000 + seq };
  }
  write(JOBS, all);
}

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
        machine: testMachine(),
        seconds: Math.max(0, Math.round(ms / 1000)),
      } satisfies TestJob;
    });
}
