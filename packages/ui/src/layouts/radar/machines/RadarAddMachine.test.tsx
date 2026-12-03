// The Radar Add a machine page (CRSP508): the way back, the title, the wizard on the left, the local piece of the pool
// map on the right. The wizard is the console's own and comes through whole.
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { RADAR_LAYOUT } from '../index';
import { fixtureData } from '../overviewFixture';
import { RadarAddMachine } from './RadarAddMachine';

afterEach(cleanup);

function show(withPool = true) {
  return render(
    <RadarAddMachine
      title="Add a machine"
      lead=""
      data={{ pool: withPool ? fixtureData() : undefined }}
      slots={{
        crumbs: <p data-s="crumbs" />,
        wizard: <div data-s="wizard">Steps</div>,
      }}
    >
      <p>console page</p>
    </RadarAddMachine>,
  );
}

describe('RadarAddMachine', () => {
  it('is the addMachine screen of the radar entry', () => {
    expect(RADAR_LAYOUT.screens?.addMachine).toBe(RadarAddMachine);
  });
  it('puts the way back and the title above the wizard, and the map beside it', () => {
    const { container } = show();
    expect(screen.getByRole('heading', { level: 1, name: 'Add a machine' })).toBeTruthy();
    const split = container.querySelector('.rdr-split');
    expect(split?.querySelector('.rdr-split__main [data-s="wizard"]')).not.toBeNull();
    expect(split?.querySelector('section.rdr-local svg.rdr-svg')).not.toBeNull();
    expect(container.querySelector('[data-s="crumbs"]')).not.toBeNull();
    expect(screen.queryByText('console page')).toBeNull();
  });
  it('still draws the wizard before the pool has arrived', () => {
    const { container } = show(false);
    expect(container.querySelector('svg.rdr-svg')).toBeNull();
    expect(container.querySelector('[data-s="wizard"]')).not.toBeNull();
  });
});
