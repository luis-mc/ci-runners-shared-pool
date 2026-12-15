// CRSP511, CRSP724: where a page is (`FrameProps.place`), the data a layout's place bar and breadcrumb read.
import { describe, expect, it } from 'vitest';
import { placeOf } from './Shell';

const labels = (p: string, name?: (s: string, parent: string) => string | undefined) =>
  placeOf(p, name).trail.map((s) => s.label);

describe('placeOf', () => {
  it('has no trail on the top page of an area or a tab of it (LOOK238)', () => {
    for (const p of [
      '/',
      '/repositories',
      '/pool/timeline',
      '/pool/board',
      '/pool/history',
      '/pool/radar',
      '/pool/map',
      '/pool',
      '/pool/repositories',
      '/pool/configuration',
      '/pool/configuration/sizes',
      '/pool/machines',
      '/pool/machines/defaults',
      '/pool/machines/issues',
      '/pool/runners',
      '/pool/runners/issues',
      '/pool/configuration/github',
      '/pool/configuration/images',
      '/pool/configuration/cloud',
      '/doctor',
      '/analytics',
      '/analytics/suggestions',
      '/analytics/savings',
      '/analytics/compare',
      '/analytics/charts',
      '/analytics/elsewhere',
      '/analytics/failures',
      '/analytics/legacy',
      '/settings',
      '/settings/updates',
      '/settings/audit',
      '/help',
      '/help/what',
    ])
      expect(placeOf(p), p).toEqual({ trail: [], path: p });
  });
  it('names the area then its page on a page below a top page', () => {
    expect(placeOf('/runs/100').trail[0]).toEqual({ label: 'Pool', to: '/repositories' });
    expect(labels('/pool/configuration/github/rename')).toEqual([
      'Setup',
      'Pool configuration',
      'github',
      'rename',
    ]);
  });
  it('links each step up and keeps a name deeper down as it is', () => {
    expect(placeOf('/runs/100').trail).toEqual([
      { label: 'Pool', to: '/repositories' },
      { label: 'Timeline', to: '/pool/timeline' },
      { label: 'Run 100' },
    ]);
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
    expect(labels('/runs/checks/abc123')).toEqual([
      'Pool',
      'Timeline',
      'Checks of abc123',
    ]);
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
