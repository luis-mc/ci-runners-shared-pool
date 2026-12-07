// CRSP511, CRSP724: where a page is (`FrameProps.place`), the data a layout's place bar and breadcrumb read.
import { describe, expect, it } from 'vitest';
import { placeOf } from './Shell';

const labels = (p: string, name?: (s: string, parent: string) => string | undefined) =>
  placeOf(p, name).trail.map((s) => s.label);

describe('placeOf', () => {
  it('is the area alone on an area page', () => {
    expect(placeOf('/')).toEqual({ trail: [{ label: 'CRSP' }], path: '/' });
    expect(placeOf('/overview').trail).toEqual([{ label: 'CRSP' }]);
  });
  it('names the area then its page', () => {
    expect(placeOf('/runs')).toEqual({
      trail: [{ label: 'Pool', to: '/repositories' }, { label: 'Runs' }],
      path: '/runs',
    });
    expect(labels('/pool/configuration')).toEqual(['Setup', 'Pool configuration']);
  });
  it('links each step up and keeps a name deeper down as it is', () => {
    expect(placeOf('/runs/100').trail).toEqual([
      { label: 'Pool', to: '/repositories' },
      { label: 'Runs', to: '/runs' },
      { label: 'Run 100' },
    ]);
    expect(labels('/jobs/7')).toEqual(['Pool', 'Jobs', 'Job 7']);
    expect(labels('/pool/repositories/octo/app')).toEqual([
      'Setup',
      'Repositories',
      'octo/app',
    ]);
  });
  it('turns a dashed tab into words', () => {
    expect(placeOf('/analytics/queue-analysis').trail[1]).toEqual({
      label: 'Queue analysis',
    });
  });
  it('has no trail outside the areas', () => {
    expect(placeOf('/no/such/page')).toEqual({ trail: [], path: '/no/such/page' });
  });
  it('names a machine by its name when the shell knows it, and keeps the id in the address', () => {
    const name = (seg: string, parent: string) =>
      parent === '/pool/machines' && seg === 'm-linux-2' ? 'build-linux-02' : undefined;
    expect(labels('/pool/machines/m-linux-2', name)).toEqual([
      'Setup',
      'Machines',
      'build-linux-02',
    ]);
    expect(labels('/pool/machines/m-9', name)).toEqual(['Setup', 'Machines', 'm-9']);
  });
  it('leaves out words that only group pages and names the verb pages', () => {
    expect(labels('/runs/checks/abc123')).toEqual(['Pool', 'Runs', 'Checks of abc123']);
    expect(labels('/analytics/finding/f1/change')).toEqual([
      'Analytics',
      'f1',
      'Review the change',
    ]);
    expect(labels('/pool/machines/m1/restart')).toEqual([
      'Setup',
      'Machines',
      'm1',
      'Restart the service',
    ]);
  });
});
