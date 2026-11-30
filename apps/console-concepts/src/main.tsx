// The review shell: a gallery of the layouts (the approved one first, then the selected ones) and a small bar to move between them. It is not part of any
// layout. Keys: [ and ] change layout, G gallery, 1 to 9 screens, M dark or light. Every word comes from data.ts.
import { StrictMode, Suspense, useCallback, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import {
  BrowserRouter,
  Link,
  Navigate,
  Route,
  Routes,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router-dom';
import '@crsp/ui/ui.css';
import './kit/kit.css';
import './shell.css';
import { data, placeWords, ui } from './data.ts';
import type { WizardStateId } from './data.ts';
import { Baseline } from './baseline/Baseline.tsx';
import { useGraphClock } from './graphClock.ts';
import {
  LAYOUTS,
  layoutBySlug,
  layoutComponent,
  type LayoutInfo,
} from './layouts/registry.ts';
import {
  ThemeSelect,
  ThemeSwitch,
  useMode,
  usePrefs,
  useRouteLayout,
} from './kit/theme.tsx';
import { layoutPath } from './routes.ts';
import {
  SCREENS,
  buildNav,
  isAppScreenId,
  isScreenId,
  type AppScreenId,
  type LayoutProps,
} from './screens.ts';

const WIZARD_STATES = Object.keys(data.wizard.states) as WizardStateId[];

function typing(e: KeyboardEvent): boolean {
  const t = e.target as HTMLElement | null;
  return (
    !!t &&
    (t.tagName === 'INPUT' ||
      t.tagName === 'TEXTAREA' ||
      t.tagName === 'SELECT' ||
      t.isContentEditable)
  );
}

function useReviewKeys(slug?: string, screen?: AppScreenId): void {
  const go = useNavigate();
  const { toggle } = useMode();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || typing(e)) return;
      const i = LAYOUTS.findIndex((c) => c.slug === slug);
      const s = SCREENS.find((x) => x.key === e.key);
      if (e.key === 'g' || e.key === 'G') go('/');
      else if (e.key === ']' && i >= 0)
        go(layoutPath(LAYOUTS[(i + 1) % LAYOUTS.length]!.slug, screen ?? 'overview'));
      else if (e.key === '[' && i >= 0)
        go(
          layoutPath(
            LAYOUTS[(i - 1 + LAYOUTS.length) % LAYOUTS.length]!.slug,
            screen ?? 'overview',
          ),
        );
      else if (s && i >= 0) go(layoutPath(slug!, s.id));
      else if (e.key === 'm' || e.key === 'M') toggle();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go, slug, screen, toggle]);
}

/** `Design: <model> · Code: <model>`, one line. */
function creditLine(l: LayoutInfo): string {
  const { designBy, codeBy, models } = ui.review;
  return `${designBy}: ${models[l.design]} · ${codeBy}: ${models[l.code]}`;
}

const GROUPS = ['approved', 'kept', 'redesigned', 'new'] as const;

/** A sentence of the gallery with the number of layouts in the registry written in. */
const withCount = (text: string): string =>
  text.replace('{count}', String(LAYOUTS.length));

function Gallery() {
  useReviewKeys();
  const { layout } = usePrefs();
  useEffect(() => {
    document.title = ui.review.title;
  }, []);
  return (
    <div className="cn-root shell-gallery">
      <a className="kit-skip" href="#main">
        {ui.review.skip}
      </a>
      <header className="shell-gallery__head">
        <h1>{ui.review.title}</h1>
        <p>{withCount(ui.review.lead)}</p>
        <p className="shell-gallery__how">{ui.review.keys}</p>
        <div className="shell-gallery__tools">
          <ThemeSelect />
          <ThemeSwitch />
        </div>
        <p>
          <Link to="/baseline/overview">{ui.review.baseline}</Link>
        </p>
      </header>
      <main id="main" tabIndex={-1}>
        <section className="shell-places" aria-labelledby="places-h">
          <h2 id="places-h">{ui.review.placesTitle}</h2>
          <ul>
            {SCREENS.map((s) => (
              <li key={s.id}>
                <kbd>{s.key}</kbd>
                <span className="shell-places__name">{ui.screens[s.id]}</span>
                <span>{placeWords(data.nav, s.id)}</span>
                <code>{data.nav.places[s.id].realPath}</code>
              </li>
            ))}
          </ul>
        </section>
        {GROUPS.map((g) => {
          const items = LAYOUTS.map((c, i) => [c, i] as const).filter(
            ([c]) => c.group === g,
          );
          return (
            <section key={g} aria-labelledby={`layouts-${g}-h`}>
              <h2 id={`layouts-${g}-h`}>{ui.review.groups[g]}</h2>
              <ol className="shell-gallery__list">
                {items.map(([c, i]) => (
                  <li key={c.slug} className="shell-card">
                    <div className="shell-card__top">
                      <kbd>{i + 1}</kbd>
                      {c.slug === layout ? <span>✓ {ui.review.layoutLabel}</span> : null}
                    </div>
                    <h3>
                      <Link to={layoutPath(c.slug, 'overview')}>{c.name}</Link>
                    </h3>
                    <p>{c.description}</p>
                    <p className="shell-credit">{creditLine(c)}</p>
                    <p>
                      <Link to={layoutPath(c.slug, 'overview')}>{ui.review.open}</Link>
                    </p>
                  </li>
                ))}
              </ol>
            </section>
          );
        })}
      </main>
    </div>
  );
}

function LayoutPage() {
  const { slug, screen } = useParams();
  const [search] = useSearchParams();
  const go = useNavigate();
  const { mode } = useMode();
  const layout = layoutBySlug(slug);
  const valid = isAppScreenId(screen);
  const screenId: AppScreenId = valid ? screen : 'overview';
  useRouteLayout(layout?.slug);
  useReviewKeys(layout?.slug, screenId);
  // The fixed bar must never hide the end of the page: keep a spacer as tall as the bar (and its gap to the edge).
  useEffect(() => {
    const bar = document.querySelector<HTMLElement>('.shell-bar');
    if (!bar) return undefined;
    const root = document.documentElement;
    const measure = () =>
      root.style.setProperty(
        '--shell-bar-room',
        `${Math.ceil(window.innerHeight - bar.getBoundingClientRect().top)}px`,
      );
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(bar);
    window.addEventListener('resize', measure);
    return () => {
      watch.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [layout, screenId]);
  useEffect(() => {
    if (layout) document.title = `${layout.name} / ${ui.screens[screenId]}`;
    window.scrollTo(0, 0);
  }, [layout, screenId]);

  const href = useCallback((s: AppScreenId) => layoutPath(slug ?? '', s), [slug]);
  const wizardHref = useCallback(
    (state: WizardStateId) => `${layoutPath(slug ?? '', 'add-machine')}?state=${state}`,
    [slug],
  );

  if (!layout) return <Navigate to="/" replace />;
  if (!valid) return <Navigate to={layoutPath(layout.slug, 'overview')} replace />;
  const i = LAYOUTS.indexOf(layout);
  const prev = LAYOUTS[(i - 1 + LAYOUTS.length) % LAYOUTS.length]!;
  const next = LAYOUTS[(i + 1) % LAYOUTS.length]!;
  const C = layoutComponent(layout);
  const asked = search.get('state');
  const wizardState: WizardStateId =
    WIZARD_STATES.find((s) => s === asked) ?? 'first-run';
  const nav = buildNav(data, ui, screenId, href);
  const props: LayoutProps = {
    nav,
    data,
    ui,
    screen: screenId,
    screens: SCREENS,
    go: (s) => go(href(s)),
    href,
    wizardState,
    wizardHref,
    mode,
    graph: data.graph,
    useGraphClock,
  };
  // A carried-over layout draws the eight screens of round two; the plain screen stands in for `ux` until its agent
  // draws it.
  const plain = layout.carried && !isScreenId(screenId);
  return (
    <>
      <a className="kit-skip" href="#screen">
        {ui.review.skip}
      </a>
      <div
        className={`cn-root ${layout.rootClass}`}
        data-layout={layout.slug}
        data-screen={screenId}
      >
        <Suspense fallback={<p className="shell-loading">{ui.review.loading}</p>}>
          {plain ? <Baseline {...props} /> : <C {...props} />}
        </Suspense>
      </div>
      <div className="shell-bar-room" aria-hidden="true" />
      <nav className="shell-bar" aria-label={ui.review.bar}>
        <Link
          to={layoutPath(prev.slug, screenId)}
          className="shell-bar__link"
          aria-label={`${ui.review.previous}: ${prev.name}`}
        >
          <kbd>[</kbd>
        </Link>
        <span className="shell-bar__now">{layout.name}</span>
        <span className="shell-bar__credit">{creditLine(layout)}</span>
        <Link
          to={layoutPath(next.slug, screenId)}
          className="shell-bar__link"
          aria-label={`${ui.review.next}: ${next.name}`}
        >
          <kbd>]</kbd>
        </Link>
        <span className="shell-bar__place" title={ui.shell.realPage}>
          {nav.place.words} <code>{nav.place.realPath}</code>
        </span>
        <ul className="shell-bar__screens" aria-label={ui.review.screens}>
          {SCREENS.map((s) => (
            <li key={s.id}>
              <Link
                to={layoutPath(layout.slug, s.id)}
                className="shell-bar__link"
                aria-current={s.id === screenId ? 'page' : undefined}
                aria-label={ui.screens[s.id]}
                title={`${ui.screens[s.id]}: ${placeWords(data.nav, s.id)}`}
              >
                <kbd>{s.key}</kbd>
              </Link>
            </li>
          ))}
        </ul>
        <select
          className="shell-bar__select shell-bar__screenselect"
          aria-label={ui.review.screens}
          value={screenId}
          onChange={(e) => go(layoutPath(layout.slug, e.target.value as AppScreenId))}
        >
          {SCREENS.map((s) => (
            <option key={s.id} value={s.id}>
              {s.key} {ui.screens[s.id]}
            </option>
          ))}
        </select>
        <Link to="/" className="shell-bar__link shell-bar__gallery">
          <kbd>G</kbd> {ui.review.gallery}
        </Link>
        <ThemeSelect className="shell-bar__select" />
        <ThemeSwitch className="shell-bar__theme" />
      </nav>
    </>
  );
}

/** The plain baseline in the real shell, at `/baseline/<screen>`: the reference for the real menu. */
function BaselinePage() {
  const { screen } = useParams();
  const [search] = useSearchParams();
  const { mode } = useMode();
  const screenId: AppScreenId = isAppScreenId(screen) ? screen : 'overview';
  const href = (s: AppScreenId) => `/baseline/${s}`;
  const asked = search.get('state');
  const wizardState: WizardStateId =
    WIZARD_STATES.find((s) => s === asked) ?? 'first-run';
  useEffect(() => {
    document.title = `${ui.review.baseline} / ${ui.screens[screenId]}`;
  }, [screenId]);
  return (
    <div className="cn-root" data-layout="baseline" data-screen={screenId}>
      <Baseline
        nav={buildNav(data, ui, screenId, href)}
        data={data}
        ui={ui}
        screen={screenId}
        screens={SCREENS}
        go={() => undefined}
        href={href}
        wizardState={wizardState}
        wizardHref={(state) => `${href('add-machine')}?state=${state}`}
        mode={mode}
        graph={data.graph}
        useGraphClock={useGraphClock}
      />
    </div>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Gallery />} />
        <Route path="/baseline/:screen" element={<BaselinePage />} />
        <Route path="/l/:slug/:screen" element={<LayoutPage />} />
        <Route path="/l/:slug" element={<LayoutPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  </StrictMode>,
);
