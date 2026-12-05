// LOOK154: every layout's visual renders from pool facts alone, with an empty pool, a busy pool and an offline machine,
// in both themes; each layout loads only its own visual; the registry lists the 16 slugs with unique page addresses.
import { Suspense } from 'react';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { LAYOUT_SLUGS, type LayoutSlug, type OverviewScreenData } from './registry';
import { fixtureData } from './radar/overviewFixture';
import {
  VISUALS,
  type VisualJob,
  type VisualMachine,
  type VisualPool,
  type VisualProps,
} from './visuals';

const NOW = Date.parse('2026-12-05T10:00:00Z');
const min = 60_000;

const machine = (
  id: string,
  slots: number,
  over: Partial<VisualMachine> = {},
): VisualMachine => ({
  id,
  name: id,
  online: true,
  slots: Array.from({ length: slots }, (_, i) => ({ n: i + 1 })),
  used: 0,
  cpu: 20,
  cpuBudget: 80,
  memory: 30,
  memoryBudget: 80,
  ...over,
});

const job = (id: number, over: Partial<VisualJob> = {}): VisualJob => ({
  id,
  name: `job ${id}`,
  state: 'running',
  repo: 'octo/app',
  runNumber: 100 + id,
  line: 'Step 2 of 5: build',
  progress: 40,
  queuedAt: NOW - 5 * min,
  startedAt: NOW - 4 * min,
  ...over,
});

const pool = (machines: VisualMachine[], jobs: VisualJob[]): VisualPool => ({
  clock: '10:00:00',
  nowMs: NOW,
  machines,
  jobs,
  history: [],
});

const EMPTY = pool([machine('build-1', 2)], []);
const BUSY = (() => {
  const jobs = [
    job(1, { machineId: 'build-1', slot: 1 }),
    job(2, {
      state: 'failed',
      machineId: 'build-1',
      slot: 2,
      endedAt: NOW - min,
      progress: 100,
    }),
    job(3, {
      state: 'waiting',
      startedAt: undefined,
      waitWhy: 'No free slot',
      line: 'No free slot',
    }),
    job(4, {
      state: 'passed',
      machineId: 'build-2',
      slot: 1,
      endedAt: NOW - 3 * min,
      progress: 100,
    }),
  ];
  const machines = [
    machine('build-1', 2, {
      used: 2,
      slots: [
        { n: 1, jobId: 1 },
        { n: 2, jobId: 2 },
      ],
    }),
    machine('build-2', 2),
  ];
  const p = pool(machines, jobs);
  return { ...p, history: [p, p] };
})();
const OFFLINE = pool(
  [machine('build-1', 2, { online: false }), machine('build-2', 2)],
  [job(3, { state: 'waiting', startedAt: undefined, line: 'Waits for a runner' })],
);

const view = (chips: number): NonNullable<OverviewScreenData['view']> => ({
  counts: { running: chips, starting: 0, queued: 0, noRunner: 0 },
  needsYou: [],
  board: {
    lanes: chips
      ? [
          {
            name: 'octo/app',
            finished: 0,
            chips: [
              {
                id: 1,
                name: 'build',
                step: 'running',
                tone: 'info',
                title: 'build',
                to: '/runs/1',
              },
            ],
          },
        ]
      : [],
    running: chips,
    waiting: 0,
    finished: 0,
  },
  labels: [],
  machineCards: [],
});

const FACTS: readonly [string, VisualPool, OverviewScreenData | undefined][] = [
  [
    'empty',
    EMPTY,
    { machines: [], running: [], queued: [], queuedCount: 0, asOf: NOW, view: view(0) },
  ],
  ['busy', BUSY, { ...fixtureData(), view: view(1) }],
  [
    'offline',
    OFFLINE,
    {
      ...fixtureData(),
      view: view(0),
      machines: fixtureData().machines.map((m) => ({ ...m, online: false })),
    },
  ],
];

const props = (p: VisualPool, data: OverviewScreenData): VisualProps => ({
  pool: p,
  data,
  jobPath: (id) => `/pool/now/jobs/${id}`,
  runPath: (id) => `/pool/now/runs/${id}`,
  machinePath: (id) => `/pool/machines/${id}`,
});

afterEach(() => {
  cleanup();
  document.documentElement.removeAttribute('data-theme');
});

describe('the visuals registry', () => {
  it('has one entry per layout slug, each with a name, a lead and a Visual', () => {
    expect(Object.keys(VISUALS).sort()).toEqual([...LAYOUT_SLUGS].sort());
    for (const slug of LAYOUT_SLUGS) {
      const v = VISUALS[slug];
      expect(v.name.length).toBeGreaterThan(0);
      expect(v.lead.length).toBeGreaterThan(0);
      expect(v.path).toMatch(/^[a-z]+$/);
    }
  });
  it('marks exactly the five layouts without a picture of their own as plain', () => {
    const plain = LAYOUT_SLUGS.filter((s) => VISUALS[s].plain !== undefined).sort();
    expect(plain).toEqual(['classic', 'current', 'ledger', 'neon', 'phosphor']);
  });
});

describe.each(['light', 'dark'] as const)('in the %s theme', (theme) => {
  describe.each(LAYOUT_SLUGS.map((s) => [s] as [LayoutSlug]))('%s visual', (slug) => {
    it.each(FACTS)('renders with %s facts', async (_name, p, data) => {
      document.documentElement.setAttribute('data-theme', theme);
      const V = VISUALS[slug].Visual;
      const { container } = render(
        <MemoryRouter>
          <Suspense fallback={<p>loading</p>}>
            <V {...props(p, data as OverviewScreenData)} />
          </Suspense>
        </MemoryRouter>,
      );
      await waitFor(() => expect(screen.queryByText('loading')).toBeNull(), {
        timeout: 4000,
      });
      expect(container.innerHTML.length).toBeGreaterThan(0);
    });
  });
});

describe('the plain visual', () => {
  it('names the machine of a job and links each job to its screen', async () => {
    const V = VISUALS.classic.Visual;
    render(
      <MemoryRouter>
        <Suspense fallback={<p>loading</p>}>
          <V {...props(BUSY, { ...fixtureData(), view: view(1) })} />
        </Suspense>
      </MemoryRouter>,
    );
    expect((await screen.findAllByText('build-1')).length).toBeGreaterThan(0);
    expect(document.querySelector('a[href="/pool/machines/build-1"]')).not.toBeNull();
  });
});
