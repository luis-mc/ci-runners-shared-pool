// The hero of the home page. Words live in src/site/homeB.ts, styles in home-b.css.
import { homeB as t } from '../site/homeB.ts';
import { SiteLink } from './router.tsx';
import './home-b.css';

/** The centred hero: top line, headline, one sentence, the note and two buttons. */
export function HeroB() {
  return (
    <section className="c06b-hero" aria-labelledby="c06b-h1">
      <p className="c06-eyebrow">{t.eyebrow}</p>
      <h1 id="c06b-h1">
        {t.headlineParts[0]} <span className="c06-price">{t.headlineParts[1]}</span>
      </h1>
      <p className="c06b-sub">{t.sub}</p>
      <p className="c06-fine">{t.fine}</p>
      <p className="c06b-actions">
        <SiteLink className="c06-btn c06-btn--primary" href={t.primary.href}>
          {t.primary.label}
        </SiteLink>
        <SiteLink className="c06-btn" href={t.secondary.href}>
          {t.secondary.label}
        </SiteLink>
      </p>
    </section>
  );
}

