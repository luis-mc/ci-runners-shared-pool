// Component 103: the slot row. The slots of one machine: busy and free, with the words (`■■□□ 2 of 4 busy`).
// One glyph per slot, `aria-hidden`; the words carry the meaning. A layout may draw the glyphs as bulbs, holes or
// cells with its own CSS on `[data-slot]`. Generic: it knows nothing of the pool.
export interface SlotRowProps {
  used: number;
  total: number;
  notReady?: number | undefined;
  /** `{used}`, `{total}` and `{n}` (not ready) are replaced. */
  words?: { busy: string; notReady: string } | undefined;
}

export const DEFAULT_SLOT_ROW_WORDS = {
  busy: '{used} of {total} busy',
  notReady: '{n} not ready',
};

export type SlotState = 'busy' | 'free' | 'not-ready';
const GLYPH: Record<SlotState, string> = { busy: '■', free: '□', 'not-ready': '▨' };

/** The state of each slot, left to right: busy first, then free, then the ones that are not ready. */
export function slotStates(used: number, total: number, notReady = 0): SlotState[] {
  const t = Math.max(0, Math.floor(total));
  const bad = Math.min(t, Math.max(0, Math.floor(notReady)));
  const busy = Math.min(t - bad, Math.max(0, Math.floor(used)));
  return Array.from({ length: t }, (_, i) =>
    i < busy ? 'busy' : i < t - bad ? 'free' : 'not-ready',
  );
}

export function SlotRow({ used, total, notReady = 0, words }: SlotRowProps) {
  const w = { ...DEFAULT_SLOT_ROW_WORDS, ...words };
  const states = slotStates(used, total, notReady);
  const bad = states.filter((s) => s === 'not-ready').length;
  const text = [
    w.busy
      .replace('{used}', String(states.filter((s) => s === 'busy').length))
      .replace('{total}', String(states.length)),
    bad > 0 ? w.notReady.replace('{n}', String(bad)) : '',
  ]
    .filter(Boolean)
    .join(', ');
  return (
    <span className="ds-slotrow">
      <span className="ds-slotrow__glyphs" aria-hidden="true">
        {states.map((s, i) => (
          <span key={i} data-slot={s}>
            {GLYPH[s]}
          </span>
        ))}
      </span>{' '}
      <span className="ds-slotrow__words">{text}</span>
    </span>
  );
}
