// Settings > UX in the plain baseline: the layout, the theme, the graphs, the text size and the mode. Each choice is
// saved at once and applies to the whole app at once. A layout draws this page in its own style from the same data.
import type { CSSProperties } from 'react';
import { useNavigate } from 'react-router-dom';
import { TEXT_SIZE_STEPS } from '@crsp/ui';
import type { ConceptProps } from '../screens.ts';
import { DEFAULT_THEME, usePrefs } from '../kit/theme.tsx';
import { layoutBySlug } from '../layouts/registry.ts';
import { layoutPath } from '../routes.ts';
import { THEMES, type ThemeSet } from '../themes.ts';
import { Section } from './parts.tsx';

type P = Pick<ConceptProps, 'data' | 'ui'>;

/** The five colours of a swatch, as CSS variables that carry data values. */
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
    <span className="cn-bl-swatch" style={swatchVars(set)}>
      <span className="cn-bl-swatch__word">{word}</span>
      <span className="cn-bl-swatch__chips" aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
        <i />
        <i />
      </span>
    </span>
  );
}

/** A small live preview of a layout, drawn with the theme in force (the --t-* variables). */
function Preview({ slug }: { slug: string }) {
  return (
    <span className="cn-bl-pv" data-layout={slug} aria-hidden="true">
      <span className="cn-bl-pv__bar" />
      <span className="cn-bl-pv__menu">
        <i />
        <i />
        <i />
      </span>
      <span className="cn-bl-pv__tiles">
        <i data-tone="ok" />
        <i data-tone="waiting" />
        <i data-tone="problem" />
      </span>
      <span className="cn-bl-pv__rows">
        <i />
        <i />
      </span>
    </span>
  );
}

export function Ux({ data, ui }: P) {
  const u = data.ux;
  const prefs = usePrefs();
  const go = useNavigate();
  const cli = ui.shell.cli;
  const own = layoutBySlug(prefs.layout);
  return (
    <>
      <Section head={u.layout} id="bl-ux-layout" cliLabel={cli}>
        <p>{u.layout.help}</p>
        <ul className="cn-bl-uxlayouts">
          {data.layouts.map((l) => {
            const current = l.slug === prefs.layout;
            return (
              <li key={l.slug}>
                <button
                  type="button"
                  className="cn-bl-uxcard"
                  aria-pressed={current}
                  onClick={() => {
                    prefs.setLayout(l.slug);
                    go(layoutPath(l.slug, 'ux'));
                  }}
                >
                  <Preview slug={l.slug} />
                  <span className="cn-bl-uxcard__name">
                    {current ? '✓ ' : ''}
                    {l.name}
                    {current ? ` (${u.current})` : ''}
                  </span>
                  <span>{l.description}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </Section>
      <Section head={u.theme} id="bl-ux-theme" cliLabel={cli}>
        <fieldset className="cn-bl-uxfield">
          <legend>{u.theme.title}</legend>
          <p>{u.theme.help}</p>
          <ul className="cn-bl-uxthemes">
            {[
              {
                id: DEFAULT_THEME,
                name: `${own?.name ?? ''} ${ui.review.themeDefaultSuffix}`,
                set: own!.theme,
              },
              ...THEMES,
            ].map((t) => (
              <li key={t.id}>
                <label className="cn-bl-uxtheme">
                  <input
                    type="radio"
                    name="ux-theme"
                    value={t.id}
                    checked={prefs.theme === t.id}
                    onChange={() => prefs.setTheme(t.id)}
                  />
                  <span className="cn-bl-uxtheme__name">{t.name}</span>
                  <Swatch set={t.set.dark} word={u.sides.dark} />
                  <Swatch set={t.set.light} word={u.sides.light} />
                </label>
              </li>
            ))}
          </ul>
        </fieldset>
      </Section>
      <div className="cn-bl-uxrow">
        <fieldset className="cn-bl-uxfield">
          <legend>{u.graphs.label}</legend>
          <p>{u.graphs.help}</p>
          {u.graphs.choices.map((c) => (
            <label key={c.value} className="cn-bl-uxopt">
              <input
                type="radio"
                name="ux-graphs"
                value={c.value}
                checked={prefs.graphs === c.value}
                onChange={() =>
                  prefs.setGraphs(c.value === 'dotted' ? 'dotted' : 'blocks')
                }
              />
              {c.label}
            </label>
          ))}
        </fieldset>
        <fieldset className="cn-bl-uxfield">
          <legend>{u.textSize.label}</legend>
          <p>{u.textSize.help}</p>
          {TEXT_SIZE_STEPS.map((n) => (
            <label key={n} className="cn-bl-uxopt">
              <input
                type="radio"
                name="ux-text"
                value={n}
                checked={prefs.textSize === n}
                onChange={() => prefs.setTextSize(n)}
              />
              {n}%
            </label>
          ))}
        </fieldset>
        <fieldset className="cn-bl-uxfield">
          <legend>{u.mode.label}</legend>
          <p>{u.mode.help}</p>
          {u.mode.choices.map((c) => (
            <label key={c.value} className="cn-bl-uxopt">
              <input
                type="radio"
                name="ux-mode"
                value={c.value}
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
        </fieldset>
      </div>
    </>
  );
}
