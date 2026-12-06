// CRSP511: where a page is (`FrameProps.place`), the data a layout's place bar and breadcrumb read.
import { describe, expect, it } from 'vitest';
import { placeOf } from './Shell';

describe('placeOf', () => {
  it('is the area alone on an area page', () => {
    expect(placeOf('/')).toEqual({ trail: [{ label: 'Now' }], path: '/' });
    expect(placeOf('/pool')).toEqual({ trail: [{ label: 'Now' }], path: '/pool' });
  });
  it('links each step up and names the tab in words', () => {
    expect(placeOf('/setup/machines/add')).toEqual({
      trail: [
        { label: 'Setup', to: '/setup' },
        { label: 'Machines', to: '/setup/machines' },
        { label: 'add' },
      ],
      path: '/setup/machines/add',
    });
  });
  it('keeps a name deeper down as it is', () => {
    expect(placeOf('/setup/repos/octo/app').trail.map((s) => s.label)).toEqual([
      'Setup',
      'Repos',
      'octo',
      'app',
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
      parent === '/setup/machines' && seg === 'm-linux-2' ? 'build-linux-02' : undefined;
    expect(placeOf('/setup/machines/m-linux-2', name)).toEqual({
      trail: [
        { label: 'Setup', to: '/setup' },
        { label: 'Machines', to: '/setup/machines' },
        { label: 'build-linux-02' },
      ],
      path: '/setup/machines/m-linux-2',
    });
    expect(placeOf('/setup/machines/m-9', name).trail[2]).toEqual({ label: 'm-9' });
  });
});
