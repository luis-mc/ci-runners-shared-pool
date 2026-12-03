// Builds the site into apps/web/dist (website R6.6, R6.7): release data, one client build (the stylesheet and the script that
// makes a page work), one server build that renders each page to static HTML. Run by `pnpm --filter web build` and by Vercel.
// `CRSP_RELEASE_FILE` points at a release.json to use instead of reading GitHub (tests, offline builds); `CRSP_REPO_DIR` points at
// another repository root for `docs/llms.txt`.
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'vite';
import {
  canonical,
  pagesFor,
  SITE,
  type PageMeta,
  type SiteData,
} from '../src/lib/pages.ts';
import { fetchRelease, type ReleaseData } from '../src/lib/release.ts';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

interface ManifestEntry {
  file: string;
  css?: string[];
  isEntry?: boolean;
  /** The latin web fonts of the first screen (added by the build from the manifest). */
  fonts?: string[];
}

const escape = (s: string): string =>
  s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const jsonLd = (page: PageMeta): string =>
  JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: 'CI Runners Shared Pool',
    applicationCategory: 'DeveloperApplication',
    operatingSystem: 'Windows, macOS, Linux',
    license: 'https://www.apache.org/licenses/LICENSE-2.0',
    url: canonical(page.path),
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
  }).replace(/</g, '\\u003c');

/**
 * The shared console parts size their bars with a style attribute, which the page's policy (`style-src 'self'`) refuses.
 * Every such value becomes a real class (`sv-...`) and a rule in the site's `site-values.css` (D123: the site keeps its
 * own stylesheets). The rule repeats its class so it wins over the part's own rule, as the inline style did.
 */
export function classifyStyles(html: string, values: Map<string, string>): string {
  return html.replace(
    /<[a-zA-Z][^<>]*? style="([^"]*)"[^<>]*>/g,
    (tag, style: string) => {
      const decl = style
        .replace(/&#x27;|&quot;/g, '')
        .trim()
        .replace(/;$/, '');
      const cls = `sv-${decl.replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '')}`;
      values.set(cls, decl);
      const bare = tag.replace(/ style="[^"]*"/, '');
      return /\sclass="/.test(bare)
        ? bare.replace(/\sclass="([^"]*)"/, ` class="$1 ${cls}"`)
        : bare.replace(/^<([a-zA-Z0-9]+)/, `<$1 class="${cls}"`);
    },
  );
}

export const valuesCss = (values: Map<string, string>): string =>
  [...values]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([cls, decl]) => `.wc-root .${cls}.${cls} { ${decl}; }`)
    .join('\n') + '\n';

export function pageHtml(
  page: PageMeta,
  body: string,
  entry: ManifestEntry,
  release: ReleaseData,
  values: Map<string, string> = new Map(),
): string {
  // The first screen is drawn in the web fonts at once: the latin subset of each face is preloaded before the stylesheet.
  const preload = (entry.fonts ?? [])
    .map(
      (f) => `<link rel="preload" as="font" type="font/woff2" crossorigin href="/${f}">`,
    )
    .join('');
  const css =
    preload +
    (entry.css ?? []).map((f) => `<link rel="stylesheet" href="/${f}">`).join('') +
    '<link rel="stylesheet" href="/site-values.css">';
  const content = classifyStyles(body, values);
  const canonicalPath = page.canonicalPath ?? page.path;
  // The Download page hydrates with the release it was written from, carried as a data block (no inline script).
  const data =
    page.path === '/download'
      ? `<script type="application/json" id="crsp-release">${JSON.stringify(release).replace(/</g, '\\u003c')}</script>`
      : '';
  return [
    '<!doctype html>',
    '<html lang="en" class="layout-terminal" data-theme-name="terminal" data-pal="dracula" data-theme="dark"><head>',
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    '<script src="/theme-init.js"></script>',
    '<link rel="icon" type="image/png" href="/crsp-icon.png">',
    `<title>${escape(page.title)}</title>`,
    `<meta name="description" content="${escape(page.description)}">`,
    page.indexed || page.canonicalPath
      ? `<link rel="canonical" href="${canonical(canonicalPath)}">`
      : '<meta name="robots" content="noindex">',
    css,
    page.jsonLd ? `<script type="application/ld+json">${jsonLd(page)}</script>` : '',
    `<script type="module" src="/${entry.file}"></script>`,
    '</head><body>',
    `<div id="root">${content}</div>`,
    data,
    '</body></html>',
  ].join('');
}

export const sitemap = (pages: readonly PageMeta[]): string =>
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages
    .filter((p) => p.indexed)
    .map((p) => `  <url><loc>${canonical(p.path)}</loc></url>`)
    .join('\n')}\n</urlset>\n`;

/** Everything a build reads: the release. The words of every page come from the content layer in `src/`. */
export function loadSiteData(release: ReleaseData): { data: SiteData } {
  return { data: { release } };
}

/** The version of the latest release goes into the pages' words (commands name the file to install). */
const define = (release: ReleaseData) => ({
  __CRSP_VERSION__: JSON.stringify(release.version),
});

export async function buildSite(
  outDir: string,
  data: SiteData,
  llms?: string,
): Promise<void> {
  const pages = pagesFor();
  await build({
    root,
    configFile: join(root, 'vite.config.ts'),
    logLevel: 'silent',
    define: define(data.release),
    build: { outDir, emptyOutDir: true },
  });
  const manifest = JSON.parse(
    readFileSync(join(outDir, '.vite', 'manifest.json'), 'utf8'),
  ) as Record<string, ManifestEntry>;
  const found = Object.values(manifest).find((m) => m.isEntry);
  // With one stylesheet (cssCodeSplit off) vite lists it as its own manifest entry, not under the script.
  const sheets = Object.values(manifest)
    .filter((m) => m.file.endsWith('.css'))
    .map((m) => m.file);
  // The hashed names come from the manifest: the latin subset of Inter and of JetBrains Mono.
  // One file can be listed under two sources (the Bulletin layout ships the same JetBrains Mono file), so count files.
  const fonts = [
    ...new Set(
      Object.values(manifest)
        .map((m) => m.file)
        .filter((f) =>
          /(?:inter|jetbrains-mono)-latin-wght-normal-[^/]*\.woff2$/.test(f),
        ),
    ),
  ];
  if (fonts.length !== 2)
    throw new Error(`Expected 2 latin fonts in the build, found ${fonts.length}`);
  const entry = found
    ? { ...found, css: [...(found.css ?? []), ...sheets], fonts }
    : undefined;
  if (!entry) throw new Error('The client build has no entry');

  const ssrDir = mkdtempSync(join(root, 'node_modules', '.crsp-ssr-'));
  try {
    await build({
      root,
      configFile: join(root, 'vite.config.ts'),
      logLevel: 'silent',
      define: define(data.release),
      build: {
        ssr: join(root, 'src', 'entry-server.tsx'),
        outDir: ssrDir,
        emptyOutDir: true,
        manifest: false,
        rollupOptions: { input: join(root, 'src', 'entry-server.tsx') },
      },
      ssr: { noExternal: [/^@crsp\//] },
    });
    const server = (await import(
      pathToFileURL(join(ssrDir, 'entry-server.js')).href
    )) as {
      render: (path: string, release: ReleaseData) => string;
    };
    const values = new Map<string, string>();
    for (const page of pages) {
      const file = join(outDir, page.file);
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(
        file,
        pageHtml(
          page,
          server.render(page.path, data.release),
          entry,
          data.release,
          values,
        ),
      );
    }
    writeFileSync(join(outDir, 'site-values.css'), valuesCss(values));
  } finally {
    rmSync(ssrDir, { recursive: true, force: true });
  }
  rmSync(join(outDir, '.vite'), { recursive: true, force: true });
  writeFileSync(join(outDir, 'sitemap.xml'), sitemap(pages));
  // R5.16: llms.txt is the repository's own file, copied unchanged.
  if (llms !== undefined) writeFileSync(join(outDir, 'llms.txt'), llms);
  writeFileSync(
    join(outDir, 'robots.txt'),
    `User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.xml\n`,
  );
  writeFileSync(
    join(outDir, 'release.json'),
    `${JSON.stringify(data.release, null, 2)}\n`,
  );
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const file = process.env['CRSP_RELEASE_FILE'];
  const release = file
    ? (JSON.parse(readFileSync(file, 'utf8')) as ReleaseData)
    : await fetchRelease();
  const repo = process.env['CRSP_REPO_DIR'] ?? resolve(root, '..', '..');
  const llmsFile = join(repo, 'docs', 'llms.txt');
  const { data } = loadSiteData(release);
  await buildSite(
    join(root, 'dist'),
    data,
    existsSync(llmsFile) ? readFileSync(llmsFile, 'utf8') : undefined,
  );
  console.log(`site built: release ${release.tag}, ${pagesFor().length} pages`);
}
