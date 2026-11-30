// The build test of the site (website T1, T2, T4 to T7, T9, T13, T14, T15 size part): one build in beforeAll, then
// checks of the files it wrote. No Security page (owner, 29 Nov), script-off structure, download link form, themes.
import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { TERMINAL_PALETTE_CHOICES, THEMES } from '../../../packages/ui/src/themes.ts';
import { buildSite } from '../scripts/build.ts';
import { fixtureSite } from './testing/fixture.ts';

let out = '';
const file = (p: string): string => readFileSync(join(out, p), 'utf8');
function htmlFiles(dir = out): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? htmlFiles(p) : p.endsWith('.html') ? [p] : [];
  });
}

beforeAll(async () => {
  // Vitest sets NODE_ENV=test, which would bundle React's development build: measure the real production bundle.
  vi.stubEnv('NODE_ENV', 'production');
  out = mkdtempSync(join(tmpdir(), 'crsp-site-'));
  await buildSite(out, fixtureSite());
}, 120_000);
afterAll(() => {
  vi.unstubAllEnvs();
  rmSync(out, { recursive: true, force: true });
});

describe('built site', () => {
  it('writes home, download, the docs and the 404, and no Security or Product page', () => {
    for (const p of [
      'index.html',
      'download/index.html',
      'docs/start/quickstart/index.html',
      '404.html',
    ])
      expect(() => file(p)).not.toThrow();
    expect(() => file('security/index.html')).toThrow();
    expect(() => file('product/index.html')).toThrow();
    expect(file('sitemap.xml')).not.toContain('/security');
  });

  it('has no link to a Security page on any page', () => {
    for (const f of htmlFiles()) {
      const hrefs = [...readFileSync(f, 'utf8').matchAll(/href="([^"]+)"/g)].map(
        (m) => m[1]!,
      );
      expect(
        hrefs.filter(
          (h) => /(^|\.[a-z]+)\/security(\/|#|$)/.test(h) && !h.includes('advisories'),
        ),
      ).toEqual([]);
    }
  });

  it('puts every download link in the form releases/download/v<version>/Crsp-<version>-<os>-<arch>.<ext>', () => {
    const html = file('download/index.html');
    const links = [
      ...html.matchAll(
        /href="(https:\/\/github\.com\/[^"]*\/releases\/download\/[^"]+)"/g,
      ),
    ].map((m) => m[1]!);
    expect(links.length).toBeGreaterThanOrEqual(8);
    for (const l of links)
      expect(l).toMatch(
        /\/releases\/download\/v1\.2\.3\/Crsp-1\.2\.3-(win|macos|linux)-(x64|arm64)\.(msi|pkg|deb|rpm)$/,
      );
  });

  it('writes the whole structure for script-off readers', () => {
    const home = file('index.html');
    expect(home).toContain('data-off');
    expect(home).toContain('crsp repo enable OWNER/NAME');
    expect(home).toContain('One pool, every repository');
    expect(file('download/index.html')).toMatch(/[0-9a-f]{64}/);
  });

  it('keeps inline style out of the pages and gives every value a class in site-values.css', () => {
    const css = file('site-values.css');
    for (const f of htmlFiles()) {
      const html = readFileSync(f, 'utf8');
      expect(html).not.toMatch(/ style="/);
      expect(html).not.toContain('data-style');
      for (const [, cls] of html.matchAll(/(sv-[A-Za-z0-9-]+)/g))
        expect(css).toContain(`.${cls!}.`);
    }
  });

  it('preloads both latin fonts in the head of every page, before the stylesheet', () => {
    for (const f of htmlFiles()) {
      const html = readFileSync(f, 'utf8');
      const head = html.slice(0, html.indexOf('</head>'));
      const hrefs = [
        ...head.matchAll(
          /<link rel="preload" as="font" type="font\/woff2" crossorigin href="([^"]+)">/g,
        ),
      ].map((m) => m[1]!);
      expect(
        hrefs.map((h) => h.replace(/^\/assets\//, '').split('-latin-')[0]).sort(),
      ).toEqual(['inter', 'jetbrains-mono']);
      for (const h of hrefs) expect(() => statSync(join(out, h))).not.toThrow();
      expect(head.indexOf('rel="preload"')).toBeLessThan(
        head.indexOf('rel="stylesheet"'),
      );
    }
  });

  it('names no licence in what a visitor reads on the home page', () => {
    const text = file('index.html')
      .replace(/<script[\s\S]*?<\/script>/g, '')
      .replace(/<[^>]+>/g, ' ');
    expect(text).not.toMatch(/open source|Apache/i);
  });

  it('keeps the script small and the theme list in step with the UI package', () => {
    const js = readdirSync(join(out, 'assets')).filter((n) => n.endsWith('.js'));
    expect(js.length).toBeGreaterThan(0);
    const gz = js.reduce(
      (s, n) => s + gzipSync(readFileSync(join(out, 'assets', n))).length,
      0,
    );
    // R6.1: 50 kB of JavaScript is the budget. Never raise it.
    expect(gz).toBeLessThan(50 * 1024);
    const init = file('theme-init.js');
    for (const t of [{ id: 'terminal' }, ...THEMES, ...TERMINAL_PALETTE_CHOICES])
      expect(init).toContain(t.id);
  });

  it('loads under 50 kB of gzipped JavaScript on every page, the theme script included (R6.1)', () => {
    for (const f of htmlFiles()) {
      const srcs = [
        ...readFileSync(f, 'utf8').matchAll(/<script[^>]* src="([^"]+)"/g),
      ].map((m) => m[1]!);
      expect(srcs.length, `${f} loads a script`).toBeGreaterThan(0);
      const gz = srcs.reduce(
        (n, src) => n + gzipSync(readFileSync(join(out, src))).length,
        0,
      );
      expect(gz, `${f} first-load JavaScript`).toBeLessThan(50 * 1024);
    }
  });
});
