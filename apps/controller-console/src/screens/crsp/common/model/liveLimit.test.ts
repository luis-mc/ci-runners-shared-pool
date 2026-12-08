// CRSP759: the CRSP overview asked runs and jobs with limit 200 while the API takes at most 100, so the
// Repositories, Runs now and Jobs now panes said "Could not load" on a real controller. Mocked e2e never saw it.
// The page size must stay within the contract's maximum for /api/v1/runs and /api/v1/jobs.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { LIVE_LIMIT } from './hooks';

function findContract(): string {
  let dir = process.cwd();
  for (;;) {
    const f = resolve(dir, 'packages/contract/openapi.yaml');
    if (existsSync(f)) return f;
    const up = dirname(dir);
    if (up === dir) throw new Error('packages/contract/openapi.yaml not found');
    dir = up;
  }
}
const yaml = readFileSync(findContract(), 'utf8');

/** The `maximum:` of the components parameter `name`. */
function paramMaximum(name: string): number {
  const at = yaml.indexOf(`\n    ${name}:\n`);
  expect(at, `parameter ${name}`).toBeGreaterThan(0);
  const m = /maximum:\s*(\d+)/.exec(yaml.slice(at, at + 600));
  expect(m, `maximum of ${name}`).not.toBeNull();
  return Number(m![1]);
}

/** The limit parameter a path's GET uses: the components ref name. */
function limitRefOf(path: string): string {
  const at = yaml.indexOf(`\n  ${path}:\n`);
  expect(at, path).toBeGreaterThan(0);
  const next = yaml.indexOf('\n  /api/', at + 5);
  const block = yaml.slice(at, next < 0 ? undefined : next);
  const m = /#\/components\/parameters\/(\w*Limit)'/.exec(block);
  expect(m, `limit parameter of ${path}`).not.toBeNull();
  return m![1]!;
}

describe('live list page size (CRSP759)', () => {
  it.each(['/api/v1/runs', '/api/v1/jobs'])('stays within the maximum of %s', (path) => {
    expect(LIVE_LIMIT).toBeGreaterThanOrEqual(1);
    expect(LIVE_LIMIT).toBeLessThanOrEqual(paramMaximum(limitRefOf(path)));
  });
});
