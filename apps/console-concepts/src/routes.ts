// The addresses of round three: `/l/<layout>/<screen>`.
import type { AppScreenId } from './screens.ts';

export const layoutPath = (slug: string, screen: AppScreenId): string =>
  `/l/${slug}/${screen}`;
