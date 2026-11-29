// The first paint uses the web fonts: both latin faces are preloaded and cached for a year, so a page never draws in the
// fallback font and swaps a moment later.
import { expect, test } from '@playwright/test';

interface Probe {
  __atPaint?: { mono: boolean; inter: boolean; family: string; code: string };
}

test('the body text and a code block are in the web font at first paint, cold cache', async ({
  page,
}) => {
  // A slow connection (200 ms round trip, 3 Mbit/s) so a font that is not preloaded would arrive after the first paint.
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: 200,
    downloadThroughput: 400_000,
    uploadThroughput: 400_000,
  });
  await page.addInitScript(() => {
    new PerformanceObserver((list, obs) => {
      if (!list.getEntriesByName('first-contentful-paint').length) return;
      const text = document.querySelector('main p, main li');
      const code = document.querySelector('main code, main pre');
      (window as unknown as Probe).__atPaint = {
        mono: document.fonts.check('16px "JetBrains Mono Variable"'),
        inter: document.fonts.check('16px "Inter Variable"'),
        family: text ? getComputedStyle(text).fontFamily : '',
        code: code ? getComputedStyle(code).fontFamily : '',
      };
      obs.disconnect();
    }).observe({ type: 'paint', buffered: true });
  });
  await page.goto('/docs/features/caches');
  await page.waitForFunction(() => (window as unknown as Probe).__atPaint !== undefined);
  const at = await page.evaluate(() => (window as unknown as Probe).__atPaint!);
  // Both faces were already loaded when the first content was painted: nothing swaps afterwards.
  expect(at.mono).toBe(true);
  expect(at.inter).toBe(true);
  expect(at.family).toMatch(/JetBrains Mono Variable|Inter Variable/);
  expect(at.code).toMatch(/JetBrains Mono Variable/);
});

test('hashed assets are cached for a year and the preloaded fonts are served', async ({
  page,
}) => {
  const fonts: { url: string; cache: string | undefined }[] = [];
  page.on('response', (r) => {
    if (r.url().endsWith('.woff2'))
      fonts.push({ url: r.url(), cache: r.headers()['cache-control'] });
  });
  await page.goto('/docs/features/caches');
  await page.waitForLoadState('networkidle');
  expect(fonts.length).toBeGreaterThanOrEqual(2);
  for (const f of fonts) expect(f.cache).toBe('public, max-age=31536000, immutable');
});
