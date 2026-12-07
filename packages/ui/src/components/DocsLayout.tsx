// Component 137: the docs layout. A documentation site inside the page frame: a search box and a tree of topics at the
// left (a "Topics" button on a phone), the topic in the middle, its own headings at the right on a wide screen (only when the page passes a list; without one the topic
// takes the full width), and
// Previous and Next links under it. The page passes data only.
import { useEffect, useId, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Button } from './Button';
import { SearchBar } from './Controls';

export interface DocsItem {
  to: string;
  label: string;
  /** More words the search finds this topic by. */
  keywords?: string | undefined;
}

export interface DocsGroup {
  title: string;
  items: readonly DocsItem[];
}

export interface DocsHeading {
  id: string;
  label: string;
}

export interface DocsLayoutWords {
  /** The name of the tree, and the button that opens it on a phone. */
  topics: string;
  onThisPage: string;
  previous: string;
  next: string;
  /** Said when the search finds nothing. */
  nothing: string;
}

export const DEFAULT_DOCS_WORDS: DocsLayoutWords = {
  topics: 'Topics',
  onThisPage: 'On this page',
  previous: 'Previous',
  next: 'Next',
  nothing: 'Nothing matches. Clear the search to see every topic.',
};

/** The topics whose title or keywords hold every word typed; all of them for an empty search. */
export function filterDocs(groups: readonly DocsGroup[], query: string): DocsGroup[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return groups.map((g) => ({ ...g }));
  return groups
    .map((g) => ({
      title: g.title,
      items: g.items.filter((it) => {
        const hay = `${it.label} ${it.keywords ?? ''}`.toLowerCase();
        return words.every((w) => hay.includes(w));
      }),
    }))
    .filter((g) => g.items.length > 0);
}

export function DocsLayout({
  label,
  groups,
  searchLabel,
  words = DEFAULT_DOCS_WORDS,
  header,
  onThisPage,
  prev,
  next,
  children,
}: {
  /** The name of the whole site (its navigation landmark). */
  label: string;
  groups: readonly DocsGroup[];
  searchLabel: string;
  words?: DocsLayoutWords | undefined;
  /** The topic's title and intro; the narrow screen puts On this page under it. */
  header?: ReactNode;
  onThisPage?: readonly DocsHeading[] | undefined;
  prev?: { to: string; label: string } | undefined;
  next?: { to: string; label: string } | undefined;
  children: ReactNode;
}) {
  const navId = useId();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const { hash, pathname } = useLocation();
  const shown = filterDocs(groups, q);
  const first = shown[0]?.items[0];

  // A new topic opens at its top; an address with a heading scrolls to it.
  useEffect(() => {
    const id = decodeURIComponent(hash.replace(/^#/, ''));
    const el = id ? document.getElementById(id) : null;
    if (el) el.scrollIntoView();
    else document.scrollingElement?.scrollTo?.(0, 0);
  }, [hash, pathname]);

  const pick = (to: string) => {
    setQ('');
    setOpen(false);
    void navigate(to);
  };
  const toc = onThisPage && onThisPage.length > 0 ? onThisPage : undefined;
  const tocList = (name: string) =>
    toc ? (
      <nav className="ds-docs__toc" aria-label={name}>
        <p className="ds-docs__toc-title">{words.onThisPage}</p>
        <ul className="ds-docs__toc-list">
          {toc.map((h) => (
            <li key={h.id}>
              <Link className="ds-docs__toc-link" to={{ hash: `#${h.id}` }}>
                {h.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    ) : null;

  return (
    <div className="ds-docs">
      <div className="ds-docs__side">
        <div className="ds-docs__menu-button">
          <Button onPress={() => setOpen((o) => !o)} expanded={open} controls={navId}>
            {words.topics}
          </Button>
        </div>
        <nav
          id={navId}
          className="ds-docs__nav"
          aria-label={label}
          data-open={open || undefined}
        >
          <div
            onKeyDown={(e) => {
              if (e.key === 'Enter' && e.target instanceof HTMLInputElement && first) {
                e.preventDefault();
                pick(first.to);
              }
            }}
          >
            <SearchBar value={q} onChange={setQ} label={searchLabel} />
          </div>
          {shown.length === 0 ? (
            <p className="ds-text" role="status">
              {words.nothing}
            </p>
          ) : (
            shown.map((g) => (
              <section key={g.title} className="ds-docs__group" aria-label={g.title}>
                <h2 className="ds-docs__group-title">{g.title}</h2>
                <ul className="ds-docs__list">
                  {g.items.map((it) => (
                    <li key={it.to}>
                      <NavLink
                        to={it.to}
                        end
                        className="ds-sidemenu__link"
                        onClick={() => setOpen(false)}
                      >
                        {it.label}
                      </NavLink>
                    </li>
                  ))}
                </ul>
              </section>
            ))
          )}
        </nav>
      </div>
      <article className="ds-docs__main">
        {header}
        {toc ? (
          <div className="ds-docs__toc-narrow">{tocList(`${words.onThisPage} `)}</div>
        ) : null}
        <div className="ds-prose ds-docs__body">{children}</div>
        {prev || next ? (
          <nav
            className="ds-docs__pager"
            aria-label={`${words.previous} / ${words.next}`}
          >
            {prev ? (
              <Link className="ds-docs__pager-link" to={prev.to} rel="prev">
                <span className="ds-docs__pager-way">{words.previous}</span>
                {prev.label}
              </Link>
            ) : (
              <span />
            )}
            {next ? (
              <Link
                className="ds-docs__pager-link"
                to={next.to}
                rel="next"
                data-way="next"
              >
                <span className="ds-docs__pager-way">{words.next}</span>
                {next.label}
              </Link>
            ) : null}
          </nav>
        ) : null}
      </article>
      {toc ? <aside className="ds-docs__aside">{tocList(words.onThisPage)}</aside> : null}
    </div>
  );
}
