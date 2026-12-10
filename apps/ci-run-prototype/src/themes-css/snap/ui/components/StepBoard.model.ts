// Component 97, the model: the six steps a job passes through and the pure functions the Step board draws from.
// No words here and no app names: a page gives each job its step, tone and one update line.
export const STEP_IDS = [
  'queued',
  'finding',
  'room',
  'starting',
  'running',
  'finished',
] as const;
export type StepId = (typeof STEP_IDS)[number];

export type StepTone = 'ok' | 'info' | 'warn' | 'problem' | 'off' | 'time';

/** A glyph for every tone (UX-58: never colour alone). */
export const STEP_TONE_GLYPH: Record<StepTone, string> = {
  ok: '✓',
  info: '●',
  warn: '◷',
  problem: '✕',
  off: '○',
  time: '◔',
};

export interface StepJob {
  id: string;
  name: string;
  step: StepId;
  tone: StepTone;
  /** The single latest update, one line. */
  update: string;
  /** A short label that tells jobs of different groups apart (a run tag). */
  tag?: string | undefined;
  /** LOOK276 (D512): the lane (repository) a rich board puts the card in. */
  group?: string | undefined;
  /** LOOK276: the lines a rich card carries itself (run, where, time); the page words them. */
  lines?: readonly string[] | undefined;
  /** Facts for the detail pane, as label and value. */
  facts?: readonly (readonly [string, string])[] | undefined;
}

export interface Lane {
  step: StepId;
  jobs: readonly StepJob[];
}

export type StepView = 'board' | 'tree' | 'table';
export const STEP_VIEWS: readonly StepView[] = ['board', 'tree', 'table'];

export const stepIndex = (s: StepId): number => STEP_IDS.indexOf(s);

/** The step after `s`, or null at the end. */
export function nextStep(s: StepId): StepId | null {
  return STEP_IDS[stepIndex(s) + 1] ?? null;
}

/**
 * The step machine. A job moves forward by any number of steps (a quick job skips the ones it never shows). The one
 * way back is between `finding` and `room` (a job that loses its room looks again). `running` never goes back and
 * `finished` is the end. Staying put is not a move.
 */
export function canMove(from: StepId, to: StepId): boolean {
  if (from === to || from === 'finished') return false;
  const f = stepIndex(from);
  const t = stepIndex(to);
  if (t > f) return true;
  return (from === 'room' && to === 'finding') || (from === 'finding' && to === 'room');
}

/**
 * The step of a job that waits for a stage. Stages up to `findingUpTo` are `finding`, stages up to `roomUpTo` are
 * `room`, the rest are `starting`. A stage below 1 is `queued`.
 */
export function stepOfStage(
  stage: number,
  limits: { findingUpTo: number; roomUpTo: number },
): StepId {
  if (stage < 1) return 'queued';
  if (stage <= limits.findingUpTo) return 'finding';
  if (stage <= limits.roomUpTo) return 'room';
  return 'starting';
}

/** One lane per step, always six and always in order; jobs keep the order they came in. */
export function lanesOf(jobs: readonly StepJob[]): Lane[] {
  return STEP_IDS.map((step) => ({ step, jobs: jobs.filter((j) => j.step === step) }));
}

/** The ids of the jobs whose step changed since `prev` (a job seen for the first time did not move). */
export function movedJobs(
  prev: ReadonlyMap<string, StepId>,
  jobs: readonly StepJob[],
): Set<string> {
  const out = new Set<string>();
  for (const j of jobs) {
    const was = prev.get(j.id);
    if (was !== undefined && was !== j.step) out.add(j.id);
  }
  return out;
}

export function stepsOf(jobs: readonly StepJob[]): Map<string, StepId> {
  return new Map(jobs.map((j) => [j.id, j.step]));
}

/** Chips shown in one overview cell before the rest becomes a count. */
export const CHIP_LIMIT = 4;
export function chipsOf<T>(
  items: readonly T[],
  limit = CHIP_LIMIT,
): { shown: T[]; more: number } {
  return { shown: items.slice(0, limit), more: Math.max(0, items.length - limit) };
}
