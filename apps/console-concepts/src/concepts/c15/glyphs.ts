// Glyphs and tones of the states. Words always come from ui.graph; a glyph never stands alone.
import type {
  GraphJobState,
  GraphMachineState,
  GraphResult,
  RunnerState,
} from '../../screens.ts';
import type { MachineView } from './model.ts';

export type Tone = 'ok' | 'note' | 'warn' | 'problem' | 'off';

export const MACHINE_GLYPH: Record<GraphMachineState, string> = {
  online: '●',
  busy: '◐',
  drained: '◌',
  offline: '○',
  paused: '‖',
};
export const MACHINE_TONE: Record<GraphMachineState, Tone> = {
  online: 'ok',
  busy: 'note',
  drained: 'warn',
  offline: 'problem',
  paused: 'warn',
};
export const RUNNER_GLYPH: Record<RunnerState, string> = {
  idle: '○',
  busy: '●',
  starting: '◔',
  offline: '◌',
  failed: '✕',
};
export const RUNNER_TONE: Record<RunnerState, Tone> = {
  idle: 'off',
  busy: 'ok',
  starting: 'note',
  offline: 'problem',
  failed: 'problem',
};

export function jobGlyph(state: GraphJobState, result: GraphResult | null): string {
  switch (state) {
    case 'queued':
      return '◷';
    case 'starting':
      return '◔';
    case 'running':
      return '▶';
    case 'done':
      return result === 'success' ? '✓' : '✕';
    default:
      return '·';
  }
}
export function jobTone(state: GraphJobState, result: GraphResult | null): Tone {
  switch (state) {
    case 'queued':
      return 'warn';
    case 'starting':
      return 'note';
    case 'running':
      return 'ok';
    case 'done':
      return result === 'success' ? 'ok' : 'problem';
    default:
      return 'off';
  }
}

/** The glyph and tone of a machine, with the over-budget flag taking the tone of a problem. */
export function machineMark(m: MachineView): { glyph: string; tone: Tone } {
  if (m.state === 'offline') return { glyph: MACHINE_GLYPH.offline, tone: 'problem' };
  if (m.overBudget) return { glyph: '✕', tone: 'problem' };
  return { glyph: MACHINE_GLYPH[m.state], tone: MACHINE_TONE[m.state] };
}

export const shortId = (id: string): string => id.replace(/^j-/, '');
