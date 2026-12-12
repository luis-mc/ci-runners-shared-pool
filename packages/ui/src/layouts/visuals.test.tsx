// LOOK154, LOOK264 (D458): every picture renders from pool facts alone, with an empty pool, a busy pool and an offline
// machine, in both themes; each picture loads on its own; the registry lists the 11 pictures in the fixed order of the
// tab row, each once, with unique page addresses.
import { Suspense } from 'react';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import type { OverviewScreenData } from './registry';
import { fixtureData } from './radar/overviewFixture';
import {
  PICTURE_IDS,
  VISUALS,
  type PictureId,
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
  it('has one entry per picture id, in the fixed order of the tab row, each with a name, a lead and a Visual', () => {
    expect(Object.keys(VISUALS)).toEqual([...PICTURE_IDS]);
    for (const id of PICTURE_IDS) {
      const v = VISUALS[id];
      expect(v.name.length).toBeGreaterThan(0);
      expect(v.lead.length).toBeGreaterThan(0);
      expect(v.path).toMatch(/^[a-z]+$/);
    }
    const paths = PICTURE_IDS.map((id) => VISUALS[id].path);
    expect(new Set(paths).size).toBe(paths.length);
  });
  it('has Steps as one picture, first of the row, and Radar, Tree and Table as three views of one visual', () => {
    expect(PICTURE_IDS[0]).toBe('steps');
    expect(VISUALS.steps.name).toBe('Steps');
    expect(VISUALS.tree.Visual).toBe(VISUALS.radar.Visual);
    expect(VISUALS.table.Visual).toBe(VISUALS.radar.Visual);
    expect([VISUALS.radar.inner, VISUALS.tree.inner, VISUALS.table.inner]).toEqual([
      'visual',
      'tree',
      'table',
    ]);
  });
});

describe.each(['light', 'dark'] as const)('in the %s theme', (theme) => {
  describe.each(PICTURE_IDS.map((id) => [id] as [PictureId]))('%s picture', (id) => {
    it.each(FACTS)('renders with %s facts', async (_name, p, data) => {
      document.documentElement.setAttribute('data-theme', theme);
      const V = VISUALS[id].Visual;
      const { container } = render(
        <MemoryRouter>
          <Suspense fallback={<p>loading</p>}>
            <V {...props(p, data as OverviewScreenData)} view={VISUALS[id].inner} />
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
    const V = VISUALS.steps.Visual;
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

  it('draws the Runs Board (LOOK276): lanes by repository, rich cards, no machines, a link to the job page', async () => {
    const V = VISUALS.steps.Visual;
    const titled = {
      ...BUSY,
      jobs: BUSY.jobs.map((j) =>
        j.id === 1 ? { ...j, runTitle: 'Fix the login flow' } : j,
      ),
    };
    render(
      <MemoryRouter>
        <Suspense fallback={<p>loading</p>}>
          <V {...props(titled, { ...fixtureData(), view: view(1) })} view="board" />
        </Suspense>
      </MemoryRouter>,
    );
    expect(await screen.findByText(/Fix the login flow · app/)).not.toBeNull();
    expect(screen.getByText('Slot 1 on build-1')).not.toBeNull();
    expect(screen.getByText('Not on a slot yet')).not.toBeNull();
    expect(document.querySelector('a[href="/pool/machines/build-1"]')).toBeNull();
    expect(
      document.querySelectorAll('a[href^="/pool/now/jobs/"]').length,
    ).toBeGreaterThan(0);
  });
});
