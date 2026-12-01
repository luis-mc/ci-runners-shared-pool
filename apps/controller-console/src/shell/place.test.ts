// CRSP511: where a page is (`FrameProps.place`), the data a layout's place bar and breadcrumb read.
import { describe, expect, it } from 'vitest';
import { placeOf } from './Shell';

describe('placeOf', () => {
  it('is the area alone on an area page', () => {
    expect(placeOf('/')).toEqual({ trail: [{ label: 'Overview' }], path: '/' });
    expect(placeOf('/pool')).toEqual({ trail: [{ label: 'Pool' }], path: '/pool' });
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
    expect(placeOf('/setup/pool/octo/app').trail.map((s) => s.label)).toEqual([
      'Setup',
      'Pool',
      'octo',
      'app',
    ]);
  });
  it('turns a dashed tab into words', () => {
    expect(placeOf('/pool/queue-analysis').trail[1]).toEqual({ label: 'Queue analysis' });
  });
  it('has no trail outside the areas', () => {
    expect(placeOf('/no/such/page')).toEqual({ trail: [], path: '/no/such/page' });
  });
});
