// Settings > UX in Greenhouse: layouts are packets on a rack, themes are pots of colour, and graphs, text size and
// mode are one segmented row each. Each choice is saved at once by the shell's preferences.
import type { CSSProperties } from 'react';
import { useNavigate } from 'react-router-dom';
import { TEXT_SIZE_STEPS } from '@crsp/ui';
import { DEFAULT_THEME, usePrefs } from '../../kit/theme.tsx';
import { THEMES, type ThemeVars } from '../../themes.ts';
import { layoutPath } from '../../routes.ts';
import { LAYOUTS, layoutBySlug } from '../registry.ts';
import type { P } from './common.tsx';
import { Tag, Tray } from './parts.tsx';

const potVars = (v: ThemeVars): CSSProperties =>
  ({
    '--pt-lip': v.accent,
    '--pt-body': v['bg-1'],
    '--pt-text': v.text,
    '--pt-ok': v.ok,
    '--pt-wait': v.waiting,
    '--pt-bad': v.problem,
    '--pt-line': v.divider,
  }) as CSSProperties;

/** A small live preview of a layout, drawn with the theme in force. */
function Preview() {
  return (
    <span className="gh-pv" aria-hidden="true">
      <i className="gh-pv__bar" />
      <i className="gh-pv__side" />
      <i className="gh-pv__tray" />
      <i className="gh-pv__tray" />
      <i className="gh-pv__lip" />
    </span>
  );
}

export function Ux(p: P) {
  const { data, ui } = p;
  const u = data.ux;
  const prefs = usePrefs();
  const go = useNavigate();
  const own = layoutBySlug(prefs.layout);
  const themes = [
    {
      id: DEFAULT_THEME,
      name: `${own?.name ?? ''} ${ui.review.themeDefaultSuffix}`,
      set: own?.theme ?? LAYOUTS[0]!.theme,
    },
    ...THEMES,
  ];
  return (
    <div className="gh-ux">
      <Tray id="gh-ux-layout" title={u.layout.title} cli={u.layout.cli}>
        <p className="gh-quiet">{u.layout.help}</p>
        <div role="radiogroup" aria-label={u.layout.title} className="gh-packets">
          {LAYOUTS.map((l) => {
            const current = l.slug === prefs.layout;
            return (
              <button
                key={l.slug}
                type="button"
                role="radio"
                aria-checked={current}
                className="gh-packet"
                onClick={() => {
                  prefs.setLayout(l.slug);
                  go(layoutPath(l.slug, 'ux'));
                }}
              >
                <span className="gh-packet__fold" aria-hidden="true">
                  ○
                </span>
                <span className="gh-packet__name">{l.name}</span>
                <Preview />
                <span className="gh-packet__text">{l.description}</span>
                <span className="gh-small gh-quiet">
                  {ui.review.designBy}: {ui.review.models[l.design]} · {ui.review.codeBy}:{' '}
                  {ui.review.models[l.code]}
                </span>
                {current ? (
                  <Tag role="ok" glyph="✓">
                    {u.current}
                  </Tag>
                ) : null}
              </button>
            );
          })}
        </div>
      </Tray>
      <Tray id="gh-ux-theme" title={u.theme.title} cli={u.theme.cli}>
        <p className="gh-quiet">{u.theme.help}</p>
        <div role="radiogroup" aria-label={u.theme.title} className="gh-pots">
          {themes.map((t) => (
            <div key={t.id} className="gh-potset">
              <span className="gh-potset__name">{t.name}</span>
              <span className="gh-potset__pair">
                {(['dark', 'light'] as const).map((m) => {
                  const on = prefs.theme === t.id && prefs.mode === m;
                  return (
                    <button
                      key={m}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      aria-label={`${t.name} ${u.sides[m]}`}
                      className="gh-pot-btn"
                      style={potVars(t.set[m])}
                      onClick={() => {
                        prefs.setTheme(t.id);
                        prefs.setModeChoice(m);
                      }}
                    >
                      <span className="gh-pot-btn__check" aria-hidden="true">
                        {on ? '✓' : ' '}
                      </span>
                      <span className="gh-pot-btn__lip" aria-hidden="true" />
                      <span className="gh-pot-btn__body" aria-hidden="true">
                        <span className="gh-pot-btn__aa">Aa</span>
                        <span className="gh-pot-btn__dots">
                          <i data-d="ok" />
                          <i data-d="wait" />
                          <i data-d="bad" />
                        </span>
                      </span>
                    </button>
                  );
                })}
              </span>
            </div>
          ))}
        </div>
      </Tray>
      <div className="gh-trio">
        <Tray id="gh-ux-graphs" title={u.graphs.label}>
          <p className="gh-quiet">{u.graphs.help}</p>
          <div role="radiogroup" aria-label={u.graphs.label} className="gh-segment">
            {u.graphs.choices.map((c) => (
              <button
                key={c.value}
                type="button"
                role="radio"
                aria-checked={prefs.graphs === c.value}
                className="gh-segment__item"
                onClick={() =>
                  prefs.setGraphs(c.value === 'dotted' ? 'dotted' : 'blocks')
                }
              >
                {c.label}
              </button>
            ))}
          </div>
        </Tray>
        <Tray id="gh-ux-text" title={u.textSize.label}>
          <p className="gh-quiet">{u.textSize.help}</p>
          <div role="radiogroup" aria-label={u.textSize.label} className="gh-segment">
            {TEXT_SIZE_STEPS.map((n) => (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={prefs.textSize === n}
                className="gh-segment__item"
                onClick={() => prefs.setTextSize(n)}
              >
                {n}%
              </button>
            ))}
          </div>
        </Tray>
        <Tray id="gh-ux-mode" title={u.mode.label}>
          <p className="gh-quiet">{u.mode.help}</p>
          <div role="radiogroup" aria-label={u.mode.label} className="gh-segment">
            {u.mode.choices.map((c) => (
              <button
                key={c.value}
                type="button"
                role="radio"
                aria-checked={prefs.modeChoice === c.value}
                className="gh-segment__item"
                onClick={() =>
                  prefs.setModeChoice(
                    c.value === 'light'
                      ? 'light'
                      : c.value === 'system'
                        ? 'system'
                        : 'dark',
                  )
                }
              >
                {c.label}
              </button>
            ))}
          </div>
        </Tray>
      </div>
    </div>
  );
}
