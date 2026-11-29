// Small shared parts of the Pool Map: tone glyphs, the load bar, the runner slots. No words: all come from ui.
import type { CSSProperties, ReactNode } from 'react';
import type { JobState, Machine, MachineState, Severity } from '../../data.ts';
import { fmt, ui } from '../../data.ts';

export type Tone = 'done' | 'note' | 'needs' | 'problem' | 'quiet';

export const TONE_GLYPH: Record<Tone, string> = {
  done: '●',
  note: '◆',
  needs: '▲',
  problem: '✕',
  quiet: '○',
};

export const severityTone: Record<Severity, Tone> = {
  problem: 'problem',
  'needs-you': 'needs',
  note: 'note',
};

export const jobTone: Record<JobState, Tone> = {
  queued: 'quiet',
  running: 'note',
  succeeded: 'done',
  failed: 'problem',
  cancelled: 'quiet',
};

export const jobGlyph: Record<JobState, string> = {
  queued: '◌',
  running: '▶',
  succeeded: '●',
  failed: '✕',
  cancelled: '⊘',
};

export const machineTone = (m: Machine): Tone => {
  if (m.overBudget) return 'problem';
  const t: Record<MachineState, Tone> = {
    online: 'done',
    busy: 'note',
    drained: 'needs',
    offline: 'needs',
  };
  return t[m.state];
};

export const machineGlyph = (m: Machine): string => {
  if (m.overBudget) return '✕';
  const g: Record<MachineState, string> = {
    online: '●',
    busy: '◐',
    drained: '◌',
    offline: '▲',
  };
  return g[m.state];
};

/** A glyph and its word, never colour alone. */
export function Tag({
  tone,
  glyph,
  children,
}: {
  tone: Tone;
  glyph?: string;
  children: ReactNode;
}) {
  return (
    <span className={`c10-tag c10-tone-${tone}`}>
      <span aria-hidden="true" className="c10-glyph">
        {glyph ?? TONE_GLYPH[tone]}
      </span>
      <span>{children}</span>
    </span>
  );
}

export function LoadBar({ m }: { m: Machine }) {
  const style = { '--load': m.load, '--budget': m.loadBudget } as CSSProperties;
  return (
    <div className="c10-load" style={style} data-over={m.overBudget ? 'true' : undefined}>
      <span className="c10-load__text">
        {fmt.percent(m.load)} / {fmt.percent(m.loadBudget)}
      </span>
      <span className="c10-load__track" aria-hidden="true">
        <span className="c10-load__fill" />
        <span className="c10-load__budget" />
      </span>
      {m.overBudget ? <Tag tone="problem">{ui.overBudget}</Tag> : null}
    </div>
  );
}

/** One glyph per slot: filled when a runner holds a job. Text equivalent beside it. */
export function Slots({ m, busyIds }: { m: Machine; busyIds: readonly boolean[] }) {
  return (
    <span className="c10-slots">
      <span aria-hidden="true" className="c10-slots__glyphs">
        {busyIds.map((b) => (b ? '■' : m.state === 'offline' ? '·' : '□')).join('')}
      </span>
      <span>
        {m.slotsUsed} / {m.slotsTotal}
      </span>
    </span>
  );
}
