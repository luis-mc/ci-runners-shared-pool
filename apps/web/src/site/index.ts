// Everything the inner pages read.
import { featurePages } from './features.ts';
import { pages } from './pages.ts';
import type { DocPage } from './types.ts';

export { pages, featurePages };
export type * from './types.ts';

/** Every doc page: start, guides, features, reference. */
export const allDocs: DocPage[] = [...pages.docs, ...featurePages];
export const findDoc = (path: string): DocPage | undefined =>
  allDocs.find((d) => d.path === path);
