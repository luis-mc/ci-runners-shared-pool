// The plant alphabet of Greenhouse (layout-local): a plant drawn in characters, 5 wide and up to 5 rows high, bottom
// aligned on the ground line. Growth is data: the stem height is the job's progress, never decoration. The picture
// has no words; the tag beside it (a shared part) says the real state. `aria-hidden` always.
export type PlantKind =
  | 'free'
  | 'idle'
  | 'starting'
  | 'running'
  | 'success'
  | 'failure'
  | 'timed_out'
  | 'cancelled'
  | 'lost'
  | 'offline'
  | 'seed'
  | 'reserved';

export type Tint = 'ok' | 'info' | 'problem' | 'dim' | 'seed' | 'stem' | 'quiet';
export interface PlantRow {
  readonly t: string;
  readonly c: Tint;
}

/** Stem rows from progress: 0 to 24 one, 25 to 49 two, 50 to 74 three, 75 and up four. */
export function stemRows(progress: number | null): number {
  return Math.min(4, Math.floor(Math.max(0, progress ?? 0) / 25) + 1);
}

function mid(s: string): string {
  const pad = 5 - s.length;
  const left = Math.floor(pad / 2);
  return ' '.repeat(left) + s + ' '.repeat(pad - left);
}

function stems(n: number): PlantRow[] {
  return Array.from({ length: n }, () => ({ t: mid('│'), c: 'stem' as const }));
}

/** The rows of a plant, top first. */
export function plantRows(kind: PlantKind, progress: number | null = null): PlantRow[] {
  switch (kind) {
    case 'free':
      return [{ t: mid('◡'), c: 'quiet' }];
    case 'idle':
      return [{ t: mid('·'), c: 'quiet' }];
    case 'offline':
      return [{ t: mid('×'), c: 'quiet' }];
    case 'starting':
      return [
        { t: mid(','), c: 'ok' },
        { t: mid('╵'), c: 'stem' },
      ];
    case 'running':
      return [{ t: mid('\\│/'), c: 'ok' }, ...stems(stemRows(progress))];
    case 'success':
      return [{ t: mid('✿'), c: 'info' }, ...stems(4)];
    case 'failure':
      return [
        { t: mid('✗'), c: 'problem' },
        { t: mid('│/'), c: 'stem' },
        { t: mid('_│'), c: 'stem' },
        { t: mid('│'), c: 'stem' },
      ];
    case 'timed_out':
      return [{ t: mid('◷'), c: 'problem' }, ...stems(4)];
    case 'cancelled':
      return [
        { t: mid('⊘'), c: 'dim' },
        { t: mid('╵'), c: 'stem' },
      ];
    case 'lost':
      return [
        { t: mid('?'), c: 'dim' },
        { t: mid('╵'), c: 'stem' },
      ];
    case 'seed':
      return [{ t: mid('•'), c: 'seed' }];
    case 'reserved':
      return [{ t: mid('◉'), c: 'seed' }];
  }
}

/** The job states the console shows, as the plant that draws each. */
export type PlantJobState =
  | 'queued'
  | 'reserved'
  | 'starting'
  | 'running'
  | 'succeeded'
  | 'failed'
  | 'timed_out'
  | 'cancelled'
  | 'lost';

const OF_JOB: Record<PlantJobState, PlantKind> = {
  queued: 'seed',
  reserved: 'reserved',
  starting: 'starting',
  running: 'running',
  succeeded: 'success',
  failed: 'failure',
  timed_out: 'timed_out',
  cancelled: 'cancelled',
  lost: 'lost',
};

export function plantOfJob(state: PlantJobState): PlantKind {
  return OF_JOB[state];
}

/** A plant of characters; decoration only, the state word is printed by a shared part beside it. */
export function Plant({
  kind,
  progress = null,
  dim = false,
}: {
  kind: PlantKind;
  progress?: number | null;
  dim?: boolean;
}) {
  return (
    <span
      className="gh-plant"
      aria-hidden="true"
      data-kind={kind}
      data-dim={dim ? 'true' : undefined}
    >
      {plantRows(kind, progress).map((r, i) => (
        <span key={i} className="gh-plant__row" data-tint={r.c}>
          {r.t}
        </span>
      ))}
    </span>
  );
}

/** The head of a plant at one row high, for a table cell or a list line. */
export function PlantHead({ kind }: { kind: PlantKind }) {
  const head = plantRows(kind, 100)[0] as PlantRow;
  return (
    <span className="gh-head" aria-hidden="true" data-tint={head.c}>
      {head.t.trim()}
    </span>
  );
}
