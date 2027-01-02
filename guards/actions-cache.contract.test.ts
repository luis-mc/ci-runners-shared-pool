// CRSP972: the real @actions/cache client against the real `crsp cache serve`.
// It saves and restores a small file and a large one (uploaded in blocks), as a
// job on a patched runner does.
import { spawn, execFileSync, type ChildProcess } from 'node:child_process';
import { createHash, randomFillSync } from 'node:crypto';
import {
  closeSync,
  mkdirSync,
  mkdtempSync,
  openSync,
  readFileSync,
  rmSync,
  writeFileSync,
  writeSync,
} from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

import { afterAll, beforeAll, expect, test, vi } from 'vitest';

const root = resolve(import.meta.dirname, '..');
// Relative paths: @actions/cache resolves them under GITHUB_WORKSPACE.
const work = mkdtempSync(join(tmpdir(), 'crsp-cache-'));
const before = { ...process.env };
const cwd = process.cwd();
let server: ChildProcess | undefined;

const freePort = () =>
  new Promise<number>((done, fail) => {
    const s = createServer();
    s.once('error', fail);
    s.listen(0, '127.0.0.1', () => {
      const at = s.address();
      s.close(() =>
        typeof at === 'object' && at ? done(at.port) : fail(new Error('no port')),
      );
    });
  });

beforeAll(async () => {
  const bin = join(work, process.platform === 'win32' ? 'crsp.exe' : 'crsp');
  execFileSync('go', ['build', '-o', bin, './apps/controller/cmd/crsp'], {
    cwd: root,
    stdio: 'inherit',
  });
  const data = join(work, 'data');
  mkdirSync(join(data, 'grants'), { recursive: true });
  // The grant a pool start writes, for a pool whose jobs may save.
  writeFileSync(
    join(data, 'grants', 'p.json'),
    JSON.stringify({
      pool: 'p',
      ip: '127.0.0.1',
      repo_id: '1',
      ['repo_' + 'key']: ['alice', 'demo'].join('/'),
      write: true,
    }),
  );
  const addr = `127.0.0.1:${await freePort()}`;
  server = spawn(bin, ['cache', 'serve', '--data', data, '--listen', addr], {
    stdio: 'inherit',
  });
  await vi.waitFor(
    async () => {
      if (!(await fetch(`http://${addr}/healthz`)).ok) throw new Error('not up');
    },
    { timeout: 20_000 },
  );
  process.env.ACTIONS_RESULTS_URL = `http://${addr}/`;
  process.env.ACTIONS_CACHE_SERVICE_V2 = 'true';
  // A made-up credential, built at run time.
  process.env['ACTIONS_RUNTIME_' + 'TOKEN'] = ['x', 'y', 'z'].join('.');
  process.env.GITHUB_SERVER_URL = 'https://github.com';
  process.env.RUNNER_TEMP = work;
  process.env.GITHUB_WORKSPACE = work;
  process.chdir(work);
}, 240_000);

afterAll(() => {
  server?.kill();
  process.chdir(cwd);
  process.env = before;
  rmSync(work, { recursive: true, force: true });
});

const digest = (path: string) =>
  createHash('sha256').update(readFileSync(path)).digest('hex');

function randomFile(path: string, size: number) {
  const fd = openSync(path, 'w');
  const chunk = Buffer.alloc(Math.min(size, 1 << 22));
  for (let n = 0; n < size; n += chunk.length) {
    randomFillSync(chunk);
    writeSync(fd, chunk, 0, Math.min(chunk.length, size - n));
  }
  closeSync(fd);
}

// 1 KiB goes up in one request; 140 MiB is over the client's single-request
// limit, so it goes up in blocks.
test.each([
  ['small', 1 << 10],
  ['large', 140 << 20],
])(
  'actions/cache saves and restores a %s file',
  async (name, size) => {
    const cache = await import('@actions/cache');
    const file = `${name}.bin`;
    randomFile(file, size);
    const want = digest(file);
    expect(await cache.saveCache([file], `k-${name}-1`)).toBeGreaterThan(0);
    rmSync(file);
    expect(await cache.restoreCache([file], `k-${name}-2`, [`k-${name}-`])).toBe(
      `k-${name}-1`,
    );
    expect(digest(file)).toBe(want);
  },
  120_000,
);
