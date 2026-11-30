// Tree: Settings > UX, drawn as the layout draws everything: an outline. Layouts are rows of a tree with a small
// preview; themes are rows with a dark and a light swatch pair; graphs, text size and mode are segmented switches.
// Each choice is saved at once and applies at once. Words come from data.ux and ui.
import type { CSSProperties } from 'react';
import { useNavigate } from 'react-router-dom';
import { TEXT_SIZE_STEPS } from '@crsp/ui';
import { DEFAULT_THEME, usePrefs } from '../../kit/theme.tsx';
import type { LayoutProps } from '../../screens.ts';
import { THEMES, type ThemeSet } from '../../themes.ts';
import { layoutPath } from '../../routes.ts';
import { layoutBySlug } from '../registry.ts';

/** The colours of a swatch, as CSS variables that carry data values. */
const swatchVars = (set: ThemeSet['dark']): CSSProperties =>
  ({
    '--sw-0': set['bg-0'],
    '--sw-1': set['bg-1'],
    '--sw-2': set.accent,
    '--sw-3': set.ok,
    '--sw-4': set.waiting,
    '--sw-5': set.problem,
  }) as CSSProperties;

function Swatch({ set, word }: { set: ThemeSet['dark']; word: string }) {
  return (
    <span className="c11-sw" style={swatchVars(set)}>
      <span className="c11-sw__chips" aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
        <i />
        <i />
      </span>
      <span className="c11-sw__word">{word}</span>
    </span>
  );
}

/** A small live preview, drawn with the theme in force: two outlines and a gutter, as the Pool tree draws them. */
function Preview() {
  return (
    <span className="c11-pv" aria-hidden="true">
      <span className="c11-pv__col">
        <i data-tone="ok" />
        <i data-tone="info" />
        <i data-tone="warn" />
      </span>
      <span className="c11-pv__gut">
        <b data-tone="info" />
        <b data-tone="warn" />
      </span>
      <span className="c11-pv__col">
        <i data-tone="ok" />
        <i data-tone="info" />
        <i data-tone="problem" />
      </span>
    </span>
  );
}

export function Ux({ p }: { p: LayoutProps }) {
  const { data, ui } = p;
  const u = data.ux;
  const prefs = usePrefs();
  const go = useNavigate();
  const own = layoutBySlug(prefs.layout);
  const themes = [
    {
      id: DEFAULT_THEME,
      name: `${own?.name ?? ''} ${ui.review.themeDefaultSuffix}`,
      set: own!.theme,
    },
    ...THEMES,
  ];
  const seg = <T extends string | number>(
    label: string,
    help: string,
    choices: readonly { value: T; label: string }[],
    now: T,
    set: (v: T) => void,
  ) => (
    <div className="c11-ux__field">
      <h3 className="c11-ux__h3">
        <span aria-hidden="true">├─ </span>
        {label}
      </h3>
      <p className="c11-dim">{help}</p>
      <div role="group" aria-label={label} className="c11-seg">
        {choices.map((c) => (
          <button
            key={String(c.value)}
            type="button"
            className="c11-seg__b"
            aria-pressed={now === c.value}
            onClick={() => set(c.value)}
          >
            {c.label}
          </button>
        ))}
      </div>
    </div>
  );
  return (
    <div className="c11-ux">
      <section className="c11-local" aria-labelledby="c11-ux-layout">
        <h2 id="c11-ux-layout" className="c11-map__title">
          <span aria-hidden="true">┌─ </span>
          {u.layout.title}
        </h2>
        <p className="c11-dim">{u.layout.help}</p>
        <ul className="c11-ux__tree">
          {data.layouts.map((l, i) => {
            const current = l.slug === prefs.layout;
            return (
              <li key={l.slug}>
                <button
                  type="button"
                  className="c11-ux__row"
                  aria-pressed={current}
                  onClick={() => {
                    prefs.setLayout(l.slug);
                    go(layoutPath(l.slug, 'ux'));
                  }}
                >
                  <span aria-hidden="true" className="c11-guide">
                    {i === data.layouts.length - 1 ? '└─ ' : '├─ '}
                  </span>
                  <Preview />
                  <span className="c11-ux__text">
                    <span className="c11-name">
                      <span aria-hidden="true">{current ? '✓ ' : '○ '}</span>
                      {l.name}
                      {current ? ` (${u.current})` : ''}
                    </span>
                    <span className="c11-dim">{l.description}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="c11-local" aria-labelledby="c11-ux-theme">
        <h2 id="c11-ux-theme" className="c11-map__title">
          <span aria-hidden="true">├─ </span>
          {u.theme.title}
        </h2>
        <p className="c11-dim">{u.theme.help}</p>
        <ul className="c11-ux__tree" role="radiogroup" aria-label={u.theme.title}>
          {themes.map((t, i) => {
            const current = prefs.theme === t.id;
            return (
              <li key={t.id}>
                <button
                  type="button"
                  role="radio"
                  aria-checked={current}
                  className="c11-ux__row c11-ux__row--theme"
                  aria-pressed={undefined}
                  data-on={current ? 'true' : undefined}
                  onClick={() => prefs.setTheme(t.id)}
                >
                  <span aria-hidden="true" className="c11-guide">
                    {i === themes.length - 1 ? '└─ ' : '├─ '}
                  </span>
                  <span className="c11-name">
                    <span aria-hidden="true">{current ? '✓ ' : '○ '}</span>
                    {t.name}
                  </span>
                  <Swatch set={t.set.dark} word={u.sides.dark} />
                  <Swatch set={t.set.light} word={u.sides.light} />
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="c11-local" aria-labelledby="c11-ux-more">
        <h2 id="c11-ux-more" className="c11-map__title">
          <span aria-hidden="true">└─ </span>
          <span id="c11-ux-more-t">
            {u.graphs.label} · {u.textSize.label} · {u.mode.label}
          </span>
        </h2>
        {seg(
          u.graphs.label,
          u.graphs.help,
          u.graphs.choices.map((c) => ({
            value: c.value as 'blocks' | 'dotted',
            label: c.label,
          })),
          prefs.graphs,
          (v) => prefs.setGraphs(v),
        )}
        {seg(
          u.textSize.label,
          u.textSize.help,
          TEXT_SIZE_STEPS.map((n) => ({ value: n, label: `${n}%` })),
          prefs.textSize,
          (v) => prefs.setTextSize(v),
        )}
        {seg(
          u.mode.label,
          u.mode.help,
          u.mode.choices.map((c) => ({
            value: c.value as 'system' | 'dark' | 'light',
            label: c.label,
          })),
          prefs.modeChoice,
          (v) => prefs.setModeChoice(v),
        )}
      </section>
    </div>
  );
}
