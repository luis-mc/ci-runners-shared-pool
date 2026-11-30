// The pages the browser tests visit: home, download, the docs start, a guide, a feature doc and a reference doc,
// and the 404. There is no Security page and no Product page (owner, 29 Nov).
export const PAGES = [
  '/',
  '/download',
  '/docs',
  '/docs/guides/install',
  '/docs/features/machines',
  '/docs/reference/faq',
  '/no-such-page',
] as const;

export const WIDTHS = [360, 393, 1300] as const;
