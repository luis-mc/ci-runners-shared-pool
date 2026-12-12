// LOOK101: the Prompt Overview body (prototype arrangement): the stylesheet stays under the layout root, and the page
// draws every block of the prototype from the view it is given.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { layoutScope } from '../../../testing/layoutScope';
import { describe, expect, it } from 'vitest';
import type { OverviewScreenData, OverviewSlots, OverviewView } from '../../registry';
import { PromptOverview } from './PromptOverview';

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
      .filter((x) => x !== '' && !layoutScope('prompt').test(x));
    expect(bad).toEqual([]);
  });
  it('sets no raw colour and has its own reduced motion block (UX-106)', () => {
    expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(css).toContain('@media (prefers-reduced-motion: reduce)');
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
      text: 'm-3 is offline.',
      action: 'Open',
      to: '/m',
    },
  ],
  findings: [
    {
      id: 'f1',
      severity: 'problem',
      title: 'm-2 is over its load budget',
      text: 'Load 91%.',
      action: 'Stop new jobs',
      to: '/f',
    },
  ],
  bestNext: {
    count: 5,
    line: 'Jobs wait 4 min',
    saves: 'Saves about 190 min a week (estimate).',
    to: '/a',
  },
  nextRows: [
    { id: 1, job: 'e2e', status: 'Waiting', tone: 'warn', when: 'starts about 14:36' },
  ],
  labels: ['gpu', 'linux', 'macos', 'pool-infra', 'pool-main', 'extra'],
  machineCards: [
    {
      id: 'm1',
      title: 'build-linux-01 8 CPU / 24 GiB',
      tone: 'ok',
      cpu: { text: '5 of 8', percent: 62 },
      memory: { text: '14.9 of 24 GiB', percent: 62 },
      over: false,
      running: 'typecheck',
      to: '/m1',
    },
  ],
  timeline: {
    fromMs: now - 3_600_000,
    toMs: now + 3_600_000,
    nowMs: now,
    rows: [{ key: 'm1:1', machine: 'build-linux-01', label: 'slot 1', waiting: false }],
    bars: [
      {
        id: 'b1',
        rowKey: 'm1:1',
        state: 'done',
        label: 'build',
        startMs: now - 1_800_000,
        endMs: now - 1_200_000,
      },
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
      <PromptOverview title="Overview" lead="The pool." data={d} slots={slots}>
        <p>the console page</p>
      </PromptOverview>
    </MemoryRouter>,
  );

describe('PromptOverview (prototype arrangement)', () => {
  const html = draw(data);
  it('shows the console page while its data is not there', () => {
    expect(draw(undefined)).toContain('the console page');
    expect(html).not.toContain('the console page');
  });
  it('draws the blocks in the prototype order, main column then side column', () => {
    const order = [
      'The pool',
      'Best next change',
      'Machines',
      'Jobs over time',
      'Needs you',
      'Doctor',
      'Saved so far today',
      'Next to start',
      'Routing labels',
    ];
    const at = order.map((t) => html.indexOf(`<span>${t}</span>`));
    expect(at.every((i) => i >= 0)).toBe(true);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
  });
  it('marks a block with a problem by its exit status', () => {
    expect(html).toContain('✗ 1');
    expect(html).toContain('✓ 0');
    expect(html).toContain('crsp doctor');
    expect(html).toContain('crsp machine list');
  });
  it('draws four count tiles, two saving tiles, a machine card, five labels and the chart', () => {
    expect((html.match(/class="pov-tile"/g) ?? []).length).toBe(6);
    expect(html).toContain('$11.07');
    expect(html).toContain('5 of 8');
    expect(html).not.toContain('<code>extra</code>');
    expect(html).toContain('See all 6 labels in Pool &gt; Overview');
    expect(html).toContain('now 14:32');
    expect(html).toContain('Show as table');
  });
});

describe('Prompt overview running span (LOOK303)', () => {
  it('draws running in its own colour with a moving stripe', () => {
    const m = css.match(/:root \.pov-span\[data-state='running'\] \{([^}]*)\}/);
    expect(m).not.toBeNull();
    expect(m?.[1]).toContain('var(--ds-color-running)');
    expect(m?.[1]).toContain('ds-running-stripe');
    expect(css).not.toMatch(/\.pov-span\[data-state='running'\],/);
  });
});
