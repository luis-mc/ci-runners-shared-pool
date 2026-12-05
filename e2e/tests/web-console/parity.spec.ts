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
});

// The pairs: only when a prototype and a console are served (never in the pull request gate).
if (process.env.PARITY_PROTO_URL && process.env.PARITY_CONSOLE_URL) registerParity(test);
