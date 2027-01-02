// CRSP960: what a page already read, kept for the next visit. A page starts from it (no blank page, no layout jump)
// and asks again at once; a link prefetches on hover; a run page starts from what the Timeline already read.
import type { Schemas } from './api';

const answers = new Map<string, { data: unknown; loadedAt: number }>();
const LIMIT = 200;

export function peek<T>(
  key: string | undefined,
): { data: T; loadedAt: number } | undefined {
  return key
    ? (answers.get(key) as { data: T; loadedAt: number } | undefined)
    : undefined;
}

export function keep(
  key: string | undefined,
  data: unknown,
  loadedAt = Date.now(),
): void {
  if (!key) return;
  answers.delete(key);
  answers.set(key, { data, loadedAt });
  if (answers.size > LIMIT) answers.delete(answers.keys().next().value as string);
}

export const runKey = (id: number, attempt?: number): string =>
  `run:${id}:${attempt ?? ''}`;
export const jobKey = (id: number): string => `job:${id}`;
export const checksKey = (sha: string, repo: string | undefined): string =>
  `checks:${sha}:${repo ?? ''}`;

const summaries = new Map<number, Schemas['RunSummary']>();
const jobs = new Map<number, Schemas['Job']>();

export function seeRuns(items: readonly Schemas['RunSummary'][]): void {
  for (const r of items) summaries.set(r.id, r);
}
export function seeJobs(items: readonly Schemas['Job'][]): void {
  for (const j of items) jobs.set(j.id, j);
}

/** A run page from what the lists hold: only when every job of the run was seen. */
export function runFromLists(id: number): Schemas['RunItem'] | undefined {
  const r = summaries.get(id);
  if (!r) return undefined;
  const own = [...jobs.values()].filter((j) => j.run_id === id);
  if (own.length < r.jobs_total) return undefined;
  return {
    ...r,
    attempts: r.attempts ?? [r.attempt],
    overall_state: r.overall_state ?? r.state,
    started_next: [],
    jobs: own.sort((a, b) => a.id - b.id),
    edges: [],
    critical_path: [],
    graph: { source: 'workflow_file', dynamic_nodes: [] },
  };
}
