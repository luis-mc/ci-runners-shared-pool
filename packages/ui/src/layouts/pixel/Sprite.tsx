// The layout-local drawings of Pixel (design sheet, sections 5 and 9): the 5 by 7 face, the sprites and the bot poses.
// Drawn as SVG at run time, never a font file or an image. Sizes are CSS (`pixel.css`) in whole cells and follow the
// Text size choice (UX-111); no colour is set here, the ink is `currentColor` and the second ink the page colour.
import { useMemo, type CSSProperties } from 'react';
import {
  ADVANCE,
  GLYPH_ROWS,
  glyphCells,
  hasGlyph,
  spritePaths,
  type SpriteName,
} from './bitmaps';

function pathOf(text: string): string {
  let d = '';
  let x0 = 0;
  for (const ch of text) {
    const rows = new Map<number, number[]>();
    for (const [x, y] of glyphCells(ch)) rows.set(y, [...(rows.get(y) ?? []), x]);
    for (const [y, xs] of rows) {
      let i = 0;
      while (i < xs.length) {
        let n = 1;
        while (xs[i + n] === (xs[i] as number) + n) n += 1;
        d += `M${x0 + (xs[i] as number)} ${y}h${n}v1h-${n}z`;
        i += n;
      }
    }
    x0 += ADVANCE;
  }
  return d;
}

interface Run {
  known: boolean;
  text: string;
}

/** Splits a word into runs the face can draw and runs it cannot (those stay real text in the mono face). */
export function runsOf(word: string): Run[] {
  const out: Run[] = [];
  for (const ch of word) {
    const known = hasGlyph(ch);
    const last = out[out.length - 1];
    if (last && last.known === known) last.text += ch;
    else out.push({ known, text: ch });
  }
  return out;
}

/**
 * Text drawn in the 5 by 7 face. The real text sits in a visually hidden span (read, found and copied as text); the
 * drawing is hidden from assistive technology. `scale` is the size of a cell in whole CSS pixels at 100 % text.
 */
export function PixelText({ text, scale = 3 }: { text: string; scale?: 2 | 3 | 4 | 5 }) {
  const words = useMemo(() => text.split(/\s+/).filter(Boolean), [text]);
  return (
    <span className="px-text" data-scale={scale}>
      <span className="px-sr">{text}</span>
      {words.map((w, i) => (
        <span className="px-w" aria-hidden="true" key={`${w}-${i}`}>
          {runsOf(w).map((r, j) =>
            r.known ? (
              <svg
                key={j}
                className="px-face"
                style={{ '--cols': r.text.length * ADVANCE - 1 } as CSSProperties}
                viewBox={`0 0 ${r.text.length * ADVANCE - 1} ${GLYPH_ROWS}`}
                shapeRendering="crispEdges"
                fill="currentColor"
                focusable="false"
              >
                <path d={pathOf(r.text)} />
              </svg>
            ) : (
              <span key={j} className="px-u">
                {r.text}
              </span>
            ),
          )}
        </span>
      ))}
    </span>
  );
}

/** One sprite (8 cells square). Ink 1 is `currentColor`, ink 2 the page colour. Decoration: always `aria-hidden`. */
export function Sprite({
  name,
  size = 2,
}: {
  name: SpriteName;
  /** Cell size in whole pixels at 100 % text: 2 is 16 px, 3 is 24 px, 4 is 32 px. */
  size?: 2 | 3 | 4;
}) {
  const p = useMemo(() => spritePaths(name), [name]);
  return (
    <svg
      className="px-sprite"
      data-size={size}
      viewBox="0 0 8 8"
      shapeRendering="crispEdges"
      aria-hidden="true"
      focusable="false"
    >
      <path d={p.ink} fill="currentColor" />
      <path d={p.second} className="px-ink2" />
    </svg>
  );
}

export type Pose =
  | 'work'
  | 'start'
  | 'wait'
  | 'problem'
  | 'done'
  | 'failed'
  | 'idle'
  | 'off'
  | 'paused'
  | 'load';

const POSE: Record<Pose, SpriteName> = {
  work: 'bot-work-a',
  start: 'bot-start',
  wait: 'bot-wait',
  problem: 'bot-problem',
  done: 'bot-done',
  failed: 'bot-failed',
  idle: 'bot-idle',
  off: 'bot-off',
  paused: 'bot-paused',
  load: 'bot-load-a',
};

/**
 * A bot in a pose (section 9). `work` and `load` show their second frame by CSS while the page root is not under
 * reduced motion (`pixel.css`); the still pose is the first frame (UX-106).
 */
export function Bot({ pose, size = 2 }: { pose: Pose; size?: 2 | 3 | 4 }) {
  const second: SpriteName | null =
    pose === 'work' ? 'bot-work-b' : pose === 'load' ? 'bot-load-b' : null;
  return (
    <span className="px-bot" data-pose={pose} data-anim={second ? 'true' : undefined}>
      <span className="px-bot__a">
        <Sprite name={POSE[pose]} size={size} />
      </span>
      {second ? (
        <span className="px-bot__b">
          <Sprite name={second} size={size} />
        </span>
      ) : null}
    </span>
  );
}
