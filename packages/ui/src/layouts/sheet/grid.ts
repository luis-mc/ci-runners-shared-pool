// The worksheet grid of the Sheet layout (layout-local): the column planner that fits the page to 2, 6, 8, 12, 14 or
// 16 tracks, the letter of a track and the reading of a cursor. It holds no words: column letters and row numbers
// are not words and are built at run time, never written as literals.
import { useEffect, useState } from 'react';

/** The letter of track `i` (0 is A). Built at run time. */
export const letter = (i: number): string => String.fromCharCode(65 + i);

/** Tracks for a window width: 2 phone, 6 tablet upright, 8 tablet on its side, 12, 14 and 16 desktop. */
export function tracksFor(width: number): number {
  if (width < 600) return 2;
  if (width < 900) return 6;
  if (width < 1200) return 8;
  if (width < 1500) return 12;
  if (width < 1800) return 14;
  return 16;
}

/** The tracks for the window now; follows a resize. 12 where there is no window (server render). */
export function useTracks(): number {
  const get = () => (typeof window === 'undefined' ? 12 : tracksFor(window.innerWidth));
  const [n, setN] = useState(get);
  useEffect(() => {
    const fn = () => setN(get());
    fn();
    window.addEventListener('resize', fn);
    return () => window.removeEventListener('resize', fn);
  }, []);
  return n;
}

export interface Cursor {
  /** Row number, from 1; 0 is no row. */
  r: number;
  /** Track, from 0 (A). */
  c: number;
}

/** The track a horizontal position falls in, inside a box of `width` that starts at `left`. */
export function trackAt(x: number, left: number, width: number, n: number): number {
  if (width <= 0) return 0;
  const t = Math.floor(((x - left) / width) * n);
  return Math.max(0, Math.min(n - 1, t));
}

/** The blocks that are the rows of the sheet: the children of `host`, down through single wrappers while the wrapper holds two blocks or more. */
export function rowsOf(host: Element): HTMLElement[] {
  let at: Element = host;
  for (let depth = 0; depth < 3 && at.children.length === 1; depth++) {
    const only = at.children[0] as Element;
    if (only.children.length < 2) break;
    at = only;
  }
  return Array.from(at.children).filter(
    (e): e is HTMLElement =>
      e instanceof HTMLElement &&
      !(e.dataset.shSkip !== undefined && e.childElementCount === 0),
  );
}

const squash = (s: string) => s.replace(/\s+/g, ' ').trim();

/** What the bar shows for the thing under the cursor: its field value, its name, or its text. */
export function readout(el: HTMLElement): string {
  if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement)
    return el.type === 'password' ? '' : el.value;
  if (el instanceof HTMLSelectElement) return el.selectedOptions[0]?.textContent ?? '';
  return squash(el.getAttribute('aria-label') ?? el.textContent ?? '');
}
