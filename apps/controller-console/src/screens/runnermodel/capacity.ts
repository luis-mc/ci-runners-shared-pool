// LOOK463 (owner D823): what the runners of a machine need of its share, and the combinations that could run at once. Pure functions of the
// proposal lines, the person's draft and the share, so the verdict and the table follow every change at once and the controller (the demo's
// fake one) holds no copy. Persistent runners reserve their size when they all run a job; a per-job runner (a container, a VM) takes the size
// the job needed before (Job sizes, "learned"), as many as fit in what is left of the share. A system with no learned size is never guessed.
import { PROPOSAL_WORDS as W, SYSTEM_WORD, type SizeName, type System } from './words';

export interface Budget {
  cpus: number;
  memory_gb: number;
}

/** What the person set for one line. `count` of a per-job line is how many may run at once (0 is Off); `cap` is "Never bigger than" ('' = no limit). */
export interface DraftLine {
  count: number;
  size: SizeName;
  cap: SizeName | '';
  /** LOOK511: the Linux container line only: the switch, and the limit (null: Automatic). They go to the controller as they are. */
  enabled?: boolean;
  max_at_once?: number | null;
}
export type Draft = Record<string, DraftLine>;

export interface LineIn {
  id: string;
  system: System;
  kind: 'persistent' | 'ephemeral';
  available: boolean;
  max: number;
}

/** What crsp learned about the jobs (the Job sizes tab): the classes of Linux jobs, and the typical job of each system. */
export interface LearnedData {
  classes: { id: 'light' | 'normal' | 'heavy'; cpus: number; gb: number }[];
  typical: Partial<Record<System, { cpus: number; gb: number }>>;
}

export const HOLD: Record<SizeName, { cpus: number; gb: number; name: string }> = {
  small: { cpus: 2, gb: 4, name: 'Small' },
  medium: { cpus: 4, gb: 8, name: 'Medium' },
  large: { cpus: 8, gb: 16, name: 'Large' },
};
export const SIZES: readonly SizeName[] = ['small', 'medium', 'large'];

/** Why a size is not offered, or undefined: it needs more than the share holds. */
export function sizeReason(size: SizeName, b: Budget): string | undefined {
  const h = HOLD[size];
  if (h.cpus > b.cpus) return W.sizeNeedsCpus(h.name, h.cpus, b.cpus);
  if (h.gb > b.memory_gb) return W.sizeNeedsGb(h.name, h.gb, b.memory_gb);
  return undefined;
}

/** The most persistent runners the share holds, the same for every row: as many Small ones as fit, at least 1, at most the line's own limit. */
export function countLimit(line: LineIn, b: Budget): number {
  // LOOK508: a per-job line is how many may run at once: as many typical jobs (a Windows VM job 4 CPUs and 8 GB, any other 2 and 4) as the share holds.
  if (line.kind === 'ephemeral') {
    const h = line.system === 'windows' ? { cpus: 4, gb: 8 } : { cpus: 2, gb: 4 };
    return Math.max(
      1,
      Math.min(line.max, Math.floor(b.cpus / h.cpus), Math.floor(b.memory_gb / h.gb)),
    );
  }
  const fit = Math.min(
    Math.floor(b.cpus / HOLD.small.cpus),
    Math.floor(b.memory_gb / HOLD.small.gb),
  );
  return Math.max(1, Math.min(line.max, fit));
}

/** LOOK498: the most runners of the chosen size the share holds, also for the typical job of the system when jobs were learned. */
export function runnersThatFit(
  line: LineIn,
  size: SizeName,
  b: Budget,
  typical?: { cpus: number; gb: number },
): number {
  const h = HOLD[size];
  let n = Math.min(Math.floor(b.cpus / h.cpus), Math.floor(b.memory_gb / h.gb));
  if (typical && typical.cpus > 0 && typical.gb > 0)
    n = Math.min(
      n,
      Math.floor(b.cpus / typical.cpus),
      Math.floor(b.memory_gb / typical.gb),
    );
  return Math.max(0, Math.min(line.max, n));
}

const onLines = (lines: readonly LineIn[], d: Draft) =>
  lines.filter((l) => l.available && (d[l.id]?.count ?? 0) > 0);

/** What the persistent runners hold when every one has a job. */
export function need(lines: readonly LineIn[], d: Draft): { cpus: number; gb: number } {
  return onLines(lines, d)
    .filter((l) => l.kind === 'persistent')
    .reduce(
      (a, l) => {
        const x = d[l.id]!;
        return {
          cpus: a.cpus + x.count * HOLD[x.size].cpus,
          gb: a.gb + x.count * HOLD[x.size].gb,
        };
      },
      { cpus: 0, gb: 0 },
    );
}

export interface Verdict {
  ok: boolean;
  word: string;
  text: string;
  /** The words of the link that raises the share (a warning only). */
  action?: string;
}

/** `peak` is the fullest row of the table of combinations: the verdict and the table say the same number (LOOK463). */
export function verdictOf(
  lines: readonly LineIn[],
  d: Draft,
  b: Budget,
  peak?: { cpus: number; gb: number },
): Verdict {
  const n = need(lines, d);
  const overCpus = Math.max(0, n.cpus - b.cpus);
  const overGb = Math.max(0, n.gb - b.memory_gb);
  if (overCpus === 0 && overGb === 0)
    return {
      ok: true,
      word: W.verdictOkWord,
      text: W.verdictOk(peak?.cpus ?? n.cpus, b.cpus, peak?.gb ?? n.gb, b.memory_gb),
    };
  return {
    ok: false,
    word: W.verdictOverWord,
    text: W.verdictOver(overCpus, overGb),
    action: W.verdictAction,
  };
}

/** The smallest size that holds a typical job, or the largest when none does. */
export function sizeFor(typical: { cpus: number; gb: number } | undefined): SizeName {
  if (!typical) return 'medium';
  return (
    SIZES.find((s) => HOLD[s].cpus >= typical.cpus && HOLD[s].gb >= typical.gb) ?? 'large'
  );
}

/** The words that say where the numbers come from, and which system has no learned size yet. */
export function learnedLine(
  lines: readonly LineIn[],
  d: Draft,
  learned: LearnedData,
): { known: string; missing: string[] } {
  const order: System[] = ['linux', 'windows', 'macos'];
  const systems = order.filter((s) => onLines(lines, d).some((l) => l.system === s));
  const known = systems.filter((s) => learned.typical[s]);
  const missing = systems
    .filter((s) => !learned.typical[s])
    .map((s) => W.learnedNone(SYSTEM_WORD[s]));
  return {
    known: known.length
      ? W.learnedFrom(
          known.map((s) => ({
            system: SYSTEM_WORD[s],
            cpus: learned.typical[s]!.cpus,
            gb: learned.typical[s]!.gb,
          })),
        )
      : '',
    missing,
  };
}

/** Where the learned sizes and the chosen sizes disagree, in plain words: a size that cannot hold the typical job, and how many runners of the typical job the share holds. */
export function fitNotes(
  lines: readonly LineIn[],
  d: Draft,
  learned: LearnedData,
  b: Budget,
): string[] {
  const out: string[] = [];
  for (const l of onLines(lines, d).filter((x) => x.kind === 'persistent')) {
    const t = learned.typical[l.system];
    if (!t) continue;
    const x = d[l.id]!;
    const h = HOLD[x.size];
    if (h.cpus < t.cpus || h.gb < t.gb) {
      out.push(W.jobTooBig(SYSTEM_WORD[l.system], t.cpus, t.gb, h.name, h.cpus, h.gb));
      continue;
    }
    const holds = Math.min(Math.floor(b.cpus / t.cpus), Math.floor(b.memory_gb / t.gb));
    if (holds < l.max)
      out.push(W.jobShareHolds(SYSTEM_WORD[l.system], t.cpus, b.cpus, holds));
  }
  return out;
}

export interface SimRow {
  key: string;
  text: string;
  cpus: number;
  gb: number;
}

const cpusWord = (n: number) => `${n} ${n === 1 ? 'CPU' : 'CPUs'}`;

/** The combinations of runners that could run at once within the share, at most `limit` rows, the fullest first. */
export function simulate(
  lines: readonly LineIn[],
  d: Draft,
  learned: LearnedData,
  b: Budget,
  limit = 6,
): SimRow[] {
  const on = onLines(lines, d);
  // Nothing is on: no combination to show (the table and the "At most ... at once" line would be empty words).
  if (on.length === 0) return [];
  const linux = on.find((l) => l.id === 'linux-container' && learned.classes.length > 0);
  // A Linux job has the size crsp learned for it (the typical one), no bigger than "Never bigger than"; the largest learned job is a row of its own.
  const lt = learned.typical.linux ?? { cpus: 2, gb: 4 };
  const capHold =
    linux && d[linux.id]!.cap ? HOLD[d[linux.id]!.cap as SizeName] : undefined;
  const allowed = [...learned.classes]
    .filter((c) => !capHold || (c.cpus <= capHold.cpus && c.gb <= capHold.gb))
    .sort((x, y) => y.cpus - x.cpus);
  const typicalClass =
    allowed.find((c) => c.cpus <= lt.cpus && c.gb <= lt.gb) ??
    allowed[allowed.length - 1];
  const largestClass = allowed[0];
  // Counted one by one: persistent runners at their count, a VM per job as many as the share holds at the learned size of its system.
  const kinds = on
    .filter((l) => l.id !== 'linux-container')
    .flatMap((l) => {
      const x = d[l.id]!;
      const typical = learned.typical[l.system];
      if (l.kind !== 'persistent' && !typical) return [];
      const hold = l.kind === 'persistent' ? HOLD[x.size] : typical!;
      const most =
        l.kind === 'persistent'
          ? x.count
          : Math.max(
              1,
              Math.min(
                x.count,
                l.max,
                Math.floor(b.cpus / hold.cpus),
                Math.floor(b.memory_gb / hold.gb),
              ),
            );
      return [
        {
          most,
          hold,
          label: (n: number) =>
            n === 0
              ? W.simNone(SYSTEM_WORD[l.system])
              : l.kind === 'persistent'
                ? W.simKind(n, SYSTEM_WORD[l.system], HOLD[x.size].name)
                : W.simVm(n, SYSTEM_WORD[l.system]),
        },
      ];
    });
  // From everything busy down to nothing busy: the first kind goes down first, the others stay.
  const vectors: number[][] = [];
  let v = kinds.map((k) => k.most);
  for (let guard = 0; guard < 200; guard++) {
    vectors.push([...v]);
    const i = v.findIndex((n) => n > 0);
    if (i < 0) break;
    v = v.map((n, j) => (j === i ? n - 1 : n));
  }
  const used = (vec: number[]) =>
    vec.reduce(
      (a, n, i) => ({
        cpus: a.cpus + n * kinds[i]!.hold.cpus,
        gb: a.gb + n * kinds[i]!.hold.gb,
      }),
      { cpus: 0, gb: 0 },
    );
  let picked = vectors.filter((vec) => {
    const u = used(vec);
    return u.cpus <= b.cpus && u.gb <= b.memory_gb;
  });
  // Only mixes that say something: the busiest one, and (with Linux jobs on) what each other system gives up for them.
  if (!linux) picked = picked.slice(0, 1);
  if (picked.length > limit - 1) {
    limit = limit - 1;
    const last = picked.length - 1;
    const idx = new Set<number>([0, last]);
    for (let i = 1; idx.size < limit; i++) idx.add(Math.round((i * last) / (limit - 1)));
    picked = [...idx].sort((p, q) => p - q).map((i) => picked[i]!);
  }
  const build = (
    vec: number[],
    row: number,
    c: { cpus: number; gb: number } | undefined,
  ): SimRow => {
    const u = used(vec);
    const room = { cpus: b.cpus - u.cpus, gb: b.memory_gb - u.gb };
    const parts = vec.map((n, i) => kinds[i]!.label(n));
    let cpus = u.cpus;
    let gb = u.gb;
    if (linux) {
      const n = c
        ? Math.min(
            d[linux.id]!.count,
            linux.max,
            Math.floor(room.cpus / c.cpus),
            Math.floor(room.gb / c.gb),
          )
        : 0;
      parts.push(c && n > 0 ? W.simLinux(n, cpusWord(c.cpus)) : W.simNoLinux);
      if (c && n > 0) {
        cpus += n * c.cpus;
        gb += n * c.gb;
      }
    }
    return { key: `${row}:${vec.join('-')}`, text: parts.join(' + '), cpus, gb };
  };
  const rows = picked.map((vec, row) => build(vec, row, typicalClass));
  // The largest job that still fits, with the least of the others (it needs the room).
  if (linux && largestClass && largestClass !== typicalClass)
    rows.push(build(picked[picked.length - 1] ?? kinds.map(() => 0), 99, largestClass));
  return rows.filter((r, i, all) => all.findIndex((q) => q.text === r.text) === i);
}
