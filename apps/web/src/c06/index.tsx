// The pages of the site as one React tree: the build renders it to HTML (`entry-server.tsx`) and the browser script (`islands.ts`) makes the controls of the
// finished page work. The frame is the same on every page.
import type { ReactNode } from 'react';
import '../kit/kit.css';
import './style.css';
import './docs.css';
import type { ReleaseData } from '../lib/release.ts';
import { SiteFrame } from './Frame.tsx';
import { DocView } from './DocView.tsx';
import { Download } from './Download.tsx';
import { HomeE } from './HomeE.tsx';
import { NotFound } from './NotFound.tsx';
import { RouteProvider, type Route } from './router.tsx';
import { content } from '../content.ts';
import '../kit/nojs.css';

export function Page({
  route,
  release,
}: {
  route: Route;
  release: ReleaseData;
}): ReactNode {
  switch (route.page) {
    case 'home':
      return <HomeE content={content} />;
    case 'download':
      return <Download release={release} />;
    case 'doc':
      return <DocView doc={route.doc} />;
    default:
      return <NotFound />;
  }
}

export function App({ route, release }: { route: Route; release: ReleaseData }) {
  return (
    <RouteProvider route={route}>
      <div className="wc-root c06">
        <SiteFrame route={route}>
          <Page route={route} release={release} />
        </SiteFrame>
      </div>
    </RouteProvider>
  );
}
