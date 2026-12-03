// The Radar Machine page (CRSP508): the name, the one action and its line, the machine's own orbit, its branch and the
// list of its sections on the left, the console's sections on the right, the edit bar at the foot.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { RADAR_LAYOUT } from '../index';
import { fixtureData } from '../overviewFixture';
import { RadarMachine } from './RadarMachine';

afterEach(cleanup);

function show(machineId = 'build-1') {
  return render(
    <RadarMachine
      title="build-1"
      lead="linux x64"
      data={{
        machineId,
        name: 'build-1',
        hint: 'Running jobs finish first.',
        pool: fixtureData(),
      }}
      slots={{
        action: <button type="button">Stop new jobs</button>,
        notices: <p data-s="notices" />,
        sections: (
          <>
            <section>
              <h2>Facts</h2>
            </section>
            <section>
              <h2>Service</h2>
            </section>
          </>
        ),
        edit: <p data-s="edit" />,
        dialogs: <p data-s="dialogs" />,
      }}
    >
      <p>console page</p>
    </RadarMachine>,
  );
}

describe('RadarMachine', () => {
  it('is the machine screen of the radar entry', () => {
    expect(RADAR_LAYOUT.screens?.machine).toBe(RadarMachine);
  });
  it('writes the name, then the action with its line', () => {
    const { container } = show();
    expect(screen.getByRole('heading', { level: 1, name: 'build-1' })).toBeTruthy();
    const bar = container.querySelector('.rdr-stopbar');
    expect(bar?.textContent).toContain('Stop new jobs');
    expect(bar?.textContent).toContain('Running jobs finish first.');
    expect(screen.queryByText('console page')).toBeNull();
  });
  it("draws this machine's own orbit with a cell for each slot", () => {
    const { container } = show();
    const svg = container.querySelector('svg.rdr-sc');
    expect(svg).not.toBeNull();
    const machine = fixtureData().machines.find((m) => m.id === 'build-1');
    expect(svg?.querySelectorAll('.rdr-sc__cell')).toHaveLength(
      machine?.settings.job_slots ?? -1,
    );
    expect(container.querySelectorAll('ul.rdr-branch li').length).toBeGreaterThan(0);
  });
  it('lists the sections of the body in order and jumps to one', () => {
    const { container } = show();
    const items = container.querySelectorAll('.rdr-jump li');
    expect([...items].map((i) => i.textContent?.replace(/\s+/g, ' ').trim())).toEqual([
      '1 Facts',
      '2 Service',
    ]);
    const scrolled: string[] = [];
    window.HTMLElement.prototype.scrollIntoView = function (this: HTMLElement) {
      scrolled.push(this.textContent ?? '');
    };
    fireEvent.click(screen.getByRole('button', { name: /Service/ }));
    expect(scrolled).toEqual(['Service']);
  });
  it('keeps the sections on the right, the edit bar and the questions after them', () => {
    const { container } = show();
    expect(container.querySelector('.rdr-sections h2')?.textContent).toBe('Facts');
    expect(container.querySelector('[data-s="edit"]')).not.toBeNull();
    expect(container.querySelector('[data-s="dialogs"]')).not.toBeNull();
  });
  it('draws no orbit for a machine the pool does not know, and still the sections', () => {
    const { container } = show('nope');
    expect(container.querySelector('svg.rdr-sc')).toBeNull();
    expect(container.querySelector('.rdr-sections h2')).not.toBeNull();
  });
});
