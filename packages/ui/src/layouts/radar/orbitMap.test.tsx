// LOOK314/LOOK315/LOOK320: the map's hover route (both ways), the three state bands and the motion switches.
import { cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildOrbit } from './orbitData';
import { ALL_MOTION, NO_MOTION, type MotionFlags } from './motionFacts';
import { fixtureData } from './overviewFixture';
import { Workspace } from './Workspace';

function show(motion?: MotionFlags) {
  const model = buildOrbit(fixtureData());
  return render(
    <MemoryRouter>
      <Workspace
        model={model}
        product="crsp"
        centre="3 machines"
        view="map"
        motion={motion}
      />
    </MemoryRouter>,
  );
}
const node = (c: HTMLElement, id: string) =>
  c.querySelector<SVGElement>(`svg.rdr-svg [data-nid="${id}"]`);
// a job's dim mark sits on its token group, the node's own on the node
const isDim = (e: Element | null) =>
  e?.closest('[data-dim]')?.getAttribute('data-dim') === 'true';
const dimmed = (c: HTMLElement) =>
  [...c.querySelectorAll('svg.rdr-svg [data-nid]')]
    .filter(isDim)
    .map((e) => e.getAttribute('data-nid'));

beforeEach(() => window.localStorage.clear());
afterEach(cleanup);

describe('the hover route', () => {
  it('lights a hovered job and its repository, and dims the rest; leaving clears it', () => {
    const { container } = show();
    const job = [...container.querySelectorAll('svg.rdr-svg [data-nid^="job:"]')].find(
      (e) => e.getAttribute('data-nid') && !e.closest('.rdr-done'),
    );
    const id = job?.getAttribute('data-nid') ?? '';
    expect(dimmed(container)).toHaveLength(0);
    fireEvent.pointerEnter(job as Element);
    const repo = buildOrbit(fixtureData()).jobs.find((j) => j.id === id)?.repoId ?? '';
    expect(isDim(node(container, repo))).toBe(false);
    expect(isDim(node(container, id))).toBe(false);
    expect(dimmed(container).length).toBeGreaterThan(0);
    fireEvent.pointerLeave(job as Element);
    expect(dimmed(container)).toHaveLength(0);
  });
  it('lights a hovered repository and every job of it, and dims jobs of other repositories', () => {
    const model = buildOrbit(fixtureData());
    const { container } = show();
    const repo = model.repos.find((r) => model.jobs.some((j) => j.repoId === r.id));
    const own = model.jobs.filter((j) => j.repoId === repo?.id && !j.running);
    const other = model.jobs.find((j) => j.repoId !== repo?.id && !j.running);
    const el = node(container, repo?.id ?? '');
    expect(el).not.toBeNull();
    fireEvent.pointerEnter(el as Element);
    for (const j of own) expect(isDim(node(container, j.id))).toBe(false);
    if (other) expect(isDim(node(container, other.id))).toBe(true);
    fireEvent.pointerLeave(el as Element);
    expect(dimmed(container)).toHaveLength(0);
  });
  it('lights a focused node like a hovered one, and a picked node keeps its route', () => {
    const { container } = show();
    const model = buildOrbit(fixtureData());
    const m = node(container, model.machines[0]?.id ?? '');
    fireEvent.focus(m as Element);
    expect(dimmed(container).length).toBeGreaterThan(0);
    fireEvent.blur(m as Element);
    expect(dimmed(container)).toHaveLength(0);
    fireEvent.click(m as Element);
    expect(dimmed(container).length).toBeGreaterThan(0);
  });
});

describe('the state bands', () => {
  it('names WAITING, RUNNING and DONE with their counts, outside in', () => {
    const { container } = show();
    const bands = [...container.querySelectorAll('svg.rdr-svg .rdr-band')];
    expect(bands.map((b) => b.getAttribute('data-band'))).toEqual([
      'waiting',
      'running',
      'done',
    ]);
    expect(bands[0]?.textContent).toMatch(/^Waiting\s*6/);
    expect(bands[1]?.textContent).toMatch(/^Running\s*3/);
    expect(bands[2]?.textContent).toMatch(/^Done\s*\d+/);
  });
  it('draws the six step rings of the waiting band and a legend for the done ring', () => {
    const { container } = show();
    expect(container.querySelectorAll('svg.rdr-svg .rdr-gate circle')).toHaveLength(6);
    expect(container.querySelector('.rdr-legend')?.textContent).toMatch(/Done ring/);
  });
});

describe('the motion switches', () => {
  const has = (c: HTMLElement, sel: string) =>
    c.querySelector(`svg.rdr-svg ${sel}`) !== null;
  it('draws no moving layer when no kind is on', () => {
    const { container } = show(NO_MOTION);
    expect(has(container, '.rdr-sweep')).toBe(false);
    expect(has(container, '.rdr-trail')).toBe(false);
    expect(has(container, '.rdr-arc')).toBe(false);
    expect(has(container, '.rdr-pulse')).toBe(false);
  });
  it('draws the sweep and the pulse only when their switch is on', () => {
    const sweep = show({ ...NO_MOTION, sweep: true });
    expect(
      has(sweep.container, '.rdr-sweep') || has(sweep.container, '.rdr-motion'),
    ).toBe(true);
    expect(has(sweep.container, '.rdr-pulse')).toBe(false);
    cleanup();
    const pulse = show({ ...NO_MOTION, pulse: true });
    expect(has(pulse.container, '.rdr-pulse')).toBe(true);
    expect(has(pulse.container, '.rdr-arc')).toBe(false);
  });
  it('draws progress rings only with the progress switch', () => {
    const off = show({ ...ALL_MOTION, progress: false });
    expect(has(off.container, '.rdr-arc')).toBe(false);
  });
});
