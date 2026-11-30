// The pages of the site with their head data (website R6.9). Titles and descriptions are made from the content layer's own
// words; the build holds none of its own.
import { content } from '../content.ts';
import { allDocs, pages as sitePages } from '../site/index.ts';
import { homeB } from '../site/homeB.ts';
import type { ReleaseData } from './release.ts';

export const SITE = content.product.site;

export interface PageMeta {
  path: string;
  /** The file written under dist. */
  file: string;
  title: string;
  description: string;
  /** Pages the sitemap lists; the 404 page is not one. */
  indexed: boolean;
  /** The page whose address search engines should use, when this one repeats another (`/docs` is the quickstart). */
  canonicalPath?: string;
  /** Carries SoftwareApplication data (R6.9). */
  jsonLd?: boolean;
}

/** Everything a page is drawn from. Pages read this and nothing else (R5.8). */
export interface SiteData {
  release: ReleaseData;
}

const short = content.product.short;

/** At most about one sentence for a page description (R6.9). */
export function describe(text: string): string {
  const t = text.trim();
  if (t.length <= 155) return t;
  const cut = t.slice(0, 155);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(' '), 100))}...`;
}

const QUICKSTART = '/docs/start/quickstart';

/** Every page the build writes. */
export function pagesFor(): PageMeta[] {
  const docs = allDocs.map<PageMeta>((d) => ({
    path: d.path,
    file: `${d.path.slice(1)}/index.html`,
    title: `${d.title} · ${sitePages.ui.docs} · ${short}`,
    description: describe(d.lead),
    indexed: true,
  }));
  const quick = allDocs.find((d) => d.path === QUICKSTART)!;
  return [
    {
      path: '/',
      file: 'index.html',
      title: `${content.product.name} · ${content.product.tagline}`,
      description: describe(homeB.sub),
      indexed: true,
      jsonLd: true,
    },
    {
      path: '/download',
      file: 'download/index.html',
      title: `${sitePages.download.title} · ${short}`,
      description: describe(sitePages.download.lead),
      indexed: true,
      jsonLd: true,
    },
    {
      path: '/docs',
      file: 'docs/index.html',
      title: `${quick.title} · ${sitePages.ui.docs} · ${short}`,
      description: describe(quick.lead),
      indexed: false,
      canonicalPath: QUICKSTART,
    },
    ...docs,
    {
      path: '/404',
      file: '404.html',
      title: `${sitePages.ui.notFoundTitle} · ${short}`,
      description: describe(sitePages.ui.notFoundText),
      indexed: false,
    },
  ];
}

export const canonical = (path: string): string =>
  path === '/' ? `${SITE}/` : `${SITE}${path}`;
