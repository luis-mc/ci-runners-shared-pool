// Settings > UX in the radar's own style (LOOK78): the layouts are scope cards with a small live preview, the themes are
// scope tiles with a dark and a light swatch pair, the three other choices are the radar's segmented buttons. Each
// choice is saved at once by the shell's preferences and applies to the whole app at once.
import type { CSSProperties } from 'react';
import { useNavigate } from 'react-router-dom';
import { TEXT_SIZE_STEPS } from '@crsp/ui';
import type { ConceptProps } from '../../screens.ts';
import { DEFAULT_THEME, usePrefs } from '../../kit/theme.tsx';
import { layoutBySlug } from '../registry.ts';
import { layoutPath } from '../../routes.ts';
import { THEMES, type ThemeSet } from '../../themes.ts';
import { Section } from './parts.tsx';

type P = Pick<ConceptProps, 'data' | 'ui'>;

/** The six colours of a swatch, as CSS variables that carry data values. */
const swatchVars = (set: ThemeSet['dark']): CSSProperties =>
  ({
    '--sw-0': set['bg-0'],
    '--sw-t': set.text,
    '--sw-1': set['bg-1'],
    '--sw-2': set.accent,
    '--sw-3': set.ok,
    '--sw-4': set.waiting,
    '--sw-5': set.problem,
  }) as CSSProperties;

function Swatch({ set, word }: { set: ThemeSet['dark']; word: string }) {
  return (
    <span className="c14-sw" style={swatchVars(set)}>
      <span className="c14-sw__word">{word}</span>
      <span className="c14-sw__dots" aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
        <i />
      </span>
    </span>
  );
}

/** A small preview of a layout, drawn with the theme in force. */
function Preview({ slug }: { slug: string }) {
  return (
    <span className="c14-pv" data-layout={slug} aria-hidden="true">
      <span className="c14-pv__bar" />
      <span className="c14-pv__menu">
        <i />
        <i />
        <i />
      </span>
      <span className="c14-pv__tiles">
        <i data-tone="ok" />
        <i data-tone="warn" />
        <i data-tone="problem" />
      </span>
      <span className="c14-pv__rows">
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
  const themes = [
    {
      id: DEFAULT_THEME,
      name: `${own?.name ?? ''} ${ui.review.themeDefaultSuffix}`,
      set: own!.theme,
    },
    ...THEMES,
  ];
  return (
    <>
      <Section head={u.layout} id="c14-ux-layout" cliLabel={cli}>
        <p className="c14-hint">{u.layout.help}</p>
        <ul className="c14-ux-layouts">
          {data.layouts.map((l) => {
            const current = l.slug === prefs.layout;
            return (
              <li key={l.slug}>
                <button
                  type="button"
                  className="c14-ux-card"
                  aria-pressed={current}
                  onClick={() => {
                    prefs.setLayout(l.slug);
                    go(layoutPath(l.slug, 'ux'));
                  }}
                >
                  <Preview slug={l.slug} />
                  <span className="c14-ux-card__name">
                    <span aria-hidden="true">{current ? '◉' : '○'}</span> {l.name}
                    {current ? <span className="c14-dim"> ({u.current})</span> : null}
                  </span>
                  <span className="c14-dim">{l.description}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </Section>
      <Section head={u.theme} id="c14-ux-theme" cliLabel={cli}>
        <fieldset className="c14-ux-field">
          <legend>{u.theme.title}</legend>
          <p className="c14-hint">{u.theme.help}</p>
          <ul className="c14-ux-themes">
            {themes.map((t) => (
              <li key={t.id}>
                <label className="c14-ux-theme" data-on={prefs.theme === t.id}>
                  <input
                    type="radio"
                    name="c14-ux-theme"
                    value={t.id}
                    checked={prefs.theme === t.id}
                    onChange={() => prefs.setTheme(t.id)}
                  />
                  <span className="c14-ux-theme__name">
                    <span aria-hidden="true">{prefs.theme === t.id ? '◉' : '○'}</span>{' '}
                    {t.name}
                  </span>
                  <Swatch set={t.set.dark} word={u.sides.dark} />
                  <Swatch set={t.set.light} word={u.sides.light} />
                </label>
              </li>
            ))}
          </ul>
        </fieldset>
      </Section>
      <div className="c14-ux-row">
        <fieldset className="c14-ux-field">
          <legend>{u.graphs.label}</legend>
          <p className="c14-hint">{u.graphs.help}</p>
          <div className="c14-ux-opts">
            {u.graphs.choices.map((c) => (
              <label key={c.value} className="c14-ux-opt">
                <input
                  type="radio"
                  name="c14-ux-graphs"
                  value={c.value}
                  checked={prefs.graphs === c.value}
                  onChange={() =>
                    prefs.setGraphs(c.value === 'dotted' ? 'dotted' : 'blocks')
                  }
                />
                <span>{c.label}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset className="c14-ux-field">
          <legend>{u.textSize.label}</legend>
          <p className="c14-hint">{u.textSize.help}</p>
          <div className="c14-ux-opts">
            {TEXT_SIZE_STEPS.map((n) => (
              <label key={n} className="c14-ux-opt">
                <input
                  type="radio"
                  name="c14-ux-text"
                  value={n}
                  checked={prefs.textSize === n}
                  onChange={() => prefs.setTextSize(n)}
                />
                <span>{n}%</span>
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset className="c14-ux-field">
          <legend>{u.mode.label}</legend>
          <p className="c14-hint">{u.mode.help}</p>
          <div className="c14-ux-opts">
            {u.mode.choices.map((c) => (
              <label key={c.value} className="c14-ux-opt">
                <input
                  type="radio"
                  name="c14-ux-mode"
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
                <span>{c.label}</span>
              </label>
            ))}
          </div>
        </fieldset>
      </div>
    </>
  );
}
