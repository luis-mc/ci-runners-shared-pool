// Server entry: renders a page to static HTML (website R6.2, R6.6). The build calls `render` once per page.
import { renderToString } from 'react-dom/server';
import { App } from './c06/index.tsx';
import { routeOf } from './c06/router.tsx';
import type { ReleaseData } from './lib/release.ts';

export function render(path: string, release: ReleaseData): string {
  return renderToString(<App route={routeOf(path)} release={release} />);
}
