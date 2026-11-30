// Settings > UX: each layout is a small torn receipt, the themes are a paper sample book, and graphs, text size and
// mode are till keys. Each choice is saved at once by the shell's preferences.
import type { CSSProperties } from 'react';
import { useNavigate } from 'react-router-dom';
import { TEXT_SIZE_STEPS } from '@crsp/ui';
import { DEFAULT_THEME, usePrefs } from '../../kit/theme.tsx';
import { THEMES, type ThemeVars } from '../../themes.ts';
import { layoutPath } from '../../routes.ts';
import { LAYOUTS, layoutBySlug } from '../registry.ts';
import { Cols, Letterhead } from './common.tsx';
import { Items, Slip, Stamp, Wide, useLedger } from './paper.tsx';

const chipVars = (v: ThemeVars): CSSProperties =>
  ({ '--sw-bg': v['bg-1'], '--sw-text': v.text, '--sw-dot': v.accent }) as CSSProperties;

/** A small live preview of a layout, drawn with the theme in force. */
function Preview({ slug }: { slug: string }) {
  return (
    <span className="lg-pv" data-layout={slug} aria-hidden="true">
      <i className="lg-pv__bar" />
      <i className="lg-pv__keys" />
      <span className="lg-pv__paper">
        <i />
        <i />
        <i />
      </span>
      <span className="lg-pv__paper">
        <i />
        <i />
      </span>
    </span>
  );
}

export function Ux() {
  const { props } = useLedger();
  const { data, ui } = props;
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
  const side = prefs.mode;
  return (
    <>
      <Cols>
        <Letterhead />
      </Cols>
      <Wide id="lg-ux-layout" title={u.layout.title}>
        <p className="lg-detail">{u.layout.help}</p>
        <div role="radiogroup" aria-label={u.layout.title} className="lg-cards">
          {LAYOUTS.map((l) => {
            const current = l.slug === prefs.layout;
            return (
              <button
                key={l.slug}
                type="button"
                role="radio"
                aria-checked={current}
                className="lg-card"
                onClick={() => {
                  prefs.setLayout(l.slug);
                  go(layoutPath(l.slug, 'ux'));
                }}
              >
                <span className="lg-card__top">
                  <b>{l.name}</b>
                  {current ? (
                    <Stamp kind="ok" glyph="✓" small>
                      {u.current}
                    </Stamp>
                  ) : null}
                </span>
                <i className="lg-rule" data-kind="dots" aria-hidden="true" />
                <Preview slug={l.slug} />
                <span className="lg-detail">{l.description}</span>
                <span className="lg-detail lg-card__credit">
                  {ui.review.designBy}: {ui.review.models[l.design]} · {ui.review.codeBy}:{' '}
                  {ui.review.models[l.code]}
                </span>
              </button>
            );
          })}
        </div>
      </Wide>
      <Cols>
        <Slip id="lg-ux-theme" title={u.theme.title}>
          <p className="lg-detail">{u.theme.help}</p>
          <div role="radiogroup" aria-label={u.theme.title}>
            <Items>
              {themes.map((t) => (
                <li key={t.id} className="lg-item">
                  <span className="lg-row lg-item__t">
                    <span className="lg-row__name">{t.name}</span>
                    <i className="lg-lead" aria-hidden="true" />
                    <span className="lg-chips">
                      {(['dark', 'light'] as const).map((m) => {
                        const on = prefs.theme === t.id && side === m;
                        return (
                          <button
                            key={m}
                            type="button"
                            role="radio"
                            aria-checked={on}
                            aria-label={`${t.name} ${u.sides[m]}`}
                            className="lg-chip"
                            style={chipVars(t.set[m])}
                            onClick={() => {
                              prefs.setTheme(t.id);
                              prefs.setModeChoice(m);
                            }}
                          >
                            Aa <span aria-hidden="true">{on ? '✓' : '●'}</span>
                          </button>
                        );
                      })}
                    </span>
                  </span>
                </li>
              ))}
            </Items>
          </div>
        </Slip>
        <Slip id="lg-ux-graphs" title={u.graphs.label}>
          <p className="lg-detail">{u.graphs.help}</p>
          <div role="radiogroup" aria-label={u.graphs.label} className="lg-keys">
            {u.graphs.choices.map((c) => (
              <button
                key={c.value}
                type="button"
                role="radio"
                aria-checked={prefs.graphs === c.value}
                className="lg-key"
                onClick={() =>
                  prefs.setGraphs(c.value === 'dotted' ? 'dotted' : 'blocks')
                }
              >
                {c.label}
              </button>
            ))}
          </div>
        </Slip>
        <Slip id="lg-ux-text" title={u.textSize.label}>
          <p className="lg-detail">{u.textSize.help}</p>
          <div role="radiogroup" aria-label={u.textSize.label} className="lg-keys">
            {TEXT_SIZE_STEPS.map((n) => (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={prefs.textSize === n}
                className="lg-key"
                onClick={() => prefs.setTextSize(n)}
              >
                {n}%
              </button>
            ))}
          </div>
        </Slip>
        <Slip id="lg-ux-mode" title={u.mode.label}>
          <p className="lg-detail">{u.mode.help}</p>
          <div role="radiogroup" aria-label={u.mode.label} className="lg-keys">
            {u.mode.choices.map((c) => (
              <button
                key={c.value}
                type="button"
                role="radio"
                aria-checked={prefs.modeChoice === c.value}
                className="lg-key"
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
        </Slip>
      </Cols>
    </>
  );
}
