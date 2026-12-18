// Test support for Turn on (D779, D781, D800, D805, D807, D808): the routes the one Review and the one Done of Turn on read.
// Each helper adds routes to a MockApi; none changes a route another test set up.
import type { Schemas } from '../../api/api';
import type { MockApi, MockCall } from '../../testing/mock';

export type PoolReview = Schemas['PoolReview'];
export type PoolReviewItem = Schemas['PoolReviewItem'];
export type SwitchPr = Schemas['SwitchPr'];
export type TestJob = Schemas['TestJob'];

export const READY_MACHINE = { id: 'm1', name: 'build-1' };

/** One Linux item on a Ready machine. */
export const linuxItem = (over: Partial<PoolReviewItem> = {}): PoolReviewItem => ({
  id: 'linux',
  kind: 'linux',
  jobs: 3,
  os: 'linux',
  machine: READY_MACHINE,
  ready: true,
  ...over,
});

/** A realistic Review of one repository: one Linux item on a Ready machine, and a pull request of 2 lines. */
export function poolReview(
  repositoryId = 7,
  fullName = 'octo/app',
  over: Partial<PoolReview> = {},
): PoolReview {
  return {
    repository_id: repositoryId,
    full_name: fullName,
    visibility: 'private',
    items: [linuxItem()],
    choices: {},
    pull_request: { lines: 2 },
    ...over,
  };
}

export interface PoolReviewWorld {
  /** The repositories the routes answer for: id and full name. Default: 7, octo/app. */
  repos?: readonly { id: number; full_name: string }[];
  /** A Review for one repository; default: `poolReview(id, full_name)`. */
  review?: (id: number, fullName: string) => PoolReview;
}

const reposOf = (w: PoolReviewWorld) => w.repos ?? [{ id: 7, full_name: 'octo/app' }];

/** GET /api/v1/repositories/:id/pool-review for each repository. */
export function mockPoolReview(api: MockApi, w: PoolReviewWorld = {}): MockApi {
  return api.on(
    'GET',
    '/api/v1/repositories/:id/pool-review',
    (_c: MockCall, p: Record<string, string>) => {
      const id = Number(p.id);
      const full = reposOf(w).find((r) => r.id === id)?.full_name ?? `octo/repo-${id}`;
      return (w.review ?? ((i, f) => poolReview(i, f)))(id, full);
    },
  );
}

export interface SwitchPrWorld extends PoolReviewWorld {
  /** The state the pull request is read in; default 'open'. */
  state?: SwitchPr['state'];
  /** Repository ids whose merge answers needs_review true (the pull request stays open). */
  needsReview?: readonly number[];
}

/** The pull request a repository's Turn on opened: open, number 11 (D779). */
export const switchPr = (repositoryId = 7, over: Partial<SwitchPr> = {}): SwitchPr => ({
  repository_id: repositoryId,
  state: 'open',
  number: 11,
  html_url: ['https:', '', 'github.com', 'octo', 'app', 'pull', '11'].join('/'),
  ...over,
});

/**
 * GET /api/v1/repositories/:id/switch-pr and POST /api/v1/switch-prs/merge (D805). A merge marks each pull request merged, except
 * the ones in `needsReview`, which stay open with needs_review true. `merged` holds what was merged, for a test to read.
 */
export function mockSwitchPr(
  api: MockApi,
  w: SwitchPrWorld = {},
): MockApi & { merged: () => readonly number[] } {
  const merged = new Set<number>();
  const review = new Set(w.needsReview ?? []);
  api
    .on(
      'GET',
      '/api/v1/repositories/:id/switch-pr',
      (_c: MockCall, p: Record<string, string>) => {
        const id = Number(p.id);
        return merged.has(id)
          ? switchPr(id, { state: 'merged' })
          : switchPr(id, { state: w.state ?? 'open' });
      },
    )
    .on('POST', '/api/v1/switch-prs/merge', (c: MockCall) => {
      const ids = (c.body as { repository_ids: number[] }).repository_ids;
      const items = ids.map((id) => {
        if (review.has(id)) return switchPr(id, { needs_review: true });
        merged.add(id);
        return switchPr(id, { state: 'merged' });
      });
      return { items };
    });
  return Object.assign(api, { merged: () => [...merged] });
}

export interface TestJobWorld extends PoolReviewWorld {
  /** The state POST answers in; default 'passed', so the table says Passed at once. */
  startState?: TestJob['state'];
  /** LOOK448: the run each test job is stored as; default 200 + its place. Null: GitHub has not made the run yet. */
  runs?: boolean;
}

/**
 * GET and POST /api/v1/test-jobs (D800): none until the person presses; then one test job for each repository asked for, which a
 * read answers as passed.
 */
export function mockTestJobs(api: MockApi, w: TestJobWorld = {}): MockApi {
  let jobs: TestJob[] = [];
  const make = (ids: readonly number[], state: TestJob['state']): TestJob[] =>
    ids.map((id, i) => ({
      id: 100 + i,
      repository_id: id,
      repo: reposOf(w).find((r) => r.id === id)?.full_name ?? `octo/repo-${id}`,
      state,
      machine: READY_MACHINE.name,
      machine_id: READY_MACHINE.id,
      ...(w.runs === false ? {} : { run_id: 200 + i }),
    }));
  return api
    .on('GET', '/api/v1/test-jobs', () => ({
      items: jobs.map((j) => ({
        ...j,
        state: j.state === 'failed' ? 'failed' : 'passed',
      })),
    }))
    .on('POST', '/api/v1/test-jobs', (c: MockCall) => {
      jobs = make(
        (c.body as { repository_ids: number[] }).repository_ids,
        w.startState ?? 'passed',
      );
      return { items: jobs };
    });
}

/** GET /api/v1/doctor/findings with no finding. */
export function mockNoFindings(api: MockApi): MockApi {
  return api.on('GET', '/api/v1/doctor/findings', { items: [] });
}

/**
 * Everything Turn on's Review and Done read, for the repositories of `w`: pool-review, switch-pr, merge, test jobs, doctor findings,
 * and the empty runner and machine lists Done reads. A test adds its own route after it to change one answer.
 */
export function mockPoolOn(
  api: MockApi,
  w: SwitchPrWorld & TestJobWorld = {},
): MockApi & { merged: () => readonly number[] } {
  mockPoolReview(api, w);
  mockTestJobs(api, w);
  mockNoFindings(api);
  api.on('GET', '/api/v1/runners', { items: [] });
  api.on('GET', '/api/v1/machines', { items: [] });
  return mockSwitchPr(api, w);
}
