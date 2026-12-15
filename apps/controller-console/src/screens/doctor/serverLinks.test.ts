import { describe, expect, it } from 'vitest';
import { consoleAddress, openTarget } from './serverLinks';

describe('addresses the controller sends', () => {
  // CRSP731: the controller sends these as they are. A link in a new address is not changed.
  it.each([
    '/pool/machines/m9',
    '/pool/machines/m9?setup=deps',
    '/pool/machines/add',
    '/pool/runners',
    '/pool/runners/add',
    '/pool/runners/r_1',
    '/pool/repositories',
    '/pool/repositories/o/r#needs',
    '/pool/configuration',
    '/pool/shared',
    '/runs/42',
    '/runs/42/jobs/9',
    '/pool/timeline?show=jobs',
    '/pool/history',
    '/',
    '/doctor',
    '/settings/updates',
    '/notices',
  ])('%s is kept', (link) => {
    expect(consoleAddress(link)).toBe(link);
  });

  // A finding saved, or a notice sent, before CRSP731 names an address from before. The table turns it into today's.
  it.each([
    ['/machines/m9', '/pool/machines/m9'],
    ['/machines', '/pool/machines'],
    ['/runners', '/pool/runners'],
    ['/repositories/12', '/pool/repositories'],
    ['/caches', '/pool/configuration/images'],
    ['/setup/machines/m1', '/pool/machines/m1'],
    ['/setup/machines/add', '/pool/machines/add'],
    ['/setup/runners/r-1', '/pool/runners/r-1'],
    ['/setup/repos/o/r#needs', '/pool/repositories/o/r#needs'],
    ['/setup/images?tab=caches', '/pool/configuration/images?tab=caches'],
    ['/setup/images/registry/budgets', '/pool/configuration/images'],
    ['/setup/sizes', '/pool/configuration/sizes'],
    ['/setup/pool', '/pool/configuration'],
    ['/setup/pool/machines/m1', '/pool/machines/m1'],
    ['/setup/pool/runners/r-1', '/pool/runners/r-1'],
    ['/setup/repositories/o/r', '/pool/repositories/o/r'],
    ['/pool/now/runs/42', '/runs/42'],
    // LOOK350: the old job and history pages are gone with no redirect; what was under Pool > Now opens the overview.
    ['/pool/now/jobs/9?line=3:12', '/?line=3:12'],
  ])('old %s opens %s', (from, to) => {
    expect(consoleAddress(from)).toBe(to);
  });

  it('the Open link of a finding without a fix link goes to the Setup page of its area', () => {
    expect(openTarget({ check: 'machine.disk', fix: {} })).toBe('/pool/machines');
    expect(openTarget({ check: 'runner.hooks', fix: {} })).toBe('/pool/runners');
    expect(openTarget({ check: 'repo.labels', fix: {} })).toBe('/pool/repositories');
    expect(
      openTarget({ check: 'machine.disk', fix: { link: '/pool/machines/m1' } }),
    ).toBe('/pool/machines/m1');
  });
});
