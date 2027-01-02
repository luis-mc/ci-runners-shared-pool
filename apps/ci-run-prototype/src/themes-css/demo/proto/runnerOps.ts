// LOOK393 (owner D714, D716): the fake controller side of Pause, Resume and Change size of a runner. Pause and Resume flip the
// state at once; Change size starts a drain that ends in a few seconds with the runner at its new size (runnerState.ts).
// None of these paths for the size is in the contract yet; the console reaches it through an untyped view of the client.
import type { Mock } from '../fixtures';
import { apiRunner, runnerByApiId } from './build';
import { protoClock } from './clock';
import { setPaused, startResize, sizeOfRunner, type SizeName } from './runnerState';

type P = Record<string, string>;
const notFound = { status: 404, error: { code: 'not_found', message: 'No such runner' } };
const SIZES: readonly string[] = ['small', 'medium', 'large'];

export function installRunnerOps(mock: Mock): void {
  const find = (p: P) => runnerByApiId(decodeURIComponent(p.id ?? ''));
  mock
    .on('POST', '/api/v1/runners/:id/pause', (_c: unknown, p: P) => {
      const r = find(p);
      if (!r) return notFound;
      setPaused(r.name, true);
      return apiRunner(r, protoClock.t);
    })
    .on('POST', '/api/v1/runners/:id/resume', (_c: unknown, p: P) => {
      const r = find(p);
      if (!r) return notFound;
      setPaused(r.name, false);
      return apiRunner(r, protoClock.t);
    })
    .on('POST', '/api/v1/runners/:id/size', (c: { body?: { size?: string } }, p: P) => {
      const r = find(p);
      if (!r) return notFound;
      const to = c.body?.size ?? '';
      if (!SIZES.includes(to))
        return {
          status: 422,
          error: { code: 'invalid', message: 'Size is small, medium or large.' },
        };
      const now = sizeOfRunner(r.name, 'medium');
      startResize(r.name, to as SizeName, now);
      return apiRunner(r, protoClock.t);
    });
}
