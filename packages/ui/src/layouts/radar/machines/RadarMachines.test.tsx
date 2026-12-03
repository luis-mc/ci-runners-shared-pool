// The Radar Machines page (CRSP508): the list and the action on the left, the local piece of the pool map on the right,
// the pool size cards under both.
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { RADAR_LAYOUT } from '../index';
import { fixtureData } from '../overviewFixture';
import { RadarMachines } from './RadarMachines';

afterEach(cleanup);

function show(withPool = true) {
  return render(
    <MemoryRouter>
      <RadarMachines
        title="Machines"
        lead=""
        data={{ pool: withPool ? fixtureData() : undefined }}
        slots={{
          list: <p data-s="list" />,
          sizes: <p data-s="sizes" />,
          actions: <p data-s="actions" />,
        }}
      >
        <p>console page</p>
      </RadarMachines>
    </MemoryRouter>,
  );
}

describe('RadarMachines', () => {
  it('is the machines screen of the radar entry', () => {
    expect(RADAR_LAYOUT.screens?.machines).toBe(RadarMachines);
  });
  it('puts the list and the action beside the map, and no second copy of the pool sizes', () => {
    const { container } = show();
    const split = container.querySelector('.rdr-split');
    const main = split?.querySelector('.rdr-split__main');
    expect(main?.querySelector('[data-s="list"]')).not.toBeNull();
    expect(main?.querySelector('[data-s="actions"]')).not.toBeNull();
    expect(split?.querySelector('section.rdr-local svg.rdr-svg')).not.toBeNull();
    expect(split?.querySelector('[data-s="sizes"]')).toBeNull();
    // the pool size link is a column of the list now (CRSP541), so the cards are not drawn again
    expect(container.querySelector('[data-s="sizes"]')).toBeNull();
    expect(screen.queryByText('console page')).toBeNull();
  });
  it('draws the machines of the pool on the map', () => {
    const { container } = show();
    expect(container.querySelectorAll('svg.rdr-svg .rdr-body')).toHaveLength(4);
  });
  it('draws no map before the pool has arrived, and still the list', () => {
    const { container } = show(false);
    expect(container.querySelector('svg.rdr-svg')).toBeNull();
    expect(container.querySelector('[data-s="list"]')).not.toBeNull();
  });
});
