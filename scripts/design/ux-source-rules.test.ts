import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { repoRoot } from './design-system.ts';

// LOOK504: two source scans for rules a source line can show.
//   UX-8  an action is never a plain link: no anchor without an address that takes a click, and no div or span that
//         is given role="button" (the shared Button is the only thing that looks like and acts as a button).
//   UX-27 there is one app-wide banner slot: BannerSlot is drawn by the shell frame and the header part only, never
//         by a screen.
const ROOTS = ['apps/controller-console/src', 'packages/ui/src'];

const walk = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true, recursive: true })
    .filter((e) => e.isFile())
    .map((e) => join(e.parentPath, e.name).replaceAll('\\', '/'));

const sources = ROOTS.flatMap((r) => walk(join(repoRoot, r))).filter(
  (p) => /\.tsx$/.test(p) && !/\.(test|spec)\.tsx$/.test(p),
);

/** Tags with a click handler but no address (`<a ... onClick=...>` with no href) and role="button" on a non-button. */
export const fakeButtons = (source: string): string[] => {
  const out: string[] = [];
  for (const m of source.matchAll(/<a\b[^>]*>/g))
    if (/onClick/.test(m[0]) && !/\bhref=/.test(m[0])) out.push(m[0]);
  for (const m of source.matchAll(
    /<(?!button\b)[a-z][\w-]*\b[^>]*role=["']button["'][^>]*>/g,
  ))
    out.push(m[0]);
  return out;
};

describe('the scans see what they look for', () => {
  it('finds an anchor that acts and a div made a button', () => {
    expect(fakeButtons('<a onClick={go}>Go</a>')).toHaveLength(1);
    expect(fakeButtons('<div role="button" tabIndex={0}>Go</div>')).toHaveLength(1);
  });
  it('leaves a real link and a real button', () => {
    expect(fakeButtons('<a href="/x" onClick={log}>Go</a>')).toEqual([]);
    expect(fakeButtons('<button role="button" onClick={go}>Go</button>')).toEqual([]);
  });
});

describe('the app', () => {
  it('has no plain link that acts as a button (UX-8)', () => {
    const found = sources
      .filter((p) => !p.endsWith('packages/ui/src/components/Button.tsx')) // the shared Button is the one part that may draw an address as a button
      .flatMap((p) =>
        fakeButtons(readFileSync(p, 'utf8')).map((t) => `${relative(repoRoot, p)}: ${t}`),
      );
    expect(found).toEqual([]);
  });

  it('draws the banner slot in the frame and the header part only (UX-27)', () => {
    const files = sources
      .filter((p) => /<BannerSlot\b/.test(readFileSync(p, 'utf8')))
      .map((p) => relative(repoRoot, p).replaceAll('\\', '/'))
      .sort();
    expect(files).toEqual([
      'apps/controller-console/src/shell/Shell.tsx',
      'packages/ui/src/components/HeaderParts.tsx',
    ]);
  });
});
