// A doc page: sidebar of every page, the article, "On this page" with scroll-spy.
import { useId } from 'react';
import { content } from '../content.ts';
import { allDocs, pages, type DocGroup, type DocPage } from '../site/index.ts';
import { NextLinks, Sections, StatusTag } from './parts.tsx';
import { SiteLink } from './router.tsx';

const GROUPS: DocGroup[] = ['start', 'guides', 'features', 'reference'];

export function DocSidebar({
  current,
  sections = [],
  active,
}: {
  current: string;
  sections?: { id: string; title: string }[];
  active?: string;
}) {
  const id = useId();
  return (
    <div className="c06-side">
      <button
        type="button"
        className="c06-side__toggle"
        aria-expanded={false}
        aria-controls={id}
        data-side-toggle
      >
        <span aria-hidden="true" data-glyph>
          +
        </span>{' '}
        {pages.ui.docs}
      </button>
      <nav id={id} className="c06-side__nav" aria-label={pages.ui.docs}>
        {GROUPS.map((g) => {
          const list = allDocs.filter((d) => d.group === g);
          if (!list.length) return null;
          return (
            <div key={g} className="c06-side__group">
              <p className="c06-side__title">{pages.ui.groups[g]}</p>
              <ul>
                {list.map((d) => (
                  <li key={d.path}>
                    <SiteLink
                      href={d.path}
                      aria-current={d.path === current ? 'page' : undefined}
                    >
                      {d.title}
                    </SiteLink>
                    {d.path === current && sections.length > 0 && (
                      <ul className="c06-side__sub" aria-label={pages.ui.onThisPage}>
                        {sections.map((x) => (
                          <li key={x.id}>
                            <a
                              href={`#${x.id}`}
                              aria-current={x.id === active ? 'location' : undefined}
                            >
                              {x.title}
                            </a>
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </nav>
    </div>
  );
}

export function DocView({ doc }: { doc: DocPage }) {
  const ids = doc.sections.map((s) => s.id);
  const active = ids[0] ?? '';
  return (
    <div className="c06-doc">
      <DocSidebar current={doc.path} sections={doc.sections} active={active} />
      <article className="c06-article" aria-labelledby="c06-doc-h">
        <nav aria-label={pages.ui.docs} className="c06-crumbs">
          <ol>
            <li>
              <SiteLink href="/">{pages.ui.breadcrumbHome}</SiteLink>
            </li>
            <li>
              <SiteLink href={pages.docsIndex.path}>{pages.ui.docs}</SiteLink>
            </li>
            <li>{pages.ui.groups[doc.group]}</li>
            <li aria-current="page">{doc.title}</li>
          </ol>
        </nav>
        <h1 id="c06-doc-h" className="c06-h1">
          {doc.title}
        </h1>
        <p className="c06-dlead">{doc.lead}</p>
        <p className="c06-statusrow">
          <StatusTag status={doc.status} />
          <span className="c06-fine">v{content.product.version}</span>
        </p>
        <Sections sections={doc.sections} />
        <NextLinks links={doc.next} />
      </article>
    </div>
  );
}
