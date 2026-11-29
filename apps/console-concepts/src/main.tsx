// The review shell: a gallery of the ten concepts and a small bar to move between them. It is not part of any
// concept. Keys: [ and ] change concept, G gallery, 1 to 8 screens. Every word here comes from data.ts.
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
import { CONCEPTS, conceptComponent } from './concepts/registry.ts';
import { ThemeSwitch, useMode } from './kit/theme.tsx';
import {
  SCREENS,
  buildNav,
  isScreenId,
  type ConceptProps,
  type ScreenId,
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

const conceptPath = (num: string, screen: ScreenId) => `/c/${num}/${screen}`;

function useReviewKeys(num?: string, screen?: ScreenId): void {
  const go = useNavigate();
  const { toggle } = useMode();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || typing(e)) return;
      const i = CONCEPTS.findIndex((c) => c.num === num);
      const s = SCREENS.find((x) => x.key === e.key);
      if (e.key === 'g' || e.key === 'G') go('/');
      else if (e.key === ']' && i >= 0)
        go(conceptPath(CONCEPTS[(i + 1) % CONCEPTS.length]!.num, screen ?? 'overview'));
      else if (e.key === '[' && i >= 0)
        go(
          conceptPath(
            CONCEPTS[(i - 1 + CONCEPTS.length) % CONCEPTS.length]!.num,
            screen ?? 'overview',
          ),
        );
      else if (s && i >= 0) go(conceptPath(num!, s.id));
      else if (e.key === 'm' || e.key === 'M') toggle();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go, num, screen, toggle]);
}

function Gallery() {
  useReviewKeys();
  useMode();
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
        <p>{ui.review.lead}</p>
        <p className="shell-gallery__how">{ui.review.keys}</p>
        <ThemeSwitch />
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
        {(['console', 'map'] as const).map((group) => (
          <section
            key={group}
            aria-labelledby={group === 'map' ? 'group-map-h' : undefined}
            aria-label={group === 'map' ? undefined : ui.review.title}
          >
            {group === 'map' ? <h2 id="group-map-h">{ui.graph.groupTitle}</h2> : null}
            <ol className="shell-gallery__list">
              {CONCEPTS.filter((c) => c.group === group).map((c) => (
                <li key={c.id} className="shell-card">
                  <div className="shell-card__top">
                    <kbd>{c.num}</kbd>
                    <span className="shell-card__range">
                      {ui.review.rangeLabel}: {ui.review.range[c.range]}
                    </span>
                  </div>
                  <h2>
                    <Link to={conceptPath(c.num, 'overview')}>{c.name}</Link>
                  </h2>
                  <p>{c.bet}</p>
                  <p>
                    <Link to={conceptPath(c.num, 'overview')}>{ui.review.open}</Link>
                  </p>
                </li>
              ))}
            </ol>
          </section>
        ))}
      </main>
    </div>
  );
}

function ConceptPage() {
  const { num, screen } = useParams();
  const [search] = useSearchParams();
  const go = useNavigate();
  const { mode } = useMode();
  const concept = CONCEPTS.find((c) => c.num === num);
  const valid = isScreenId(screen);
  const screenId: ScreenId = valid ? screen : 'overview';
  useReviewKeys(concept?.num, screenId);
  useEffect(() => {
    if (concept)
      document.title = `${concept.num} ${concept.name} / ${ui.screens[screenId]}`;
    window.scrollTo(0, 0);
  }, [concept, screenId]);

  const href = useCallback((s: ScreenId) => conceptPath(num ?? '', s), [num]);
  const wizardHref = useCallback(
    (state: WizardStateId) => `${conceptPath(num ?? '', 'add-machine')}?state=${state}`,
    [num],
  );

  if (!concept) return <Navigate to="/" replace />;
  if (!valid) return <Navigate to={conceptPath(concept.num, 'overview')} replace />;
  const i = CONCEPTS.indexOf(concept);
  const prev = CONCEPTS[(i - 1 + CONCEPTS.length) % CONCEPTS.length]!;
  const next = CONCEPTS[(i + 1) % CONCEPTS.length]!;
  const C = conceptComponent(concept);
  const asked = search.get('state');
  const wizardState: WizardStateId =
    WIZARD_STATES.find((s) => s === asked) ?? 'first-run';
  const nav = buildNav(data, ui, screenId, href);
  const props: ConceptProps = {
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
  return (
    <>
      <a className="kit-skip" href="#screen">
        {ui.review.skip}
      </a>
      <div
        className={`cn-root ${concept.id}`}
        data-concept={concept.id}
        data-screen={screenId}
      >
        <Suspense fallback={<p className="shell-loading">{ui.review.loading}</p>}>
          <C {...props} />
        </Suspense>
      </div>
      <nav className="shell-bar" aria-label={ui.review.bar}>
        <Link
          to={conceptPath(prev.num, screenId)}
          className="shell-bar__link"
          aria-label={`${ui.review.previous}: ${prev.name}`}
        >
          <kbd>[</kbd>
        </Link>
        <span className="shell-bar__now">{concept.name}</span>
        <span className="shell-bar__place" title={ui.shell.realPage}>
          {nav.place.words} <code>{nav.place.realPath}</code>
        </span>
        <Link
          to={conceptPath(next.num, screenId)}
          className="shell-bar__link"
          aria-label={`${ui.review.next}: ${next.name}`}
        >
          <kbd>]</kbd>
        </Link>
        <ul className="shell-bar__screens" aria-label={ui.review.screens}>
          {SCREENS.map((s) => (
            <li key={s.id}>
              <Link
                to={conceptPath(concept.num, s.id)}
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
        <Link to="/" className="shell-bar__link">
          <kbd>G</kbd> {ui.review.gallery}
        </Link>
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
  const screenId: ScreenId = isScreenId(screen) ? screen : 'overview';
  const href = (s: ScreenId) => `/baseline/${s}`;
  const asked = search.get('state');
  const wizardState: WizardStateId =
    WIZARD_STATES.find((s) => s === asked) ?? 'first-run';
  useEffect(() => {
    document.title = `${ui.review.baseline} / ${ui.screens[screenId]}`;
  }, [screenId]);
  return (
    <div className="cn-root" data-concept="baseline" data-screen={screenId}>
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
        <Route path="/c/:num/:screen" element={<ConceptPage />} />
        <Route path="/c/:num" element={<ConceptPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  </StrictMode>,
);
