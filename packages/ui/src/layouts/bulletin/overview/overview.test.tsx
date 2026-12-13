// CRSP511: the Bulletin Overview body (prototype arrangement): the stylesheet stays under the layout root, the chart
// window and lanes come from the data, and the page draws every box of the prototype from the view it is given.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { cleanup, render, screen, within } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { layoutScope } from '../../../testing/layoutScope';
import { describe, expect, it } from 'vitest';
import { KeyHints, KeyHintsProvider } from '../../../components/KeyHints';
import type { OverviewScreenData, OverviewSlots, OverviewView } from '../../registry';
import { BulletinOverview } from './BulletinOverview';
import { blocks, chartWindow, lanesOf, meterLevel, pct, ticks } from './model';

const css = readFileSync(join(import.meta.dirname, 'overview.css'), 'utf8');

describe('overview.css', () => {
  it('puts every rule under the layout root class', () => {
    const rules = css
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .split('}')
      .map((r) => r.split('{')[0]?.trim() ?? '')
      .filter((sel) => sel !== '' && !sel.startsWith('@') && !/^\d+%$/.test(sel));
    const bad = rules
      .flatMap((sel) => sel.replace(/\([^)]*\)/g, '()').split(','))
      .map((x) => x.trim())
      .filter((x) => x !== '' && !layoutScope('bulletin').test(x));
    expect(bad).toEqual([]);
  });
  it('sets no raw colour', () => {
    expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });
  it('has its own reduced motion block (UX-106)', () => {
    expect(css).toContain('@media (prefers-reduced-motion: reduce)');
  });
});

describe('the chart model', () => {
  const now = Date.parse('2026-11-29T14:32:00Z');
  const H = 3_600_000;
  it('runs from three hours before now to the end of the forecast', () => {
    const w = chartWindow({ fromMs: now - 24 * H, toMs: now + 3 * H, nowMs: now });
    expect(w).toEqual({ startMs: now - 3 * H, endMs: now + 3 * H });
    expect(pct(now, w)).toBe('50.00%');
  });
  it('starts where the data starts and never ends before an hour after now', () => {
    const w = chartWindow({ fromMs: now - H, toMs: now, nowMs: now });
    expect(w).toEqual({ startMs: now - H, endMs: now + H });
  });
  it('puts a tick on every full hour inside the window', () => {
    const w = chartWindow({ fromMs: now - 3 * H, toMs: now + 3 * H, nowMs: now });
    const labels = ticks(w).map((t) => t.label);
    expect(labels).toHaveLength(6);
    expect(labels.every((l) => l.endsWith(':00'))).toBe(true);
  });
  it('gives bars that overlap in time their own lane', () => {
    const w = chartWindow({ fromMs: now - 3 * H, toMs: now + 3 * H, nowMs: now });
    const bar = (id: string, s: number, e: number) => ({
      id,
      rowKey: 'k',
      state: 'done',
      label: id,
      startMs: now + s * 60_000,
      endMs: now + e * 60_000,
    });
    const r = lanesOf([bar('a', 0, 10), bar('b', 5, 12), bar('c', 11, 13)], now, w);
    expect(r).toEqual({ lanes: 2, at: [0, 1, 0] });
  });
  it('draws a meter in blocks and names its level', () => {
    expect(blocks(50)).toBe('▓▓▓▓▓▓▓▓░░░░░░░░');
    expect(blocks(null)).toBe('░'.repeat(16));
    expect([meterLevel(null), meterLevel(91), meterLevel(80), meterLevel(10)]).toEqual([
      'none',
      'hot',
      'warm',
      'cool',
    ]);
  });
});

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
  machines: [],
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

const draw = (d: OverviewScreenData | undefined) =>
  renderToStaticMarkup(
    <MemoryRouter>
      <BulletinOverview title="Overview" lead="The pool." data={d} slots={slots}>
        <p>the console page</p>
      </BulletinOverview>
    </MemoryRouter>,
  );

describe('BulletinOverview (prototype arrangement)', () => {
  const html = draw(data);
  it('shows the console page while its data is not there', () => {
    expect(draw(undefined)).toContain('the console page');
    expect(html).not.toContain('the console page');
  });
  it('draws Needs you and Doctor with their counts, then six tiles', () => {
    expect(html).toMatch(/Needs you[\s\S]*?<span class="bov-count"> 1<\/span>/);
    expect(html).toMatch(/Doctor[\s\S]*?<span class="bov-count"> 1<\/span>/);
    expect((html.match(/<dt>/g) ?? []).length).toBe(6);
    expect(html).toContain('$11.07');
    expect(html).toContain('Rates copied 2026-11-01');
  });
  it('draws the board with its six columns, the status line and the finished counts', () => {
    expect(html).toContain('crsp: 1 running, 1 waiting, 2 finished');
    for (const c of [
      'Queued',
      'Finding a runner',
      'Waiting for room',
      'Starting',
      'Running',
      'Finished',
    ])
      expect(html).toContain(c);
    expect(html).toContain('4 jobs');
    expect(html).toContain('Board');
    expect(html).toContain('Pause');
    expect(html).toContain('live updates');
  });
  it('draws Best next change and Next to start, then Routing labels with its first five labels', () => {
    expect(html.indexOf('Best next change')).toBeLessThan(html.indexOf('Next to start'));
    expect(html.indexOf('Next to start')).toBeLessThan(html.indexOf('Routing labels'));
    expect(html).toContain('See all 6 labels in Pool &gt; Overview');
    expect(html).not.toContain('<code>self-hosted</code>');
    expect(html).toContain('crsp job list --state queued');
  });
  it('draws a card per machine with block meters and the over budget tag', () => {
    expect(html).toContain('crsp machine list');
    expect((html.match(/class="bov-meter"/g) ?? []).length).toBe(4);
    expect(html).toContain('5 of 8');
    expect(html).toContain('over its load budget');
  });
  it('draws the chart from the data: the now marker, a row per slot and a waiting row, the legend and the table', () => {
    expect(html).toContain('now 14:32');
    expect((html.match(/class="bov-chart__row"/g) ?? []).length).toBe(3);
    expect(html).toContain('States');
    expect(html).toContain('Show as table');
    expect(html).toContain('Left and Right arrows scroll.');
  });
});

describe('BulletinOverview wave 4 (V.md)', () => {
  it('puts ► after a Needs you action but not after a Doctor fix, as the prototype does', () => {
    const html = draw(data);
    const needs = html.split('bov-btn--hot').slice(1);
    const fixes = html
      .split('bov-btn bov-btn--quiet')
      .slice(1, 1 + view.findings!.length);
    expect(needs.length).toBeGreaterThan(0);
    for (const n of needs) expect(n.split('</a>')[0]).toContain('►');
    for (const f of fixes) expect(f.split('</a>')[0]).not.toContain('►');
  });
  it('names j / k Move in the key strip while the board has lines (UX-57)', () => {
    render(
      <MemoryRouter>
        <KeyHintsProvider>
          <BulletinOverview title="Overview" lead="The pool." data={data} slots={slots}>
            <p>the console page</p>
          </BulletinOverview>
          <KeyHints items={[{ keys: '/', does: 'search' }]} />
        </KeyHintsProvider>
      </MemoryRouter>,
    );
    const keys = within(screen.getByRole('contentinfo', { name: 'Keys' }))
      .getAllByRole('listitem')
      .map((li) => li.textContent);
    expect(keys).toEqual(['/ search', 'j / k Move']);
    cleanup();
  });
});
