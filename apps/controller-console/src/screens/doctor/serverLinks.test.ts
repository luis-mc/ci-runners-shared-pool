import { describe, expect, it } from 'vitest';
import { consoleAddress } from './serverLinks';

describe('addresses the controller sends', () => {
  it.each([
    ['/machines/m9', '/setup/pool/machines/m9'],
    ['/runners', '/setup/pool/runners'],
    ['/pool/runners', '/setup/pool/runners'],
    ['/repositories/12', '/setup/repositories/12'],
    ['/caches', '/setup/shared/images'],
    ['/doctor', '/doctor'],
    ['/setup/machines/m1', '/setup/pool/machines/m1'],
    ['/setup/machines/add', '/setup/pool/machines/add'],
    ['/setup/runners/r-1', '/setup/pool/runners/r-1'],
    ['/setup/repos/o/r#needs', '/setup/repositories/o/r#needs'],
    ['/setup/images?tab=caches', '/setup/shared/images?tab=caches'],
    ['/setup/images/registry/budgets', '/setup/shared/registry/budgets'],
    ['/setup/sizes', '/setup/pool/sizes'],
    ['/setup/pool/machines/m1', '/setup/pool/machines/m1'],
    ['/setup/repositories/o/r', '/setup/repositories/o/r'],
  ])('%s opens %s', (from, to) => {
    expect(consoleAddress(from)).toBe(to);
  });
});
