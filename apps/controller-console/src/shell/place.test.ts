// CRSP511: where a page is (`FrameProps.place`), the data a layout's place bar and breadcrumb read.
import { describe, expect, it } from 'vitest';
import { placeOf } from './Shell';

describe('placeOf', () => {
  it('is the area alone on an area page', () => {
    expect(placeOf('/')).toEqual({ trail: [{ label: 'Now' }], path: '/' });
    expect(placeOf('/pool')).toEqual({ trail: [{ label: 'Now' }], path: '/pool' });
  });
  it('links each step up and names the tab in words', () => {
    expect(placeOf('/setup/pool/machines/add')).toEqual({
      trail: [
        { label: 'Setup', to: '/setup' },
        { label: 'Pool', to: '/setup/pool' },
        { label: 'add' },
      ],
      path: '/setup/pool/machines/add',
    });
  });
  it('keeps a name deeper down as it is', () => {
    expect(placeOf('/setup/repositories/octo/app').trail.map((s) => s.label)).toEqual([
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
      parent === '/setup/pool/machines' && seg === 'm-linux-2'
        ? 'build-linux-02'
        : undefined;
    expect(placeOf('/setup/pool/machines/m-linux-2', name)).toEqual({
      trail: [
        { label: 'Setup', to: '/setup' },
        { label: 'Pool', to: '/setup/pool' },
        { label: 'build-linux-02' },
      ],
      path: '/setup/pool/machines/m-linux-2',
    });
    expect(placeOf('/setup/pool/machines/m-9', name).trail[2]).toEqual({ label: 'm-9' });
  });
  it('says a page named as its area once, and leaves out words that only group pages', () => {
    expect(placeOf('/pool/now').trail).toEqual([{ label: 'Now' }]);
    expect(placeOf('/pool/now/runs/100').trail).toEqual([
      { label: 'Now', to: '/pool/now' },
      { label: 'Run 100' },
    ]);
    expect(placeOf('/pool/now/jobs/7').trail.map((s) => s.label)).toEqual([
      'Now',
      'Job 7',
    ]);
    expect(placeOf('/analytics/finding/f1/change').trail.map((s) => s.label)).toEqual([
      'Analytics',
      'f1',
      'Review the change',
    ]);
    expect(placeOf('/setup/pool/machines/m1/restart').trail.map((s) => s.label)).toEqual([
      'Setup',
      'Pool',
      'm1',
      'Restart the service',
    ]);
  });
});
