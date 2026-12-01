// The Radar runner page (CRSP508): the way back and the console's own sections on the left, the board of the jobs this
// machine holds on the right.
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { RADAR_LAYOUT } from '../index';
import { buildOrbit } from '../orbitData';
import { fixtureData } from '../overviewFixture';
import { RadarRunner, machineJobs } from './RadarRunner';

afterEach(cleanup);

function show(machineId: string, withPool = true) {
  return render(
    <MemoryRouter>
      <RadarRunner
        title="build-1"
        lead=""
        data={{ machineId, pool: withPool ? fixtureData() : undefined }}
        slots={{
          crumbs: <p data-s="crumbs" />,
          content: <h1>build-1</h1>,
        }}
      >
        <p>console page</p>
      </RadarRunner>
    </MemoryRouter>,
  );
}

describe('RadarRunner', () => {
  it('is the runner screen of the radar entry', () => {
    expect(RADAR_LAYOUT.screens?.runner).toBe(RadarRunner);
  });
  it('keeps only the jobs of the machine and their repositories', () => {
    const model = buildOrbit(fixtureData());
    const own = machineJobs(model, 'build-1');
    expect(own.jobs.length).toBeGreaterThan(0);
    expect(own.jobs.every((j) => j.machineId === 'machine:build-1')).toBe(true);
    expect(own.repos.length).toBeLessThanOrEqual(model.repos.length);
    expect(own.repos.every((r) => own.jobs.some((j) => j.repoId === r.id))).toBe(true);
  });
  it('puts the sections on the left and the board on the right', () => {
    const { container } = show('build-1');
    expect(container.querySelector('[data-s="crumbs"]')).not.toBeNull();
    expect(
      container.querySelector('.rdr-split--runner .rdr-split__main h1'),
    ).not.toBeNull();
    expect(
      container.querySelector('.rdr-split--runner .rdr-runner-board .rdr-board'),
    ).not.toBeNull();
    expect(screen.queryByText('console page')).toBeNull();
  });
  it('draws no board before the pool has arrived', () => {
    const { container } = show('build-1', false);
    expect(container.querySelector('.rdr-board')).toBeNull();
    expect(container.querySelector('h1')).not.toBeNull();
  });
});
