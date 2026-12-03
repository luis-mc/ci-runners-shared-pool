// The Radar Overview sections of CRSP508 wave 3: Jobs over time from the controller's timeline and the machine cards.
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import type { ScreenMachine, ScreenTimeline } from '../registry';
import { MachineCards, blocks, metersOf } from './MachineCards';
import { buildOrbit } from './orbitData';
import { fixtureData } from './overviewFixture';
import { RadarTimeline, barKind, chartOf } from './Timeline';

afterEach(cleanup);

const at = (hm: string) => `2026-11-29T${hm}:00Z`;
const timeline: ScreenTimeline = {
  from: at('12:00'),
  to: at('17:00'),
  now: at('14:32'),
  rows: [
    {
      key: 'm1:0',
      machine_id: 'm1',
      machine_name: 'build-linux-01',
      slot: 0,
      label: 'slot 1',
    },
    {
      key: 'm2:0',
      machine_id: 'm2',
      machine_name: 'mac-mini-01',
      slot: 0,
      label: 'slot 1',
    },
    {
      key: 'm1:1',
      machine_id: 'm1',
      machine_name: 'build-linux-01',
      slot: 1,
      label: 'slot 2',
    },
  ],
  bars: [
    { id: 'b2', row_id: 'm1:0', state: 'running', label: 'e2e', start: at('14:00') },
    {
      id: 'b1',
      row_id: 'm1:0',
      state: 'done',
      label: 'lint',
      start: at('12:30'),
      end: at('13:00'),
    },
    {
      id: 'b3',
      row_id: 'm1:waiting',
      state: 'waiting_runner',
      label: 'deploy',
      start: at('14:32'),
      end: at('15:00'),
      end_lo: at('14:50'),
      end_hi: at('15:10'),
    },
  ],
};

describe('chartOf', () => {
  const c = chartOf(timeline);
  it('takes the window and now from the data, with a tick each hour', () => {
    expect(c.ticks.map((t) => t.label)).toEqual([
      '12:00',
      '13:00',
      '14:00',
      '15:00',
      '16:00',
      '17:00',
    ]);
    expect(new Date(c.now).toISOString()).toBe('2026-11-29T14:32:00.000Z');
  });
  it('groups the rows by machine, slots first, then a waiting row, bars by start', () => {
    expect(c.machines.map((m) => [m.name, m.rows.map((r) => r.row.key)])).toEqual([
      ['build-linux-01', ['m1:0', 'm1:1', 'm1:waiting']],
      ['mac-mini-01', ['m2:0', 'm2:waiting']],
    ]);
    expect(c.machines[0]!.rows[0]!.bars.map((b) => b.id)).toEqual(['b1', 'b2']);
    expect(c.machines[0]!.rows[2]!.bars.map((b) => b.id)).toEqual(['b3']);
  });
});

describe('barKind', () => {
  it('says past, running or forecast', () => {
    const b = timeline.bars[0]!;
    expect(barKind({ ...b, state: 'running' })).toBe('running');
    expect(barKind({ ...b, state: 'failed' })).toBe('past');
    expect(barKind({ ...b, state: 'timer_ran_out', end: at('13:00') })).toBe('past');
    expect(barKind({ ...b, state: 'timer_ran_out' })).toBe('running');
    expect(barKind({ ...b, state: 'reserved' })).toBe('forecast');
  });
});

describe('RadarTimeline', () => {
  it('draws the tracks, the now mark, the legend and the table behind one line', () => {
    const { container } = render(<RadarTimeline timeline={timeline} />);
    expect(screen.getByRole('heading', { name: 'Jobs over time' })).toBeTruthy();
    expect(container.querySelectorAll('.rdr-chart__row')).toHaveLength(5);
    expect(container.querySelector('.rdr-chart__now')!.textContent).toBe('now 14:32');
    const e2e = container.querySelector('.rdr-span[data-state="running"]') as HTMLElement;
    expect(e2e.getAttribute('data-kind')).toBe('running');
    expect(e2e.style.getPropertyValue('--from')).toBe('40.00');
    expect(container.querySelector('.rdr-legend')!.textContent).toContain('States');
    expect(screen.getByText('Show as table')).toBeTruthy();
    expect(container.querySelectorAll('tbody tr')).toHaveLength(3);
  });
});

describe('machine cards', () => {
  const data = fixtureData();
  const sized = (m: ScreenMachine): ScreenMachine => ({
    ...m,
    settings: { ...m.settings, pool_cpus: 8, pool_memory_gib: 24 },
    load: { cpu_pct: 50, memory_pct: 25 },
  });
  it('draws a meter as ten blocks', () => {
    expect(blocks(30)).toBe('███░░░░░░░');
    expect(blocks(140)).toBe('██████████');
    expect(blocks(null)).toBe('··········');
  });
  it('reads CPU and Memory of the pool size, not known when it is not set', () => {
    const m = data.machines[0]!;
    expect(metersOf(sized(m)).cpu.text).toBe('4 of 8');
    expect(metersOf(sized(m)).memory.text).toBe('6 of 24 GiB');
    expect(
      metersOf({ ...m, settings: { ...m.settings, pool_cpus: undefined } }).cpu.percent,
    ).toBeNull();
  });
  it('shows a card for each machine with its link to the pool', () => {
    const machines = data.machines.map(sized);
    const { container } = render(
      <MemoryRouter>
        <MachineCards
          machines={machines}
          running={data.running}
          model={buildOrbit(data)}
        />
      </MemoryRouter>,
    );
    expect(container.querySelectorAll('.rdr-card')).toHaveLength(machines.length);
    expect(screen.getByText('crsp machine list')).toBeTruthy();
    expect(screen.getAllByText('Open in Pool > Machines')).toHaveLength(machines.length);
    expect(container.querySelector('.rdr-card h3')!.textContent).toContain(
      '8 CPU / 24 GiB',
    );
  });
});
