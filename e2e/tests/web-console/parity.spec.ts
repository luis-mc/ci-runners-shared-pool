// LOOK128 (port T3, owner D191): the parity table is checked in the gate with no server; with PARITY_PROTO_URL and
// PARITY_CONSOLE_URL set (the workflow parity.yml does) the same file takes the pairs through `registerParity`.
import { expect, test } from '@playwright/test';
import { entries, LAYOUT_SLUGS } from '../../../scripts/design/parity/presets';
import { registerParity } from '../../../scripts/design/parity/run';

test.describe('parity table', () => {
  test('holds the scope per release: Radar matrix, Terminal and Bulletin default, 16-layout smoke', () => {
    expect(entries('radar').length).toBeGreaterThan(200);
    expect(new Set(entries('radar').map((e) => e.width))).toEqual(new Set([1300, 393]));
    for (const scope of ['terminal', 'bulletin'] as const)
      expect(new Set(entries(scope).map((e) => e.preset))).toEqual(new Set(['default']));
    expect(entries('smoke').map((e) => e.layout)).toEqual([...LAYOUT_SLUGS]);
  });

  test('pauses the prototype and fixes its clock on every pair', () => {
    for (const scope of ['radar', 'terminal', 'bulletin', 'smoke'] as const)
      for (const e of entries(scope)) {
        expect(e.protoUrl, e.id).toContain('pause=1');
        expect(/[?&](preset|t)=/.test(e.protoUrl), e.id).toBe(true);
      }
  });

  // LOOK260 (Themes as CSS, D442): the `themes` scope is 10 layouts x every page x 360, 393 and 1300 px, in the default
  // colours (D469). The prototype is the Themes as CSS page, which fixes its own clock.
  test('holds the themes scope: 10 layouts x every page x 360, 393 and 1300 px, in the default colours', () => {
    const list = entries('themes');
    expect(new Set(list.map((e) => e.layout))).toEqual(new Set(LAYOUT_SLUGS));
    expect(new Set(list.map((e) => e.width))).toEqual(new Set([360, 393, 1300]));
    const pages = new Set(list.map((e) => e.page.id));
    for (const want of [
      'overview',
      'runs',
      'jobs',
      'runs-timeline',
      'runs-worksheet',
      'settings-look',
    ])
      expect(pages.has(want), want).toBe(true);
    // Every layout sees every page at every width, once.
    expect(list.length).toBe(LAYOUT_SLUGS.length * pages.size * 3);
    expect(new Set(list.map((e) => e.id)).size).toBe(list.length);
    for (const e of list) {
      expect(e.protoUrl, e.id).toMatch(/^\/themes-css\/\?/);
      const q = new URLSearchParams(e.protoUrl.split('?')[1]);
      expect(q.get('layout'), e.id).toBe(e.layout);
      expect(q.get('scheme'), e.id).toBe('terminal-dracula');
      expect(q.get('page'), e.id).toBe(e.consoleUrl);
    }
  });
});

// The pairs: only when a prototype and a console are served (never in the pull request gate).
if (process.env.PARITY_PROTO_URL && process.env.PARITY_CONSOLE_URL) registerParity(test);
