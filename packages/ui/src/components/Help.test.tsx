// Components 64, 66 (LOOK44, LOOK47): job path, term help.
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Facts } from './Card';
import { HelpAnswer, HelpFlow, HelpList, JobPath, TermHelp } from './Help';
import { LevelBar } from './Progress';

afterEach(cleanup);

const groups = [
  { id: 'a', label: 'On GitHub' },
  { id: 'b', label: 'In your pool' },
];
const parts = [
  { id: 'run', title: 'Run', line: 'one start of a workflow', group: 'a' },
  { id: 'slot', title: 'Slot', line: 'room for one job', group: 'b' },
];

describe('JobPath', () => {
  it('numbers the parts across the groups and lights the chosen ones', () => {
    render(<JobPath label="Path" groups={groups} parts={parts} lit={['slot']} />);
    const list = screen.getByRole('list', { name: 'Path' });
    expect(within(list).getByText('On GitHub')).toBeTruthy();
    expect(list.querySelectorAll('[data-lit]')).toHaveLength(1);
    expect(list.querySelectorAll('.ds-jobpath__n')[1]?.textContent).toBe('2');
  });

  it('is read only without onSelect and presses with it', () => {
    const { rerender } = render(<JobPath label="Path" groups={groups} parts={parts} />);
    expect(screen.queryAllByRole('button')).toHaveLength(0);
    const pick = vi.fn();
    rerender(<JobPath label="Path" groups={groups} parts={parts} onSelect={pick} />);
    fireEvent.click(
      screen.getByRole('button', { name: /Run\s*one start of a workflow/ }),
    );
    expect(pick).toHaveBeenCalledWith('run');
  });
});

describe('TermHelp (UX-93)', () => {
  it('is the word itself, with no ? box, and opens and closes the answer with a link to Help', () => {
    render(
      <MemoryRouter>
        <TermHelp term="Slots" answer="Room for one job." to="/help#q-slot" />
      </MemoryRouter>,
    );
    const ask = screen.getByRole('button', { name: 'Slots' });
    expect(ask.textContent).toBe('Slots');
    expect(ask.hasAttribute('data-term-help')).toBe(true);
    expect(ask.getAttribute('title')).toBe('What does Slots mean?');
    expect(screen.queryByText('?')).toBeNull();
    expect(screen.queryByRole('button', { name: '?' })).toBeNull();
    fireEvent.click(ask);
    expect(ask.getAttribute('aria-expanded')).toBe('true');
    expect(
      screen.getByRole('link', { name: 'More about this in Help' }).getAttribute('href'),
    ).toBe('/help#q-slot');
    fireEvent.click(ask);
    expect(screen.queryByRole('group', { name: 'Slots' })).toBeNull();
  });

  it('shows the page words as the trigger and still titles the answer with the term', () => {
    render(
      <MemoryRouter>
        <TermHelp term="Slots" answer="Room for one job." to="/help#q-slot">
          Slots in use
        </TermHelp>
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Slots in use' }));
    expect(screen.getByRole('group', { name: 'Slots' })).toBeTruthy();
  });

  it('takes the place of the name in a level bar and a facts row', () => {
    render(
      <MemoryRouter>
        <LevelBar
          label="Slots"
          help={<TermHelp term="Slots" answer="a" to="/help" />}
          value={1}
          max={4}
          text="1 of 4"
        />
        <Facts
          items={[
            {
              name: 'Load budget',
              value: '85%',
              help: <TermHelp term="Load budget" answer="b" to="/help" />,
            },
          ]}
        />
      </MemoryRouter>,
    );
    expect(screen.getAllByRole('button')).toHaveLength(2);
    expect(screen.getAllByText('Slots').length).toBe(1);
    expect(screen.getAllByText('Load budget').length).toBe(1);
  });
});

describe('JobPath examples (LOOK48)', () => {
  it('shows the example under the name and the meaning when there is none', () => {
    const withExample = [{ ...parts[0]!, example: '#8133, push' }, parts[1]!];
    render(<JobPath label="Path" groups={groups} parts={withExample} />);
    expect(screen.getByText('#8133, push')).toBeTruthy();
    expect(screen.queryByText('one start of a workflow')).toBeNull();
    expect(screen.getByText('room for one job')).toBeTruthy();
  });
});

describe('HelpFlow, HelpAnswer and HelpList (component 117, LOOK132)', () => {
  it('draws the boxes in order with an arrow between them and marks the end and the stops', () => {
    const { container } = render(
      <HelpFlow
        label="Where a job goes"
        boxes={[
          { title: '1. The job asks', text: 'The labels.' },
          { title: '2. A machine has them?', text: 'No: it waits.', stop: true },
          { title: '3. It runs', text: 'On a clean runner.', end: true },
        ]}
      />,
    );
    const list = screen.getByRole('list', { name: 'Where a job goes' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(3);
    expect(container.querySelectorAll('.ds-helpflow__arrow')).toHaveLength(2);
    expect(container.querySelectorAll('[data-stop]')).toHaveLength(1);
    expect(container.querySelectorAll('[data-end]')).toHaveLength(1);
  });

  it('folds an answer, closed unless it is told to open', () => {
    const { container, rerender } = render(
      <HelpAnswer question="Add a machine">steps</HelpAnswer>,
    );
    expect(container.querySelector('details')?.hasAttribute('open')).toBe(false);
    rerender(
      <HelpAnswer question="Add a machine" open>
        steps
      </HelpAnswer>,
    );
    expect(container.querySelector('details')?.hasAttribute('open')).toBe(true);
    expect(screen.getByText('Add a machine').tagName).toBe('SUMMARY');
  });

  it('starts a line with its word in bold and a colon, and lets a line carry no word', () => {
    render(
      <HelpList
        items={[{ lead: 'Slot', text: 'room for one job.' }, { text: 'A plain line.' }]}
      />,
    );
    expect(screen.getAllByRole('listitem')[0]?.textContent).toBe(
      'Slot: room for one job.',
    );
    expect(screen.getByText('Slot').tagName).toBe('B');
    expect(screen.getAllByRole('listitem')[1]?.textContent).toBe('A plain line.');
  });
});
