import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  judgeNativeScrollbars,
  KNOWN_NATIVE_SCROLLBARS,
  measureNativeScrollbars,
  nativeScrollbarsSource,
  type KnownNativeScrollbar,
} from './native-scrollbars.ts';

// Self-test of the native scroll bar guard's pure parts (CRSP432). The measurement runs in a browser: the spec
// `e2e/tests/web-console/native-scrollbars.spec.ts` drives it on every console route.
const known: KnownNativeScrollbar[] = [
  { screen: 'home', width: 360, element: 'div.ds-box', task: 'T1' },
];
const bar = { width: 360, element: 'div.ds-box', text: 'x' };

describe('native scroll bar judge', () => {
  it('fails a bar that is not listed', () => {
    expect(
      judgeNativeScrollbars('home', [{ ...bar, width: 393 }], known).unknown,
    ).toHaveLength(1);
    expect(
      judgeNativeScrollbars('home', [{ ...bar, element: 'pre' }], known).unknown,
    ).toHaveLength(1);
  });
  it('accepts a listed bar and fails a listed bar that is gone', () => {
    expect(judgeNativeScrollbars('home', [bar], known)).toEqual({
      unknown: [],
      stale: [],
    });
    expect(judgeNativeScrollbars('home', [], known).stale).toHaveLength(1);
  });
  it('a star width covers every width; other screens are not touched', () => {
    const star: KnownNativeScrollbar[] = [{ ...known[0]!, width: '*' }];
    expect(
      judgeNativeScrollbars('home', [{ ...bar, width: 1300 }], star).unknown,
    ).toEqual([]);
    expect(judgeNativeScrollbars('other', [], star).stale).toEqual([]);
  });
  it('the known list is empty and stays empty (CRSP432)', () => {
    expect(KNOWN_NATIVE_SCROLLBARS).toEqual([]);
    const file = JSON.parse(
      readFileSync(join(import.meta.dirname, 'native-scrollbars.known.json'), 'utf8'),
    ) as { entries: unknown[] };
    expect(file.entries).toEqual([]);
  });
});

describe('native scroll bar measurement', () => {
  it('asks for overflow auto and scroll on both axes and lets a hidden bar pass', () => {
    const src = nativeScrollbarsSource();
    expect(src).toContain("v === 'auto' || v === 'scroll'");
    expect(src).toContain('scrollWidth > e.clientWidth');
    expect(src).toContain('scrollHeight > e.clientHeight');
    expect(src).toContain("scrollbarWidth === 'none'");
    expect(src).toContain("'::-webkit-scrollbar'");
  });
  it('measures at 360, 393 and 1300 px and reports the width of each bar', async () => {
    const widths: number[] = [];
    const page = {
      setViewportSize: (s: { width: number; height: number }) => {
        widths.push(s.width);
        return Promise.resolve();
      },
      evaluate: <T>() =>
        Promise.resolve([{ element: 'div.ds-box', axis: 'x', text: 'shows a bar' }] as T),
    };
    const found = await measureNativeScrollbars(page);
    expect(widths).toEqual([360, 393, 1300]);
    expect(found.map((f) => f.width)).toEqual([360, 393, 1300]);
  });
});
