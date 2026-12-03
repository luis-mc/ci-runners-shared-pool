// LOOK89: the Classic Overview seam is opt-in: only Classic names `overview` as its own screen among the layouts it
// shares a view model with, and the template falls back to the console's page while the view has not arrived.
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { LAYOUTS } from '../../registry';
import { ClassicOverview } from './ClassicOverview';

const slots = {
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

describe('Classic Overview', () => {
  it('shows the console page while the data has not arrived', () => {
    render(
      <MemoryRouter>
        <ClassicOverview title="Overview" lead="lead" data={undefined} slots={slots}>
          <p>console page</p>
        </ClassicOverview>
      </MemoryRouter>,
    );
    expect(screen.getByText('console page')).toBeTruthy();
  });

  it('is named by Classic and by no layout that did not opt in', () => {
    const own = LAYOUTS.filter((l) => l.screens?.overview !== undefined).map(
      (l) => l.slug,
    );
    expect(own).toContain('classic');
    expect(own).not.toContain('current');
    expect(own).not.toContain('gates');
    expect(own).not.toContain('pixel');
  });
});
