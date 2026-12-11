// D477 (LOOK266): the two optional slots of the one frame. Both are always drawn by the shared frame and hidden by the
// shared CSS (`components.css`); a look turns one on in its own CSS only (`:root[data-layout='x'] .ds-frame-status`,
// `.ds-frame-ruler`). No look has TSX of its own for them. Words: the status line draws the words the page hands the
// frame (the worst state, the items that need the owner); the ruler row holds no text node: its letters are a CSS counter and
// the address and the text under the cursor are data attributes a look draws.
import { useEffect, useRef, useState } from 'react';
import { LinkButton, TextLink } from '../../components/Button';
import type { FrameAttention } from '../../components/Shell';
import { Status } from '../../components/Status';
import { Seg } from '../../components/Seg';
import { letter, readout, rowsOf, trackAt, useTracks } from './rulerGrid';

/**
 * The status line (slot 1): one status sentence over the page: a lamp with the worst state and the count, the first item
 * that needs the owner as the heading, the others as lines with their links, and the action of the first. It is drawn
 * only while something needs the owner. The action is a plain button, not a primary: the page keeps its one primary
 * (UX-4). Hidden until a look turns it on.
 */
export function FrameStatusLine({
  attention,
  big,
}: {
  attention: FrameAttention | undefined;
  big: boolean;
}) {
  const first = attention?.items[0];
  if (!attention || !first) return null;
  const rest = attention.items.slice(1);
  return (
    <section
      className="ds-frame-status"
      data-frame-slot="status-line"
      data-tone={attention.tone}
      data-big={big || undefined}
      aria-labelledby="ds-frame-status-title"
    >
      <div className="ds-frame-status__lamp">
        <span className="ds-frame-status__mark mission-lamp" data-big>
          <Status
            kind={attention.tone === 'problem' ? 'failed' : 'waiting'}
            word={attention.word}
          />
        </span>
        <Seg value={String(attention.items.length)} size="m" />
      </div>
      <div className="ds-frame-status__text">
        <h2 id="ds-frame-status-title" className="ds-frame-status__title">
          {first.text}
        </h2>
        {rest.map((r) => (
          <p key={r.id} className="ds-frame-status__more">
            <span aria-hidden="true">▸</span> {r.text}{' '}
            <TextLink to={r.to}>{r.action}</TextLink>
          </p>
        ))}
      </div>
      <span className="ds-frame-status__act">
        <LinkButton to={first.to}>{first.action}</LinkButton>
      </span>
    </section>
  );
}

interface Cursor {
  /** Row of the page, from 1; 0 is none. */
  r: number;
  /** Track, from 0 (A). */
  c: number;
}

/**
 * The ruler row (slot 2): a bar with the address of the cursor and the text under it, over a ruler of column letters,
 * the one under the cursor lit. The cursor is the focused thing of the page. A picture of the cursor: hidden from
 * assistive technology, everything it shows is on the page. Hidden until a look turns it on.
 */
export function FrameRuler() {
  const n = useTracks();
  const root = useRef<HTMLDivElement>(null);
  const [cur, setCur] = useState<Cursor>({ r: 0, c: 0 });
  const [text, setText] = useState('');
  useEffect(() => {
    const frame = root.current?.closest('.ds-frame');
    if (!frame) return;
    const onFocus = (e: Event) => {
      const target = e.target;
      const main = frame.querySelector<HTMLElement>('main');
      if (!(target instanceof HTMLElement) || !main?.contains(target)) return;
      const host = main.querySelector('.ds-page') ?? main;
      const row = rowsOf(host).findIndex((r) => r.contains(target));
      const box = host.getBoundingClientRect();
      const at = target.getBoundingClientRect();
      setCur({ r: row + 1, c: trackAt(at.left, box.left, box.width, n) });
      setText(readout(target));
    };
    frame.addEventListener('focusin', onFocus);
    return () => frame.removeEventListener('focusin', onFocus);
  }, [n]);
  return (
    <div
      className="ds-frame-ruler ds-band"
      data-frame-slot="ruler-row"
      data-n={n}
      ref={root}
      aria-hidden="true"
    >
      {/* No text node: the address and the text under the cursor are data attributes a look draws with `attr()`, and the
          column letters are a CSS counter (`upper-alpha`), so the DOM holds no word the ruler could add to the page. */}
      <div className="ds-frame-ruler__bar">
        <span
          className="ds-frame-ruler__addr"
          data-v={cur.r > 0 ? `${letter(cur.c)}${cur.r}` : ''}
        />
        <span className="ds-frame-ruler__eq" />
        <span className="ds-frame-ruler__text" data-v={text} />
      </div>
      <div className="ds-frame-ruler__row">
        <span className="ds-frame-ruler__corner" />
        {Array.from({ length: n }, (_, i) => (
          <span
            key={i}
            className="ds-frame-ruler__l"
            data-lit={cur.r > 0 && i === cur.c ? 'true' : undefined}
          />
        ))}
      </div>
    </div>
  );
}
