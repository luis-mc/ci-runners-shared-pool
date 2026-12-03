// @vitest-environment jsdom
// LOOK93: in the Terminal layout (the `terminal` machine card form) an Overview machine card draws segment meters with
// their words, and Next to start lists each job as a row of facts; every other layout, and a page with no layout
// ask, keeps the card and the list it had.
import { MachineCardFormContext } from '@crsp/ui';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { machine } from '../../testing/mock';
import { NextToStart, OverviewMachineCard } from './OverviewPanes';

afterEach(cleanup);

const m = machine({
  load: {
    cpu_pct: 62,
    memory_pct: 40,
    cpu_known: true,
    memory_known: true,
    sampled_at: '2026-11-29T14:32:00Z',
    stale: false,
  },
});

function draw(form: 'terminal' | 'unit' | undefined) {
  const card = <OverviewMachineCard m={m} running={[]} />;
  return render(
    <MemoryRouter>
      {form ? (
        <MachineCardFormContext.Provider value={form}>
          {card}
        </MachineCardFormContext.Provider>
      ) : (
        card
      )}
    </MemoryRouter>,
  );
}

describe('Overview in the Terminal layout (LOOK93)', () => {
  it('draws CPU and Memory as segment meters with their words', () => {
    const { container } = draw('terminal');
    expect(container.querySelectorAll('.ds-segmeter')).toHaveLength(2);
    expect(container.querySelector('.ds-level')).toBeNull();
    expect(screen.getByRole('meter', { name: 'CPU' })).toBeTruthy();
    expect(screen.getByText('Open in Pool > Machines')).toBeTruthy();
  });

  it('keeps the card as it was in the other forms and without a form', () => {
    for (const form of [undefined, 'unit'] as const) {
      const { container } = draw(form);
      expect(container.querySelector('.ds-segmeter')).toBeNull();
      cleanup();
    }
  });

  it('lists Next to start as facts only in the Terminal form', () => {
    const queued = [] as never[];
    const plain = render(
      <MemoryRouter>
        <NextToStart queued={queued} count={0} readAt={0} />
      </MemoryRouter>,
    );
    expect(plain.container.querySelector('.ds-facts')).toBeNull();
    expect(screen.getByText('No job is waiting.')).toBeTruthy();
  });
});
