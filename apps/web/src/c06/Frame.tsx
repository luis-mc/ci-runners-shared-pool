// The frame every page shares: skip link, header (with the theme switcher and a phone menu), main, footer.
import { useId, useRef, useState, type ReactNode } from 'react';
import { content as c } from '../content.ts';
import { pages } from '../site/index.ts';
import { SkipLink } from '../kit/parts.tsx';
import { ThemeSwitcher } from '../kit/theme.tsx';
import { SiteLink, type Route } from './router.tsx';

type Item = {
  label: string;
  href: string;
  current?: boolean;
  external?: boolean;
  glyph?: string;
};

/** The short word the footer already uses for a page. */
const footerLabel = (path: string) =>
  c.footer.links.find((l) => l.href.endsWith(path))?.label;

/** The pages of the site: the header menu off the home page, and the bottom bar on a phone everywhere. */
function sitePages(route: Route): Item[] {
  const docs = route.page === 'doc';
  return [
    {
      label: pages.ui.breadcrumbHome,
      href: '/',
      current: route.page === 'home',
      glyph: '~',
    },
    { label: pages.ui.docs, href: '/docs', current: docs, glyph: '?' },
    {
      label: footerLabel('/download') ?? c.download.title,
      href: '/download',
      current: route.page === 'download',
      glyph: '↓',
    },
  ];
}

export function SiteFrame({ route, children }: { route: Route; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const panel = useId();
  const button = useRef<HTMLButtonElement>(null);
  const list = sitePages(route);

  return (
    <>
      <SkipLink />
      <header
        className="c06-top"
        onKeyDown={(e) => {
          if (e.key === 'Escape' && open) {
            setOpen(false);
            button.current?.focus();
          }
        }}
      >
        <SiteLink className="c06-top__brand" href="/">
          <span aria-hidden="true">~/</span>
          {c.product.cli}
        </SiteLink>
        <ThemeSwitcher className="c06-top__theme" />
        <button
          ref={button}
          type="button"
          className="c06-top__menu"
          aria-expanded={open}
          aria-controls={panel}
          onClick={() => setOpen((v) => !v)}
        >
          <span aria-hidden="true">{open ? '×' : '≡'}</span>{' '}
          {open ? c.ui.close : c.ui.menu}
        </button>
        <nav
          id={panel}
          className="c06-top__nav"
          data-open={open || undefined}
          aria-label={c.ui.menu}
          onClick={(e) => {
            if ((e.target as HTMLElement).closest('a')) setOpen(false);
          }}
        >
          <ul>
            {list.map((n) => (
              <li key={n.href}>
                <SiteLink href={n.href} aria-current={n.current ? 'page' : undefined}>
                  {n.label}
                  {n.external && <span aria-hidden="true"> ↗</span>}
                </SiteLink>
              </li>
            ))}
          </ul>
        </nav>
      </header>

      <main id="main" tabIndex={-1} className="c06-main">
        {children}
      </main>

      {/* Phone: the main menu is a bar at the bottom, in reach of the thumb. Four places, a glyph and a word each. */}
      <nav className="c06-tabbar" aria-label={c.ui.mainMenu}>
        <ul>
          {sitePages(route).map((n) => (
            <li key={n.href}>
              <SiteLink href={n.href} aria-current={n.current ? 'page' : undefined}>
                <span className="c06-tabbar__glyph" aria-hidden="true">
                  {n.glyph}
                </span>
                {n.label}
              </SiteLink>
            </li>
          ))}
        </ul>
      </nav>

      <footer className="c06-foot">
        <p>{c.footer.line}</p>
        <ul>
          {c.footer.links.map((l) => (
            <li key={l.href}>
              <SiteLink href={l.href}>{l.label}</SiteLink>
            </li>
          ))}
        </ul>
        <p className="c06-fine">{c.footer.legal}</p>
      </footer>
    </>
  );
}
