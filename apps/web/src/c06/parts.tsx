// Small parts of concept 06 shared by its pages.
import type { ReactNode } from 'react';
import { pages, type DocPage, type DocSection } from '../site/index.ts';
import type { Link } from '../content.ts';
import { Blocks } from './Blocks.tsx';
import { SiteLink } from './router.tsx';

/** A section head: the diff mark (+ added, ~ changed, - removed), the h2 and an optional line. */
export function Head({
  mark,
  id,
  title,
  line,
}: {
  mark: string;
  id?: string;
  title: ReactNode;
  line?: ReactNode;
}) {
  return (
    <header className="c06-head">
      <span className="c06-mark" aria-hidden="true">
        {mark}
      </span>
      <div>
        <h2 id={id}>{title}</h2>
        {line && <p className="c06-head__line">{line}</p>}
      </div>
    </header>
  );
}

const STATUS_MARK = { available: '+', partly: '~', planned: '○' } as const;

/** The status of a page: a glyph and the word, never colour alone. */
export function StatusTag({ status }: { status: DocPage['status'] }) {
  return (
    <span className="c06-status" data-status={status}>
      <span aria-hidden="true">{STATUS_MARK[status]}</span> {pages.ui.status[status]}
    </span>
  );
}

/** Sections with anchor headings; the gutter mark is c06's diff mark (+ and ~ in turn). */
export function Sections({ sections }: { sections: DocSection[] }) {
  return (
    <>
      {sections.map((s, i) => (
        <section key={s.id} className="c06-dsec" aria-labelledby={s.id}>
          <h2 id={s.id} className="c06-dsec__h">
            <span className="c06-dsec__mark" aria-hidden="true">
              {i % 2 === 0 ? '+' : '~'}
            </span>
            <a href={`#${s.id}`}>{s.title}</a>
          </h2>
          <Blocks blocks={s.blocks} />
        </section>
      ))}
    </>
  );
}

export function NextLinks({ links }: { links: Link[] }) {
  const shown = links.filter((l) => l.label && l.href);
  if (!shown.length) return null;
  return (
    <nav className="c06-next" aria-labelledby="c06-next-h">
      <h2 id="c06-next-h" className="c06-next__h">
        {pages.ui.nextSteps}
      </h2>
      <ul>
        {shown.map((l) => (
          <li key={l.href}>
            <SiteLink href={l.href}>
              {l.label} <span aria-hidden="true">→</span>
            </SiteLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
