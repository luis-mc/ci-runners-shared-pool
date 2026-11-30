// A doc page: sidebar of every page, the article, "On this page" with scroll-spy.
import { useEffect, useId, useState } from 'react';
import { content } from '../content.ts';
import { allDocs, pages, type DocGroup, type DocPage } from '../site/index.ts';
import { NextLinks, Sections, StatusTag } from './parts.tsx';
import { SiteLink } from './router.tsx';

const GROUPS: DocGroup[] = ['start', 'guides', 'features', 'reference'];

function useSpy(ids: string[]): string {
  const [active, setActive] = useState(ids[0] ?? '');
  const key = ids.join('|');
  useEffect(() => {
    let raf = 0;
    const read = () => {
      raf = 0;
      let cur = ids[0] ?? '';
      for (const id of ids) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= 140) cur = id;
      }
      setActive(cur);
    };
    const on = () => {
      if (!raf) raf = window.requestAnimationFrame(read);
    };
    read();
    window.addEventListener('scroll', on, { passive: true });
    window.addEventListener('resize', on);
    return () => {
      window.removeEventListener('scroll', on);
      window.removeEventListener('resize', on);
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, [key]);
  return active;
}

export function DocSidebar({
  current,
  sections = [],
  active,
}: {
  current: string;
  sections?: { id: string; title: string }[];
  active?: string;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div className="c06-side">
      <button
        type="button"
        className="c06-side__toggle"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((v) => !v)}
      >
        <span aria-hidden="true">{open ? '−' : '+'}</span> {pages.ui.docs}
      </button>
      <nav
        id={id}
        className="c06-side__nav"
        data-open={open || undefined}
        aria-label={pages.ui.docs}
        onKeyDown={(e) => {
          if (e.key === 'Escape') setOpen(false);
        }}
      >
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
  const active = useSpy(ids);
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
