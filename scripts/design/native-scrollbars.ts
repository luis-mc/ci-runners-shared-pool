/**
 * The native scroll bar guard (CRSP432; design system UX-97, UX-49, UX-68). Test-only: Playwright specs import it.
 * Owner rule (29 Nov 2026): no element inside a console page shows a native browser scroll bar, on either axis. The
 * page itself may scroll; a box inside it may not.
 *
 * An element shows a native bar when its `overflow-x` or `overflow-y` is `auto` or `scroll`, its content is larger
 * than its box on that axis, and the bar is not hidden (`scrollbar-width: none` or `::-webkit-scrollbar` with
 * `display: none`). An `HScroll` box has its bar hidden in the shared stylesheet and a text track under it, so it
 * passes; a hand-made scroll box does not. Native form controls (input, textarea, select) and SVG are not judged.
 *
 * This is a new check beside `dom-layout.ts` and does not change it. It has its own known list,
 * `native-scrollbars.known.json`, which is empty and only shrinks.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { LAYOUT_WIDTHS, type PageLike } from './dom-layout.ts';

/** One known breach: the screen, the width ('*' for every width), the element path and the task that removes it. */
export interface KnownNativeScrollbar {
  readonly screen: string;
  readonly width: number | '*';
  readonly element: string;
  readonly task: string;
}

export const KNOWN_NATIVE_SCROLLBARS: readonly KnownNativeScrollbar[] = (
  JSON.parse(
    readFileSync(join(import.meta.dirname, 'native-scrollbars.known.json'), 'utf8'),
  ) as { entries: KnownNativeScrollbar[] }
).entries;

export interface NativeScrollbar {
  readonly element: string;
  readonly axis: 'x' | 'y';
  readonly text: string;
}

/** The measurement: runs in the browser through `page.evaluate`. Returns one problem per element and axis. */
export function nativeScrollbarsSource(): string {
  return `(() => {
    const visible = (e) => {
      const r = e.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) return false;
      for (let n = e; n && n !== document.documentElement; n = n.parentElement) {
        const s = getComputedStyle(n);
        if (s.display === 'none' || s.visibility === 'hidden') return false;
      }
      return true;
    };
    const path = (e) => {
      const parts = [];
      for (let n = e; n && n !== document.body && parts.length < 4; n = n.parentElement) {
        const cls = typeof n.className === 'string' ? n.className.trim().split(/\\s+/)[0] : '';
        parts.unshift(n.tagName.toLowerCase() + (cls ? '.' + cls : ''));
      }
      return parts.join(' > ');
    };
    const found = [];
    for (const e of document.querySelectorAll('body *')) {
      if (e.matches('input, textarea, select, option, svg, svg *') || !visible(e)) continue;
      const s = getComputedStyle(e);
      const hidden = s.scrollbarWidth === 'none' || getComputedStyle(e, '::-webkit-scrollbar').display === 'none';
      if (hidden) continue;
      const scrolls = (v) => v === 'auto' || v === 'scroll';
      if (scrolls(s.overflowX) && e.scrollWidth > e.clientWidth + 1)
        found.push({ element: path(e), axis: 'x', text: 'shows a sideways scroll bar (' + e.scrollWidth + ' px of content in ' + e.clientWidth + ' px)' });
      if (scrolls(s.overflowY) && e.scrollHeight > e.clientHeight + 1)
        found.push({ element: path(e), axis: 'y', text: 'shows an up and down scroll bar (' + e.scrollHeight + ' px of content in ' + e.clientHeight + ' px)' });
    }
    return found;
  })()`;
}

/** Measure a page at 360, 393 and 1300 px; every native bar found, with its width. */
export async function measureNativeScrollbars(
  page: PageLike,
  options: { readonly ready?: () => Promise<void> } = {},
): Promise<{ width: number; element: string; text: string }[]> {
  const found: { width: number; element: string; text: string }[] = [];
  for (const size of LAYOUT_WIDTHS) {
    await page.setViewportSize(size);
    await options.ready?.();
    for (const p of await page.evaluate<NativeScrollbar[]>(nativeScrollbarsSource()))
      found.push({ width: size.width, element: p.element, text: p.text });
  }
  return found;
}

/** Split the bars into the unknown ones (fail) and the known entries that no longer happen (fail). */
export function judgeNativeScrollbars(
  screen: string,
  found: readonly { width: number; element: string; text: string }[],
  known: readonly KnownNativeScrollbar[] = KNOWN_NATIVE_SCROLLBARS,
): { unknown: string[]; stale: string[] } {
  const mine = known.filter((k) => k.screen === screen);
  const matches = (
    k: KnownNativeScrollbar,
    p: { width: number; element: string },
  ): boolean => k.element === p.element && (k.width === '*' || k.width === p.width);
  const unknown = found
    .filter((p) => !mine.some((k) => matches(k, p)))
    .map((p) => `${screen} at ${p.width} px: ${p.element} ${p.text}`);
  const stale = mine
    .filter((k) => !found.some((p) => matches(k, p)))
    .map(
      (k) =>
        `${screen}: known bar of ${k.element} at ${k.width} px (${k.task}) no longer happens: remove it from native-scrollbars.known.json`,
    );
  return { unknown, stale };
}
