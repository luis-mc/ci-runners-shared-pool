import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

// LOOK231 (D387): in the review prototype a routed page mounts once on a full load. A lazy layout drew Terminal's frame
// first and swapped to its own after ~0.5 s, which mounted the page a second time (a press in the gap was lost and the
// Add repository wizard reset). The test loads three pages in a real browser and fails when the page's DOM is replaced.
const PORT = 5291;
const BASE = `http://127.0.0.1:${PORT}`;
const PAGES = ['/pool/machines/gameroompc', '/setup/repositories', '/doctor'];
const WIDTHS = [360, 393, 1300];
const CHROMIUM = process.env.CHROMIUM_PATH ?? '/opt/pw-browsers/chromium';

describe('prototype: a routed page mounts once on load', () => {
  it('main.tsx renders only after the layout chunk has loaded', () => {
    const src = readFileSync('apps/ci-run-prototype/src/main.tsx', 'utf8');
    const loaded = src.indexOf('await loadedLayout(');
    expect(
      loaded,
      'main.tsx awaits loadedLayout before the first render',
    ).toBeGreaterThan(0);
    expect(loaded).toBeLessThan(src.indexOf('createRoot(root).render('));
  });

  describe.skipIf(!existsSync(CHROMIUM))('in a headless browser', () => {
    let server: ChildProcess;
    beforeAll(async () => {
      server = spawn(
        'pnpm',
        [
          '--filter',
          'ci-run-prototype',
          'exec',
          'vite',
          '--host',
          '127.0.0.1',
          '--port',
          String(PORT),
          '--strictPort',
        ],
        { stdio: 'ignore' },
      );
      for (let i = 0; i < 100; i++) {
        try {
          if ((await fetch(BASE)).ok) return;
        } catch {
          /* not up yet */
        }
        await new Promise((r) => setTimeout(r, 200));
      }
      throw new Error('the prototype dev server did not start');
    }, 60_000);
    afterAll(() => {
      server?.kill();
    });

    for (const width of WIDTHS) {
      for (const path of PAGES) {
        it(`${path} at ${width} px: one mount, no console error`, async () => {
          const { chromium } = await import('@playwright/test');
          const browser = await chromium.launch({ executablePath: CHROMIUM });
          try {
            const page = await browser.newPage({ viewport: { width, height: 800 } });
            const errors: string[] = [];
            page.on('console', (m) => {
              // The dev server has no favicon; that 404 is not the page.
              if (m.type() === 'error' && !m.location().url.endsWith('/favicon.ico'))
                errors.push(m.text());
            });
            await page.addInitScript(() => {
              const w = window as unknown as { __removed: string[] };
              w.__removed = [];
              new MutationObserver((list) => {
                for (const rec of list)
                  for (const n of rec.removedNodes)
                    if (
                      n instanceof Element &&
                      (n.matches('h1') || n.querySelector('h1'))
                    )
                      w.__removed.push(
                        n.tagName.toLowerCase() + '.' + String(n.className),
                      );
              }).observe(document, { childList: true, subtree: true });
            });
            await page.goto(BASE + path);
            await page.waitForSelector('h1');
            // The swap came ~0.5 s after the load; wait past it.
            await page.waitForTimeout(1500);
            expect(
              await page.evaluate(
                () => (window as unknown as { __removed: string[] }).__removed,
              ),
            ).toEqual([]);
            expect(errors).toEqual([]);
          } finally {
            await browser.close();
          }
        }, 30_000);
      }
    }
  });
});
