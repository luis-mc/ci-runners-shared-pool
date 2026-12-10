// LOOK95: the Gate Board Overview body: its stylesheet stays under the layout root, the page draws the prototype's
// boxes from the view it is given, a press on a job lights its route, and without a view the console's own page shows.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { layoutScope } from '../../../testing/layoutScope';
import { afterEach, describe, expect, it } from 'vitest';
import type { OverviewScreenData, OverviewSlots } from '../../registry';
import { GatesOverview } from './GatesOverview';

const css = readFileSync(join(import.meta.dirname, 'overview.css'), 'utf8');
afterEach(cleanup);

describe('overview.css', () => {
  it('puts every rule under the layout root class, with no raw colour', () => {
    const bad = css
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .split('}')
      .map((r) => r.split('{')[0]?.trim() ?? '')
      .filter((sel) => sel !== '' && !sel.startsWith('@'))
      .flatMap((sel) => sel.split(','))
      .map((x) => x.trim())
      .filter((x) => x !== '' && !layoutScope('gates').test(x));
    expect(bad).toEqual([]);
    expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(css).not.toMatch(/font-size:\s*[\d.]+(px|rem)/);
  });
});

const slot = (t: string) => <p>{t}</p>;
const slots: OverviewSlots = {
  notices: null,
  tiles: slot('console tiles'),
  savings: null,
  alert: null,
  bestNext: null,
  machines: slot('console machines'),
  nextToStart: null,
  labels: null,
  timeline: slot('console timeline'),
};
const data: OverviewScreenData = {
  machines: [
    {
      id: 'm1',
      name: 'build-1',
      os: 'linux',
      arch: 'x64',
      state: 'online',
      online: true,
      slots_used: 1,
      settings: { job_slots: 2 },
    },
  ],
  running: [
    {
      id: 7,
      repository: 'octo/app',
      job_name: 'build',
      labels: [],
      state: 'running',
      machine_id: 'm1',
    },
  ],
  queued: [],
  queuedCount: 0,
  asOf: Date.parse('2026-11-29T14:32:00Z'),
  view: {
    counts: { running: 1, starting: 0, queued: 0, noRunner: 0 },
    needsYou: [
      {
        id: 'n',
        severity: 'needs-you',
        text: 'build-2 is offline.',
        action: 'Open',
        to: '/pool',
      },
    ],
    board: {
      lanes: [
        {
          name: 'octo/app',
          finished: 2,
          chips: [
            {
              id: 7,
              name: 'build',
              step: 'running',
              tone: 'info',
              title: 'build',
              to: '/runs/7',
            },
          ],
        },
      ],
      running: 1,
      waiting: 0,
      finished: 2,
    },
    labels: ['linux'],
    machineCards: [
      {
        id: 'm1',
        title: 'build-1',
        tone: 'info',
        status: 'Busy',
        cpu: { text: 'CPU 1 of 2', percent: 50 },
        memory: { text: 'Memory 1 of 2 GiB', percent: 50 },
        over: false,
        running: 'build',
        to: '/setup/pool/machines/m1',
      },
    ],
  },
};

const draw = (d: OverviewScreenData | undefined) =>
  render(
    <MemoryRouter>
      <GatesOverview title="Overview" lead="lead" data={d} slots={slots}>
        <p>console page</p>
      </GatesOverview>
    </MemoryRouter>,
  );

describe('GatesOverview', () => {
  it("shows the console's own page while there is no view", () => {
    draw(undefined);
    expect(screen.getByText('console page')).toBeTruthy();
  });
  it('draws the counters, Needs you, the board, the rack and the folded console parts', () => {
    draw(data);
    expect(screen.getByText('Needs you')).toBeTruthy();
    expect(screen.getByText('build-2 is offline.')).toBeTruthy();
    expect(screen.getByText('Where the jobs are')).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Machines' })).toBeTruthy();
    expect(screen.getByText('console machines')).toBeTruthy();
    expect(screen.getByText('console timeline')).toBeTruthy();
  });
  it('lights the route of a pressed job and clears it again', () => {
    const { container } = draw(data);
    const card = container.querySelector<HTMLElement>('[data-gb="7"]');
    expect(card).toBeTruthy();
    fireEvent.click(card as HTMLElement);
    expect(card?.getAttribute('aria-pressed')).toBe('true');
    expect(container.querySelector('#gb-m-m1')?.getAttribute('data-route')).toBe('on');
    fireEvent.click(screen.getByRole('button', { name: /Clear/ }));
    expect(container.querySelector('#gb-m-m1')?.getAttribute('data-route')).toBeNull();
  });
});
