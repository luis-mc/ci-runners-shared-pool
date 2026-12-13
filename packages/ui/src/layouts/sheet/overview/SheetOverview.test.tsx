// LOOK105: the Sheet Overview: every block of the prototype is a row of the worksheet, drawn from the view it is given;
// the console's own page shows while the view is missing; the stylesheet sits under the layout root.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { cleanup, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { layoutScope } from '../../../testing/layoutScope';
import { afterEach, describe, expect, it } from 'vitest';
import type { OverviewScreenData, OverviewSlots, OverviewView } from '../../registry';
import { SheetOverview } from './SheetOverview';

afterEach(cleanup);
const css = readFileSync(join(import.meta.dirname, '../sheet.rows.css'), 'utf8');

const now = Date.parse('2026-11-29T14:32:00Z');
const view: OverviewView = {
  counts: { running: 8, starting: 1, queued: 11, noRunner: 5 },
  savings: { minutes: '1 384', money: '$11.07', copiedOn: '2026-11-01' },
  needsYou: [
    {
      id: 'n1',
      severity: 'needs-you',
      text: 'm3 is offline.',
      action: 'Open',
      to: '/pool/machines/m3',
    },
  ],
  findings: [
    {
      id: 'f1',
      severity: 'problem',
      title: 'm2 is over',
      text: 'Load 91%.',
      action: 'Stop new jobs',
      to: '/pool/machines/m2',
    },
  ],
  board: {
    running: 1,
    waiting: 1,
    finished: 2,
    lanes: [
      {
        name: 'octo/app',
        finished: 2,
        chips: [
          {
            id: 1,
            name: 'lint',
            step: 'room',
            tone: 'warn',
            title: 'lint',
            to: '/runs/9/jobs/1',
          },
          {
            id: 2,
            name: 'build',
            step: 'running',
            tone: 'info',
            title: 'build',
            to: '/runs/9/jobs/2',
          },
        ],
      },
      { name: 'octo/site', finished: 0, chips: [] },
    ],
  },
  bestNext: {
    count: 5,
    line: 'Jobs wait',
    saves: 'Saves about 190 min a week (estimate).',
    to: '/analytics/finding/1',
  },
  nextRows: [
    {
      id: 1,
      job: 'lint',
      status: 'Waiting for room',
      tone: 'warn',
      when: 'starts about 14:36',
    },
  ],
  labels: ['gpu', 'linux', 'macos', 'pool-infra', 'pool-main', 'self-hosted'],
  machineCards: [
    {
      id: 'm1',
      title: 'm1 8 CPU / 24 GiB',
      tone: 'info',
      cpu: { text: '5 of 8', percent: 62 },
      memory: { text: '14.9 of 24 GiB', percent: 62 },
      over: false,
      running: 'lint',
      to: '/pool/machines/m1',
    },
    {
      id: 'm2',
      title: 'm2',
      tone: 'problem',
      status: 'offline',
      cpu: { text: 'not known', percent: null },
      memory: { text: 'not known', percent: null },
      over: true,
      running: '',
      to: '/pool/machines/m2',
    },
  ],
  timeline: {
    fromMs: now - 3 * 3_600_000,
    toMs: now + 3 * 3_600_000,
    nowMs: now,
    rows: [
      { key: 'm1:1', machine: 'm1', label: 'slot 1', waiting: false },
      { key: 'm1:2', machine: 'm1', label: 'slot 2', waiting: false },
      { key: 'm1:waiting', machine: 'm1', label: 'waiting', waiting: true },
    ],
    bars: [
      {
        id: 'b1',
        rowKey: 'm1:1',
        state: 'done',
        label: 'build',
        startMs: now - 3_600_000,
        endMs: now - 3_000_000,
      },
      { id: 'b2', rowKey: 'm1:waiting', state: 'forecast', label: 'plan', startMs: now },
    ],
  },
};
const data: OverviewScreenData = {
  machines: [
    {
      id: 'm1',
      name: 'm1',
      os: 'linux',
      arch: 'x64',
      state: 'active',
      online: true,
      slots_used: 4,
      settings: { job_slots: 6, pool_cpus: 8, pool_memory_gib: 24 },
    },
    {
      id: 'm2',
      name: 'm2',
      os: 'linux',
      arch: 'x64',
      state: 'active',
      online: false,
      slots_used: 0,
      settings: { job_slots: 4 },
    },
  ],
  running: [],
  queued: [],
  queuedCount: 11,
  asOf: now,
  view,
};
const slots: OverviewSlots = {
  notices: null,
  tiles: null,
  savings: null,
  alert: null,
  bestNext: null,
  machines: null,
  nextToStart: null,
  labels: null,
  timeline: null,
};
const page = (d: OverviewScreenData | undefined) =>
  render(
    <MemoryRouter>
      <SheetOverview title="Overview" lead="The pool at a glance." data={d} slots={slots}>
        <p>the console page</p>
      </SheetOverview>
    </MemoryRouter>,
  );

describe('sheet.rows.css', () => {
  it('sets no raw colour and no pixel type size', () => {
    expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(css).not.toMatch(/font-size:\s*[\d.]+px/);
  });
  it('puts every rule under the layout root class', () => {
    const bad = css
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .split('}')
      .map((r) => r.split('{')[0]?.trim() ?? '')
      .filter((sel) => sel !== '' && !sel.startsWith('@'))
      .flatMap((sel) => sel.split(','))
      .map((x) => x.trim())
      .filter((x) => x !== '' && !layoutScope('sheet').test(x));
    expect(bad).toEqual([]);
  });
});

describe('SheetOverview', () => {
  it('shows the console page while the view is not there', () => {
    page(undefined);
    expect(screen.getByText('the console page')).toBeTruthy();
    cleanup();
    page({ ...data, view: undefined });
    expect(screen.getByText('the console page')).toBeTruthy();
  });
  it('draws the title, Needs you, the totals, the machines table, the board and the rest as rows', () => {
    const { container } = page(data);
    expect(screen.getByRole('heading', { level: 1, name: 'Overview' })).toBeTruthy();
    expect(screen.getByText(/NEEDS YOU 1/)).toBeTruthy();
    expect(screen.getByText('m3 is offline.')).toBeTruthy();
    expect(screen.getByText('1 384')).toBeTruthy();
    const rows = container.querySelectorAll('.sh-rows > .sh-row');
    expect(rows.length).toBeGreaterThan(20);
    expect(screen.getByText(/MACHINES 2/)).toBeTruthy();
    expect(screen.getByText(/BEST NEXT CHANGE 5/)).toBeTruthy();
    expect(screen.getByText(/ROUTING LABELS/)).toBeTruthy();
    expect(screen.getByText(/JOBS OVER TIME/)).toBeTruthy();
    expect(screen.getByText('Where the jobs are')).toBeTruthy();
  });
  it('counts the CPU and memory in the size of the pool and says Offline for a machine that is gone', () => {
    page(data);
    const row = screen.getAllByRole('row').find((r) => within(r).queryByText('m1'));
    expect(row?.textContent).toContain('5 of 8');
    expect(row?.textContent).toContain('14.9 of 24 GiB');
    expect(screen.getByText('Offline')).toBeTruthy();
  });
  it('keeps the Board, Tree and Table switch and the Pause button of the board', () => {
    page(data);
    for (const w of ['Board', 'Tree', 'Table', 'Pause'])
      expect(screen.getByRole('button', { name: new RegExp(w) })).toBeTruthy();
  });
  it('marks the blocks that are not rows so the frame leaves them out of the numbering', () => {
    const { container } = page(data);
    expect(container.querySelectorAll('[data-sh-skip]').length).toBeGreaterThan(0);
  });
});
