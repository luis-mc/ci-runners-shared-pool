// @vitest-environment jsdom
// CRSP509: in a layout that asks for the `unit` machine card (Mission Control), every Overview machine says its state,
// its load against the budget with a tick, and one cell per slot; without the layout's ask the card is as it was.
import { MachineCardFormContext, LevelBar, MeterList } from '@crsp/ui';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { machine } from '../../testing/mock';
import { OverviewMachineCard, unitStatus } from './OverviewPanes';

afterEach(cleanup);

const seen = '2026-11-29T14:32:00Z';
const busy = machine({
  slots_used: 2,
  settings: { ...machine().settings, budget_cpu_pct: 75, job_slots: 4 },
  load: {
    cpu_pct: 91,
    memory_pct: 40,
    cpu_known: true,
    memory_known: true,
    sampled_at: seen,
    stale: false,
  },
});

function draw(unit: boolean) {
  const card = <OverviewMachineCard m={busy} running={[]} />;
  return render(
    <MemoryRouter>
      {unit ? (
        <MachineCardFormContext.Provider value="unit">
          {card}
        </MachineCardFormContext.Provider>
      ) : (
        card
      )}
    </MemoryRouter>,
  );
}

describe('Overview machine unit (CRSP509)', () => {
  it('keeps the card as it was without the layout ask', () => {
    draw(false);
    expect(screen.queryByRole('meter', { name: 'Load' })).toBeNull();
    expect(screen.queryByRole('meter', { name: 'Slots' })).toBeNull();
    expect(screen.queryByText('busy')).toBeNull();
  });

  it('says the state, the load with its budget tick, and the slots', () => {
    const { container } = draw(true);
    expect(screen.getByText('busy')).toBeTruthy();
    expect(screen.getByText('over its load budget')).toBeTruthy();
    expect(
      screen.getByRole('meter', { name: 'Load' }).getAttribute('aria-valuetext'),
    ).toBe('91%');
    const tick = container.querySelector<HTMLElement>('.ds-level__tick')!;
    expect(tick.style.insetInlineStart).toBe('75%');
    expect(
      screen.getByRole('meter', { name: 'Slots' }).getAttribute('aria-valuetext'),
    ).toBe('2 of 4');
  });

  it('words the state line from the machine', () => {
    expect(unitStatus(busy).word).toBe('busy');
    expect(unitStatus({ ...busy, slots_used: 0 }).word).toBe('taking jobs');
    expect(unitStatus({ ...busy, online: false }).word).toBe('offline');
  });

  it('draws no tick on a level bar without a budget', () => {
    const { container } = render(
      <MeterList>
        <LevelBar label="CPU" value={1} max={2} text="1 of 2" />
      </MeterList>,
    );
    expect(container.querySelector('.ds-level__tick')).toBeNull();
  });
});
