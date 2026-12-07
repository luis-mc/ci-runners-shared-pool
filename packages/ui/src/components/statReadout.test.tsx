// LOOK152: the readout row wraps the shared stat grid so a layout that draws tiles as a readout (Radar) can.
import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { StatReadout, StatTile } from './StatTile';

describe('StatReadout', () => {
  it('puts the tiles in the shared grid inside the readout row', () => {
    const { container } = render(
      <MemoryRouter>
        <StatReadout>
          <StatTile glyph label="Running" value="3" unit="jobs" tone="ok" />
        </StatReadout>
      </MemoryRouter>,
    );
    const tile = container.querySelector('.rdr-readout .ds-stat-grid > .ds-stat');
    expect(tile?.getAttribute('data-tone')).toBe('ok');
    expect(tile?.textContent).toContain('✓');
  });
});
