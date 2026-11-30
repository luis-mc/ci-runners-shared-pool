// The not-found page: words from pages.ui.
import { pages } from '../site/index.ts';
import { SiteLink } from './router.tsx';

export function NotFound() {
  return (
    <section className="c06-page c06-notfound" aria-labelledby="c06-nf">
      <p className="c06-mark" aria-hidden="true">
        ?
      </p>
      <h1 id="c06-nf">{pages.ui.notFoundTitle}</h1>
      <p className="c06-lede">{pages.ui.notFoundText}</p>
      <p className="c06-actions">
        <SiteLink className="c06-btn c06-btn--primary" href="/docs">
          {pages.ui.notFoundAction}
        </SiteLink>
        <SiteLink className="c06-btn" href="/">
          {pages.ui.breadcrumbHome}
        </SiteLink>
      </p>
    </section>
  );
}
