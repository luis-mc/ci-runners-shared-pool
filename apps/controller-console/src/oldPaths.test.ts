// LOOK56, CRSP773: the old addresses redirect (`OldAddress.tsx`, table in `serverLinks.ts`), but no source file of the
// console, the shared UI or the e2e specs may link to one. The one file that may name them is the table that turns an address the controller sends
// (a Doctor fix) into the address of its screen today.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../../..');
const ALLOWED = new Set([
  'apps/controller-console/src/screens/doctor/serverLinks.ts',
  'apps/controller-console/src/screens/doctor/serverLinks.test.ts',
  'apps/controller-console/src/oldPaths.test.ts',
  // The not-found truth of the deleted addresses is asserted by name in these two.
  'apps/controller-console/src/screens/jobs/redirects.test.tsx',
  'e2e/tests/web-console/deep-link.spec.ts',
]);

// A string that starts with an old address: /shared-pool, the old top-level lists (/machines, /runners), and the old
// children of /pool. CRSP731: /repositories, /jobs, /pool/runners and /pool/machines/ are new addresses now (Pool
// Repositories and Jobs, Setup Runners and Machines), so they are no longer here.
const OLD =
  /['"`](\/shared-pool|\/machines|\/runners|\/images|\/caches|\/pool\/(images|size))(?=[/?#'"`])/;

// The same addresses written in a regular expression (`\/jobs\/`) or in a query value (`%2Fmachines`).
const OLD_ESCAPED =
  /(?<!now)\\\/(shared-pool|machines|runners|images|caches)\\\/|(?<!setup)(?<!pool)(?<!analytics)%2F(shared-pool|machines|runners|images|caches|pool%2F(images|size))/;

// LOOK176, LOOK350 (D550, D551): the old children of Pool (Live, Queue, Jobs and the run and job pages of Pool) and the
// old top-level lists of runs and jobs are deleted, with no redirect: an old address opens the not-found page. No source
// file names one. The current addresses (/, /repositories, /pool/timeline, /pool/board, /pool/history, /pool/radar,
// /pool/map, /runs/<run>, /runs/<run>/jobs/<job>, /runs/checks/<sha>) are not here.
const OLD_POOL =
  /['"`](\/pool\/(live|queue|jobs|runs)|\/jobs|\/runs\/history|\/repositories\/history|\/overview)(?=[/?#'"`$])/;

function files(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name === 'dist' || name.startsWith('.')) continue;
    const full = join(dir, name);
    if (statSync(full).isDirectory()) out.push(...files(full));
    else if (/\.(tsx?|mjs)$/.test(name)) out.push(full);
  }
  return out;
}

describe('old addresses', () => {
  it('no source file links to /shared-pool, /machines, /runners or an old Shared Pool address', () => {
    const roots = ['apps/controller-console/src', 'packages/ui/src', 'e2e'].map((d) =>
      join(root, d),
    );
    const hits: string[] = [];
    for (const file of roots.flatMap(files)) {
      const rel = relative(root, file).replaceAll('\\', '/');
      if (ALLOWED.has(rel)) continue;
      readFileSync(file, 'utf8')
        .split('\n')
        .forEach((line, i) => {
          if ((OLD.test(line) || OLD_ESCAPED.test(line)) && !line.includes('/api/'))
            hits.push(`${rel}:${i + 1}: ${line.trim()}`);
        });
    }
    expect(hits).toEqual([]);
  });
});

describe('old Pool addresses', () => {
  it('no source file names /pool/live, /pool/queue, /pool/jobs, /pool/runs, /jobs, /runs/history, /repositories/history or /overview', () => {
    const hits: string[] = [];
    const roots = ['apps/controller-console/src', 'packages/ui/src', 'e2e'].map((d) =>
      join(root, d),
    );
    for (const file of roots.flatMap(files)) {
      const rel = relative(root, file).replaceAll('\\', '/');
      if (ALLOWED.has(rel)) continue;
      readFileSync(file, 'utf8')
        .split('\n')
        .forEach((line, i) => {
          if (OLD_POOL.test(line) && !line.includes('/api/'))
            hits.push(`${rel}:${i + 1}: ${line.trim()}`);
        });
    }
    expect(hits).toEqual([]);
  });
});

// CRSP731 (RELEASE-129, owner decision D320): Setup moved under /pool and the reporting pages out of Pool > Now. Since
// CRSP773 the old addresses redirect, but no console source may link to /setup/<page> (the first-run entry /setup
// stays) or /pool/now. (LOOK350: /pool/history is the History page again.)
describe('addresses before the CRSP port', () => {
  const RETIRED =
    /['"`](\/setup\/(repos|repositories|machines|runners|pool|shared|images|sizes)|\/pool\/now)(?=[/?#'"`$])/;
  it('no console source links to /setup/<page> or /pool/now', () => {
    const hits: string[] = [];
    for (const file of files(join(root, 'apps/controller-console/src'))) {
      const rel = relative(root, file).replaceAll('\\', '/');
      if (ALLOWED.has(rel)) continue;
      readFileSync(file, 'utf8')
        .split('\n')
        .forEach((line, i) => {
          if (RETIRED.test(line) && !line.includes('/api/'))
            hits.push(`${rel}:${i + 1}: ${line.trim()}`);
        });
    }
    expect(hits).toEqual([]);
  });
});
