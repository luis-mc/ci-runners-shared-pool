// LOOK56: the old addresses are gone, with no redirects. No source file of the console, the shared UI or the e2e
// specs may link to one. The one file that may name them is the table that turns an address the controller sends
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
  'apps/controller-console/src/screens/jobs/redirects.test.tsx',
]);

// A string that starts with an old address: /shared-pool, /repositories, /jobs, the old top-level lists, and the old
// children of /pool (Pool itself is the new execution section).
const OLD =
  /['"`](\/shared-pool|\/repositories|\/jobs|\/machines|\/runners|\/images|\/caches|\/pool\/(runners|images|size|machines\/))(?=[/?#'"`])/;

// The same addresses written in a regular expression (`\/jobs\/`) or in a query value (`%2Fjobs`).
const OLD_ESCAPED =
  /(?<!now)\\\/(shared-pool|repositories|jobs|machines|runners|images|caches)\\\/|(?<!setup)(?<!pool)(?<!analytics)%2F(shared-pool|repositories|jobs|machines|runners|images|caches|pool%2F(runners|images|size|machines%2F))/;

// LOOK176: the old children of Pool (the Overview, Live, Queue Analysis and Jobs tabs and their run and job pages) are gone
// too; the e2e specs follow in the join's patch and the shared UI's retired layout templates with their own task, so
// this guard reads the console only.
const OLD_POOL = /['"`](\/pool\/(live|queue|jobs|runs))(?=[/?#'"`$])/;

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
  it('no source file links to /shared-pool, /repositories, /jobs or an old Shared Pool address', () => {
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
  it('no console source links to /pool/live, /pool/queue, /pool/jobs or /pool/runs', () => {
    const hits: string[] = [];
    for (const file of files(join(root, 'apps/controller-console/src'))) {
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
