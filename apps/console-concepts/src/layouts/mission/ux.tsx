// Mission Control: Settings > UX, drawn as a control panel. Layouts are switch panels with a lit lamp on the one in
// force; themes are rows of lamp swatches (a dark and a light pair); the three choices are segmented switches.
// Words come from data.ux and data.layouts; colours only from the --t-* variables (the swatches carry the values
// of the theme they show as CSS variables, the same way the baseline does).
import type { CSSProperties } from 'react';
import { useNavigate } from 'react-router-dom';
import { TEXT_SIZE_STEPS } from '@crsp/ui';
import { DEFAULT_THEME, usePrefs } from '../../kit/theme.tsx';
import { layoutPath } from '../../routes.ts';
import type { ThemeSet } from '../../themes.ts';
import { THEMES } from '../../themes.ts';
import { layoutBySlug } from '../registry.ts';
import { Lamp, Panel } from './parts.tsx';
import type { P } from './screens.tsx';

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
    <span className="c10-uxsw" style={swatchVars(set)}>
      <span className="c10-uxsw__word">{word}</span>
      <span className="c10-uxsw__lamps" aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
        <i />
      </span>
    </span>
  );
}

/** A small console drawn with the theme in force: a banner strip, three counters, two rows. */
function Mini() {
  return (
    <span className="c10-uxmini" aria-hidden="true">
      <span className="c10-uxmini__banner" />
      <span className="c10-uxmini__counters">
        <i data-tone="ok" />
        <i data-tone="warn" />
        <i data-tone="problem" />
      </span>
      <span className="c10-uxmini__rows">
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
    <div className="c10-wall c10-ux" data-screen="ux">
      <Panel
        id="c10-ux-layout"
        head={u.layout}
        cliLabel={cli}
        className="c10-ux__layouts"
      >
        <p className="c10-ux__help">{u.layout.help}</p>
        <ul className="c10-ux__cards">
          {data.layouts.map((l) => {
            const current = l.slug === prefs.layout;
            return (
              <li key={l.slug}>
                <button
                  type="button"
                  className="c10-ux__card"
                  aria-pressed={current}
                  data-tone={current ? 'ok' : undefined}
                  onClick={() => {
                    prefs.setLayout(l.slug);
                    go(layoutPath(l.slug, 'ux'));
                  }}
                >
                  <Mini />
                  <span className="c10-ux__name">
                    <Lamp tone={current ? 'ok' : 'off'} pulse={false}>
                      {l.name}
                    </Lamp>
                    {current ? <b>{u.current}</b> : null}
                  </span>
                  <span className="c10-ux__desc">{l.description}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </Panel>
      <Panel id="c10-ux-theme" head={u.theme} cliLabel={cli} className="c10-ux__themes">
        <fieldset className="c10-ux__set">
          <legend className="kit-sr">{u.theme.title}</legend>
          <p className="c10-ux__help">{u.theme.help}</p>
          <ul className="c10-ux__list">
            {themes.map((t) => (
              <li key={t.id}>
                <label className="c10-ux__theme" data-on={prefs.theme === t.id}>
                  <input
                    type="radio"
                    name="ux-theme"
                    value={t.id}
                    checked={prefs.theme === t.id}
                    onChange={() => prefs.setTheme(t.id)}
                  />
                  <span className="c10-ux__tname">{t.name}</span>
                  <Swatch set={t.set.dark} word={u.sides.dark} />
                  <Swatch set={t.set.light} word={u.sides.light} />
                </label>
              </li>
            ))}
          </ul>
        </fieldset>
      </Panel>
      <div className="c10-ux__three">
        <fieldset className="c10-ux__set c10-panel">
          <legend>{u.graphs.label}</legend>
          <p className="c10-ux__help">{u.graphs.help}</p>
          <div className="c10-ux__opts">
            {u.graphs.choices.map((c) => (
              <label key={c.value} className="c10-ux__opt">
                <input
                  type="radio"
                  name="ux-graphs"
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
        <fieldset className="c10-ux__set c10-panel">
          <legend>{u.textSize.label}</legend>
          <p className="c10-ux__help">{u.textSize.help}</p>
          <div className="c10-ux__opts">
            {TEXT_SIZE_STEPS.map((n) => (
              <label key={n} className="c10-ux__opt">
                <input
                  type="radio"
                  name="ux-text"
                  value={n}
                  checked={prefs.textSize === n}
                  onChange={() => prefs.setTextSize(n)}
                />
                <span>{n}%</span>
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset className="c10-ux__set c10-panel">
          <legend>{u.mode.label}</legend>
          <p className="c10-ux__help">{u.mode.help}</p>
          <div className="c10-ux__opts">
            {u.mode.choices.map((c) => (
              <label key={c.value} className="c10-ux__opt">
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
                <span>{c.label}</span>
              </label>
            ))}
          </div>
        </fieldset>
      </div>
    </div>
  );
}
