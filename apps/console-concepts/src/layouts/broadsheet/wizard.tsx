// Broadsheet: Add a machine (a serial: one instalment at a time), the run and runner boards, and Settings > UX.
import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { TEXT_SIZE_STEPS } from '@crsp/ui';
import type { SystemChoice } from '../../data.ts';
import { PartsLive, StepBoard } from '../../parts/index.ts';
import { usePrefs, DEFAULT_THEME } from '../../kit/theme.tsx';
import { layoutBySlug } from '../registry.ts';
import { layoutPath } from '../../routes.ts';
import { THEMES, type ThemeSet } from '../../themes.ts';
import { envOf } from './overview.tsx';
import { PageHead, Story, type P } from './common.tsx';

function Crumbs({ p }: { p: P }) {
  const { nav, ui } = p;
  if (nav.trail.length === 0) return null;
  return (
    <nav aria-label={ui.shell.youAreHere}>
      <ol className="bs-crumb">
        {nav.trail.map((c, i) => (
          <li key={`${c.label}-${i}`}>
            {c.href ? (
              <Link to={c.href}>{c.label}</Link>
            ) : (
              <span aria-current="page">{c.label}</span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

// ---------------------------------------------------------------------------------------------- wizard

export function AddMachine(p: P) {
  const { data, ui, wizardState, wizardHref } = p;
  const w = data.wizard;
  const st = w.states[wizardState];
  const ww = ui.wizardWords;
  const go = useNavigate();
  const [system, setSystem] = useState<SystemChoice | null>(null);
  const failed = st.id === 'failed';
  const done = st.id === 'done';
  const running = st.id === 'running';
  const cur = w.steps[st.current];
  const cmd = w.joinCommand[system ?? 'linux'];
  const stepMark = (i: number) =>
    i < st.current || (done && i === st.current)
      ? '✓ '
      : failed && i === st.current
        ? '✕ '
        : '';
  const glyph = (s: string) =>
    s === 'done' ? '✓' : s === 'active' ? '▶' : s === 'failed' ? '✕' : '○';
  const primary = () => {
    if (st.id === 'first-run') go(wizardHref('running'));
    else if (done) go(p.href('machines'));
    else if (failed) go(wizardHref('running'));
  };
  return (
    <div className="bs-page">
      <header className="bs-pagehead">
        <Crumbs p={p} />
        <h1 className="bs-head bs-head--lg bs-h0">{data.pages['add-machine'].title}</h1>
        <p className="bs-deck" aria-live="polite">
          {cur?.line}
        </p>
        <nav className="bs-steps" aria-label={ww.steps}>
          <ol>
            {w.steps.map((s, i) => {
              const state = i < st.current ? 'done' : i === st.current ? 'cur' : 'later';
              const label = `${i + 1} ${s.name}`;
              return (
                <li key={s.id}>
                  {state === 'done' ? (
                    <Link to={wizardHref('first-run')}>✓ {label}</Link>
                  ) : state === 'cur' ? (
                    <span aria-current="step">
                      {stepMark(i)}
                      {label}
                    </span>
                  ) : (
                    <span aria-disabled="true">{label}</span>
                  )}
                </li>
              );
            })}
          </ol>
        </nav>
        <div className="bs-stepphone" aria-label={ww.steps}>
          <p>
            <b>
              {st.current + 1} / {w.steps.length}
            </b>{' '}
            {cur?.name} {failed ? '✕' : done ? '✓' : ''}
          </p>
          <div className="bs-seg5" aria-hidden="true">
            {w.steps.map((s, i) => (
              <i key={s.id} data-on={i <= st.current} />
            ))}
          </div>
        </div>
        <nav aria-label={ww.stateLabel} className="bs-chips">
          {(Object.keys(w.states) as (keyof typeof w.states)[]).map((k) => (
            <Link
              key={k}
              className="bs-chip bs-link"
              to={wizardHref(k)}
              aria-current={k === wizardState ? 'true' : undefined}
            >
              {w.states[k].label}
            </Link>
          ))}
        </nav>
      </header>
      <div className="bs-all bs-wizgrid">
        <div>
          {done || failed ? (
            <div className={`bs-result ${done ? 'bs-tint-ok' : 'bs-tint-problem'}`}>
              <h2 aria-live="polite">
                <span aria-hidden="true">{done ? '✓' : '✕'} </span>
                {st.line}
              </h2>
            </div>
          ) : (
            <p className="bs-body">{st.line}</p>
          )}
          {st.id === 'first-run' ? (
            <fieldset className="bs-fieldset bs-mt12">
              <legend className="bs-kicker__t">{ww.system}</legend>
              {w.systems.map((s) => (
                <label key={s.id} className="bs-opt" data-big="true">
                  <input
                    type="radio"
                    name="bs-system"
                    checked={system === s.id}
                    onChange={() => setSystem(s.id)}
                  />
                  <span className="bs-mark" aria-hidden="true">
                    {system === s.id ? '(•)' : '( )'}
                  </span>
                  <span className="bs-name bs-name--l">{s.label}</span>
                </label>
              ))}
            </fieldset>
          ) : null}
          {running || failed ? (
            <div className="bs-notice" data-tone={failed ? 'problem' : undefined}>
              <p className="bs-kicker__t">{ww.command}</p>
              <pre className="bs-code" data-ended={failed}>
                ❯ {cmd}
              </pre>
              <button type="button" className="bs-link">
                {ui.actions.copy} ›
              </button>
            </div>
          ) : null}
          {running || failed ? <p className="bs-s2 bs-muted">{w.codeLine}</p> : null}
          <div className="bs-actions">
            <button
              type="button"
              className="bs-btn bs-btn--primary"
              disabled={(st.id === 'first-run' && !system) || running}
              aria-disabled={(st.id === 'first-run' && !system) || running}
              onClick={primary}
            >
              {st.primary}
              {running ? (
                <span className="bs-caret" aria-hidden="true">
                  ▌
                </span>
              ) : null}
            </button>
            {st.stop ? (
              <button
                type="button"
                className="bs-btn bs-btn--danger"
                onClick={() => go(wizardHref('first-run'))}
              >
                {st.stop}
              </button>
            ) : null}
          </div>
        </div>
        <Story id="bs-join" kicker={ww.live}>
          <ol className="bs-prog">
            {st.progress.map((q) => (
              <li key={q.name} data-s={q.status}>
                <span aria-hidden="true">{glyph(q.status)}</span>
                <span>
                  {q.name}
                  {q.status === 'active' ? (
                    <span className="bs-caret" aria-hidden="true">
                      {' '}
                      ▌
                    </span>
                  ) : null}
                </span>
              </li>
            ))}
          </ol>
        </Story>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------- run, runner

export function RunScreen(p: P) {
  const [q] = useSearchParams();
  const head = p.data.pages.run;
  return (
    <div className="bs-page">
      <header className="bs-pagehead">
        <Crumbs p={p} />
        {head.lead ? <p className="bs-deck">{head.lead}</p> : null}
      </header>
      <section className="bs-all bs-story">
        <div className="bs-part">
          <StepBoard
            env={envOf(p)}
            scope="run"
            subject={q.get('run') ?? undefined}
            id="bs-board-run"
          />
        </div>
      </section>
    </div>
  );
}

export function RunnerScreen(p: P) {
  const [q] = useSearchParams();
  const head = p.data.pages.runner;
  const env = envOf(p);
  const runner = q.get('runner') ?? undefined;
  const machine = runner?.replace(/-r\d+$/, '') ?? 'm-linux-1';
  return (
    <div className="bs-page">
      <header className="bs-pagehead">
        <Crumbs p={p} />
        {head.lead ? <p className="bs-deck">{head.lead}</p> : null}
      </header>
      <PartsLive env={env}>
        <section className="bs-all bs-story">
          <div className="bs-part">
            <StepBoard
              env={env}
              scope="runner"
              subject={runner}
              id="bs-board-runner"
              headingLevel={2}
            />
          </div>
        </section>
        <section className="bs-all bs-story">
          <div className="bs-part">
            <StepBoard
              env={env}
              scope="machine"
              subject={machine}
              id="bs-board-machine"
              headingLevel={2}
            />
          </div>
        </section>
      </PartsLive>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------- ux

function Preview({ own }: { own: boolean }) {
  if (own)
    return (
      <span className="bs-pv" aria-hidden="true">
        <span className="bs-pv__dbl" />
        <i className="bs-pv__name" />
        <i className="bs-pv__head" />
        <span className="bs-pv__cols">
          {[0, 1, 2].map((c) => (
            <span key={c}>
              <i />
              <i />
              <i />
              <i />
            </span>
          ))}
        </span>
      </span>
    );
  return (
    <span className="bs-pv bs-pv--g" aria-hidden="true">
      <i />
      <i />
      <i />
      <i />
    </span>
  );
}

const swVars = (s: ThemeSet['dark']) =>
  ({
    '--sw-0': s['bg-0'],
    '--sw-t': s.text,
    '--sw-a': s.accent,
    '--sw-ok': s.ok,
    '--sw-w': s.waiting,
    '--sw-p': s.problem,
    '--sw-n': s.note,
  }) as React.CSSProperties;

export function UxScreen(p: P) {
  const { data, ui } = p;
  const u = data.ux;
  const prefs = usePrefs();
  const go = useNavigate();
  const head = data.pages.ux;
  const own = layoutBySlug(prefs.layout);
  const themes = [
    {
      id: DEFAULT_THEME,
      name: `${own?.name ?? ''} ${ui.review.themeDefaultSuffix}`,
      set: own!.theme,
    },
    ...THEMES,
  ];
  const idx = TEXT_SIZE_STEPS.indexOf(prefs.textSize as (typeof TEXT_SIZE_STEPS)[number]);
  const step = (d: number) => {
    const n = TEXT_SIZE_STEPS[Math.max(0, Math.min(TEXT_SIZE_STEPS.length - 1, idx + d))];
    if (n !== undefined) prefs.setTextSize(n);
  };
  return (
    <div className="bs-page">
      <PageHead title={head.title} lead={head.lead} cli={null} />
      <Story id="bs-ux-layout" className="bs-all" kicker={u.layout.title}>
        <p className="bs-muted">{u.layout.help}</p>
        <div className="bs-ads bs-mt12" role="radiogroup" aria-label={u.layout.title}>
          {data.layouts.map((l) => {
            const cur = l.slug === prefs.layout;
            return (
              <button
                key={l.slug}
                type="button"
                role="radio"
                aria-checked={cur}
                className="bs-ad"
                onClick={() => {
                  prefs.setLayout(l.slug);
                  go(layoutPath(l.slug, 'ux'));
                }}
              >
                {cur ? <span className="bs-ad__cur">✓ {u.current}</span> : null}
                <Preview own={l.slug === 'broadsheet'} />
                <span className="bs-ad__name">{l.name}</span>
                <span className="bs-ad__d">{l.description}</span>
              </button>
            );
          })}
        </div>
      </Story>
      <Story id="bs-ux-theme" className="bs-all" kicker={u.theme.title}>
        <p className="bs-muted">{u.theme.help}</p>
        <div className="bs-ads bs-ads--themes bs-mt12">
          {themes.map((t) => (
            <div key={t.id} className="bs-themecard" role="group" aria-label={t.name}>
              <span className="bs-themecard__name">{t.name}</span>
              <div className="bs-sides">
                {(['dark', 'light'] as const).map((side) => {
                  const on = prefs.theme === t.id && prefs.modeChoice === side;
                  const s = t.set[side];
                  return (
                    <label key={side} className="bs-tile" style={swVars(s)}>
                      <input
                        type="radio"
                        name="bs-theme"
                        checked={on}
                        onChange={() => {
                          prefs.setTheme(t.id);
                          prefs.setModeChoice(side);
                        }}
                        aria-label={`${t.name} ${u.sides[side]}`}
                      />
                      <span className="bs-tile__body">
                        <span className="bs-tile__w">
                          {on ? '✓ ' : ''}
                          {u.sides[side]}
                        </span>
                        <span className="bs-tile__l1" />
                        <span className="bs-tile__l2" />
                        <span className="bs-tile__bar" />
                        <span className="bs-tile__g" aria-hidden="true">
                          <span>✓</span>
                          <span>◷</span>
                          <span>✕</span>
                          <span>●</span>
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </Story>
      <div className="bs-ux3">
        <Story id="bs-ux-graphs" kicker={u.graphs.label}>
          <p className="bs-muted">{u.graphs.help}</p>
          {u.graphs.choices.map((c) => (
            <label key={c.value} className="bs-radiorow">
              <input
                type="radio"
                name="bs-graphs"
                checked={prefs.graphs === c.value}
                onChange={() =>
                  prefs.setGraphs(c.value === 'dotted' ? 'dotted' : 'blocks')
                }
              />
              <span className="bs-mark" aria-hidden="true">
                {prefs.graphs === c.value ? '(•)' : '( )'}
              </span>
              <span>{c.label}</span>
              <span aria-hidden="true">{c.value === 'dotted' ? '▓▓▓░' : '▮▮▮▯'}</span>
            </label>
          ))}
        </Story>
        <Story id="bs-ux-size" kicker={u.textSize.label}>
          <p className="bs-muted">{u.textSize.help}</p>
          <div className="bs-size">
            <button
              type="button"
              aria-label={ui.broadsheet.smaller}
              onClick={() => step(-1)}
              disabled={idx <= 0}
            >
              −
            </button>
            <span className="bs-figure">{prefs.textSize}%</span>
            <button
              type="button"
              aria-label={ui.broadsheet.larger}
              onClick={() => step(1)}
              disabled={idx >= TEXT_SIZE_STEPS.length - 1}
            >
              +
            </button>
          </div>
          {head.lead ? <p className="bs-specimen">{head.lead}</p> : null}
        </Story>
        <Story id="bs-ux-mode" kicker={u.mode.label}>
          <p className="bs-muted">{u.mode.help}</p>
          <div role="radiogroup" aria-label={u.mode.label}>
            {u.mode.choices.map((c) => (
              <label key={c.value} className="bs-modeword">
                <input
                  type="radio"
                  name="bs-mode"
                  checked={prefs.modeChoice === c.value}
                  onChange={() =>
                    prefs.setModeChoice(
                      c.value === 'light'
                        ? 'light'
                        : c.value === 'system'
                          ? 'system'
                          : 'dark',
                    )
                  }
                />
                {c.label}
              </label>
            ))}
          </div>
        </Story>
      </div>
    </div>
  );
}
