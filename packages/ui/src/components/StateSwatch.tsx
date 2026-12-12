// LOOK309 (D540): the legend of a timeline shows each state as a small sample of its own mark, then its word. The sample is
// drawn by the same rules as a bar of that state (`ds-state-swatch` shares the selector lists of the bar rules in components.css),
// so it is right in every scheme and layout: the hatch of waiting, the stripe of running in a one-colour look, the cross-hatch of
// failed where colour alone cannot tell it. Tokens only. The page passes data only.
import type { StatusKind } from './Status';

/** The states a timeline bar can be in, in the order the legend lists them. */
export type SwatchState =
  Extract<StatusKind, 'waiting' | 'running' | 'ok' | 'failed'> | 'forecast';

/** The words of the legend swatches (content.md, Timeline legend). */
export const SWATCH_WORDS: Record<SwatchState, string> = {
  waiting: 'Waiting',
  running: 'Running',
  ok: 'Done',
  failed: 'Failed',
  forecast: 'Not started',
};
const ORDER: readonly SwatchState[] = ['waiting', 'running', 'ok', 'failed', 'forecast'];

/** One state: its sample mark and its word. */
export function StateSwatch({
  state,
  word,
}: {
  state: SwatchState;
  word?: string | undefined;
}) {
  return (
    <span
      className="ds-state-swatch"
      data-status={state === 'forecast' ? undefined : state}
      data-forecast={state === 'forecast' ? '' : undefined}
    >
      <span className="ds-state-swatch__mark" aria-hidden="true" />
      {word ?? SWATCH_WORDS[state]}
    </span>
  );
}

/** The row of the five state samples that opens the legend of a timeline. */
export function StateLegend() {
  return (
    <span className="ds-state-legend">
      {ORDER.map((s) => (
        <StateSwatch key={s} state={s} />
      ))}
    </span>
  );
}
