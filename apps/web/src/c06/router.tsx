// The small router of the site: real paths (`/`, `/download`, `/docs/...`). Every page is its own HTML file, so a
// link is a plain anchor and the browser loads the next file; nothing here needs script.
import {
  createContext,
  useContext,
  type AnchorHTMLAttributes,
  type ReactNode,
} from 'react';
import { content } from '../content.ts';
import { findDoc, type DocPage } from '../site/index.ts';

export type Route =
  | { page: 'home' }
  | { page: 'download' }
  | { page: 'doc'; doc: DocPage }
  | { page: 'not-found' };

/** The site path without a trailing slash: `/`, `/download`, `/docs/guides/install`. */
export function sitePath(pathname: string): string {
  const clean = pathname.replace(/\/+$/, '');
  return clean === '' ? '/' : clean;
}

/** The page a path shows. `/docs` opens the quickstart (owner, 29 Nov). */
export function routeOf(pathname: string): Route {
  const p = sitePath(pathname);
  if (p === '/') return { page: 'home' };
  if (p === '/download') return { page: 'download' };
  const doc = findDoc(p === '/docs' ? '/docs/start/quickstart' : p);
  if (doc && (p === '/docs' || p.startsWith('/docs/'))) return { page: 'doc', doc };
  return { page: 'not-found' };
}

const RouteContext = createContext<Route>({ page: 'home' });

export function RouteProvider({
  route,
  children,
}: {
  route: Route;
  children: ReactNode;
}) {
  return <RouteContext.Provider value={route}>{children}</RouteContext.Provider>;
}

export const useRoute = (): Route => useContext(RouteContext);

type Target =
  | { kind: 'hash'; hash: string }
  | { kind: 'site'; path: string; hash: string }
  | { kind: 'external'; href: string };

function target(href: string): Target {
  const site = content.product.site;
  let rest = href;
  if (href === site || href.startsWith(`${site}/`) || href.startsWith(`${site}#`))
    rest = href.slice(site.length) || '/';
  else if (!href.startsWith('/') && !href.startsWith('#'))
    return { kind: 'external', href };
  if (rest.startsWith('#')) return { kind: 'hash', hash: rest };
  const i = rest.indexOf('#');
  const path = (i < 0 ? rest : rest.slice(0, i)).replace(/\/+$/, '') || '/';
  return { kind: 'site', path, hash: i < 0 ? '' : rest.slice(i) };
}

type Rest = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'>;

/**
 * The one link of the site. A site path, or a full URL of the live site, is a plain link to that page's file; a `#id`
 * stays on the page; any other URL is an external link.
 */
export function SiteLink({
  href,
  children,
  ...rest
}: { href: string; children: ReactNode } & Rest) {
  const t = target(href);
  if (t.kind === 'external') {
    const web = /^https?:/.test(t.href);
    return (
      <a
        href={t.href}
        {...(web ? { target: '_blank', rel: 'noreferrer' } : {})}
        {...rest}
      >
        {children}
      </a>
    );
  }
  if (t.kind === 'hash') {
    return (
      <a href={t.hash} {...rest}>
        {children}
      </a>
    );
  }
  return (
    <a href={`${t.path}${t.hash}`} {...rest}>
      {children}
    </a>
  );
}
