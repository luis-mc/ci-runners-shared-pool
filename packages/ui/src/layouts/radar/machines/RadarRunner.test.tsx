// The Radar runner page (CRSP508): the way back, the boards of the jobs (one runner, then every runner of the machine) full
// width, the console's own sections folded under them.
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { RADAR_LAYOUT } from '../index';
import { buildOrbit } from '../orbitData';
import { fixtureData } from '../overviewFixture';
import { RadarRunner, busiestRunner, machineJobs, runnerLanes } from './RadarRunner';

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
  it('draws a card for each job of the board', () => {
    const { container } = show('build-1');
    expect(
      container.querySelector('.rdr-runner-board .ds-stepboard__card'),
    ).not.toBeNull();
  });
  it('keeps only the jobs of the machine and their repositories', () => {
    const model = buildOrbit(fixtureData());
    const own = machineJobs(model, 'build-1');
    expect(own.jobs.length).toBeGreaterThan(0);
    expect(own.jobs.every((j) => j.machineId === 'machine:build-1')).toBe(true);
    expect(own.repos.length).toBeLessThanOrEqual(model.repos.length);
    expect(own.repos.every((r) => own.jobs.some((j) => j.repoId === r.id))).toBe(true);
  });
  it('puts the jobs in a lane for each runner, then those not on a runner yet (wave 4)', () => {
    const own = machineJobs(buildOrbit(fixtureData()), 'build-1');
    const lanes = runnerLanes(own, 'Not on a runner yet');
    const names = [...new Set(own.jobs.map((j) => j.runnerName).filter(Boolean))];
    expect(lanes.repos.filter((r) => r.id !== 'runner:').map((r) => r.name)).toEqual(
      [...names].sort(),
    );
    expect(lanes.jobs.every((j) => lanes.repos.some((r) => r.id === j.repoId))).toBe(
      true,
    );
    const bare = runnerLanes(
      { ...own, jobs: own.jobs.map((j) => ({ ...j, runnerName: undefined })) },
      'Not on a runner yet',
    );
    expect(bare.repos.map((r) => r.name)).toEqual(['Not on a runner yet']);
  });
  it('puts the boards first and full width, the console sections in a fold (AC wave 5)', () => {
    const { container } = show('build-1');
    expect(container.querySelector('[data-s="crumbs"]')).not.toBeNull();
    expect(container.querySelector('.rdr-split')).toBeNull();
    const boards = container.querySelectorAll('.rdr-runner-board .rdr-board');
    expect(boards.length).toBeGreaterThanOrEqual(1);
    const fold = container.querySelector('details.ds-disclosure');
    expect(fold?.querySelector('h1')).not.toBeNull();
    expect(
      boards[0]!.compareDocumentPosition(fold!) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(screen.queryByText('console page')).toBeNull();
  });
  it('takes the runner with the most jobs for the first board, ties by name', () => {
    const own = machineJobs(buildOrbit(fixtureData()), 'build-1');
    const jobs = own.jobs
      .slice(0, 3)
      .map((j, i) => ({ ...j, runnerName: i < 2 ? 'r-b' : 'r-a' }));
    const one = busiestRunner(runnerLanes({ ...own, jobs }, 'none'));
    expect(one?.repos.map((r) => r.name)).toEqual(['r-b']);
    expect(one?.jobs).toHaveLength(2);
    expect(busiestRunner(runnerLanes({ ...own, jobs: [] }, 'none'))).toBeUndefined();
  });
  it('draws no board before the pool has arrived', () => {
    const { container } = show('build-1', false);
    expect(container.querySelector('.rdr-board')).toBeNull();
    expect(container.querySelector('details h1')).not.toBeNull();
  });
});
