// LOOK218 (owner decision D346, 07 Dec): one Images page. The stored images (registry217) and their builds
// (services217data) are read here, once, so the Images page, its status line, Setup > Shared services and the Setup
// overview say the same thing about the same image. An image version's row carries the build of its image: the last
// build, the one running now, or the one that failed. Demo data only.
import { usedGb, type RegImage, type RegStore } from './registry217';
import { cacheUsedGb, stepNow, type Build, type SvcStore } from './services217data';

export type BuildNow =
  | { kind: 'running'; build: Build; step: number; of: number }
  | { kind: 'failed'; build: Build }
  | { kind: 'done'; build: Build };

/** The image version a build makes: the newest version of that name and system (not superseded, not waiting). */
export function isHead(i: RegImage, images: readonly RegImage[]): boolean {
  if (i.state === 'superseded' || i.updateBy) return false;
  return (
    images.find(
      (x) =>
        x.name === i.name && x.arch === i.arch && x.state !== 'superseded' && !x.updateBy,
    ) === i
  );
}

/** The build of an image: the one running now, else the latest one (the list is newest first). */
export function buildOf(i: RegImage, v: SvcStore, t: number): BuildNow | null {
  const mine = v.builds.filter((b) => b.image === i.name && b.arch === i.arch);
  const run = mine.find((b) => b.state === 'running');
  if (run) {
    const s = stepNow(run, t);
    return { kind: 'running', build: run, step: s.step, of: run.of };
  }
  const last = mine[0];
  if (!last) return null;
  return last.state === 'failed'
    ? { kind: 'failed', build: last }
    : { kind: 'done', build: last };
}

export interface ImageRow extends RegImage {
  /** The build shown on this row: only the head version of an image carries it. */
  build: BuildNow | null;
}

export function imageRows(r: RegStore, v: SvcStore, t: number): ImageRow[] {
  return r.images.map((i) => ({
    ...i,
    build: isHead(i, r.images) ? buildOf(i, v, t) : null,
  }));
}

/** An image is up to date when its head version has no failed build, no build running and no update waiting. */
export function upToDate(rows: readonly ImageRow[]): { ok: number; all: number } {
  const heads = rows.filter((x) => isHead(x, rows));
  const waiting = new Set(
    rows.filter((x) => x.updateBy).map((x) => `${x.name} ${x.arch}`),
  );
  const ok = heads.filter(
    (x) => !x.build || (x.build.kind === 'done' && !waiting.has(`${x.name} ${x.arch}`)),
  ).length;
  return { ok, all: heads.length };
}

export interface ImagesSummary {
  ok: number;
  all: number;
  regUsed: number;
  regBudget: number;
  cacheUsed: number;
  cacheBudget: number;
  running: { image: string; step: number; of: number } | null;
  failed: number;
  waiting: number;
}

/** The figures every place that speaks of images shows: the page's status line and the Shared services row. */
export function imagesSummary(r: RegStore, v: SvcStore, t: number): ImagesSummary {
  const rows = imageRows(r, v, t);
  const run = rows.map((x) => x.build).find((b) => b?.kind === 'running');
  return {
    ...upToDate(rows),
    regUsed: usedGb(r, 'standard') + usedGb(r, 'custom'),
    regBudget: r.settings.stdBudget + r.settings.customBudget,
    cacheUsed: cacheUsedGb(v),
    cacheBudget: v.cacheBudget,
    running:
      run?.kind === 'running'
        ? { image: shortName(run.build.image), step: run.step, of: run.of }
        : null,
    failed: rows.filter((x) => x.build?.kind === 'failed').length,
    waiting: rows.filter((x) => x.updateBy).length,
  };
}

/** `crsp/custom/luis-mc-moobable/node22` -> `moobable/node22`; `crsp/std/linux-base` -> `linux-base`. */
export const shortName = (name: string) =>
  name.replace(/^crsp\/std\//, '').replace(/^crsp\/custom\/[^-]+-[^-]+-/, '');

export const gb = (n: number) => `${n.toFixed(1)} GB`;
