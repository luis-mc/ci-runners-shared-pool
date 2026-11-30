// Blueprint: Settings > UX. Layout cards are thumbnail sheets, themes are colour plates, the three small choices are a
// pair of sample bars, a stepper with a dimension line and a three-cell switch. Each choice applies at once.
import type { CSSProperties } from 'react';
import { useNavigate } from 'react-router-dom';
import { TEXT_SIZE_STEPS } from '@crsp/ui';
import type { LayoutProps } from '../../screens.ts';
import { DEFAULT_THEME, usePrefs } from '../../kit/theme.tsx';
import { layoutPath } from '../../routes.ts';
import { THEMES, type ThemeVars } from '../../themes.ts';
import { layoutBySlug } from '../registry.ts';
import { Detail, Dim } from './parts.tsx';

/** The colours of a plate tile, as CSS variables that carry the theme's values. */
const plateVars = (v: ThemeVars): CSSProperties =>
  ({
    '--pl-bg': v['bg-0'],
    '--pl-text': v.text,
    '--pl-accent': v.accent,
    '--pl-ok': v.ok,
    '--pl-wait': v.waiting,
    '--pl-bad': v.problem,
    '--pl-note': v.note,
  }) as CSSProperties;

/** A small live preview of a layout, in lines only, drawn with the theme variables in force. */
function Preview({ slug }: { slug: string }) {
  if (slug === 'blueprint')
    return (
      <span className="bp-pv bp-pv--own" aria-hidden="true">
        <span className="bp-pv__inner">
          <i />
          <i />
          <i />
          <b />
          <u />
        </span>
      </span>
    );
  return (
    <span className="bp-pv" aria-hidden="true">
      <span className="bp-pv__inner">
        <i />
        <i />
        <b />
        <em />
        <em />
      </span>
    </span>
  );
}

export function Ux(p: LayoutProps) {
  const { data, ui } = p;
  const u = data.ux;
  const prefs = usePrefs();
  const go = useNavigate();
  const cli = ui.shell.cli;
  const own = layoutBySlug(prefs.layout);
  const sizeIx = Math.max(0, TEXT_SIZE_STEPS.indexOf(prefs.textSize as 100));
  const lo = TEXT_SIZE_STEPS[0];
  const hi = TEXT_SIZE_STEPS[TEXT_SIZE_STEPS.length - 1]!;
  const step = (d: number) => {
    const n =
      TEXT_SIZE_STEPS[Math.max(0, Math.min(TEXT_SIZE_STEPS.length - 1, sizeIx + d))];
    if (n) prefs.setTextSize(n);
  };
  const plates = [
    {
      id: DEFAULT_THEME,
      name: `${own?.name ?? ''} ${ui.review.themeDefaultSuffix}`,
      set: own!.theme,
    },
    ...THEMES,
  ];
  const modeOptions: readonly { value: 'system' | 'dark' | 'light'; label: string }[] =
    u.mode.choices.map((c) => ({
      value: c.value === 'light' ? 'light' : c.value === 'system' ? 'system' : 'dark',
      label: c.label,
    }));
  return (
    <div className="bp-ux">
      <Detail id="bp-ux-layout" title={u.layout.title} cliLabel={cli}>
        <p className="bp-text bp-text--muted">{u.layout.help}</p>
        <ul className="bp-cards" role="radiogroup" aria-label={u.layout.title}>
          {data.layouts.map((l) => {
            const current = l.slug === prefs.layout;
            return (
              <li key={l.slug}>
                <button
                  type="button"
                  role="radio"
                  aria-checked={current}
                  className="bp-card"
                  onClick={() => {
                    prefs.setLayout(l.slug);
                    go(layoutPath(l.slug, 'ux'));
                  }}
                >
                  <span className="bp-card__thumb">
                    <Preview slug={l.slug} />
                    {current ? (
                      <span className="bp-stamp">
                        <span aria-hidden="true">✓</span> {u.current}
                      </span>
                    ) : null}
                  </span>
                  <span className="bp-card__name">{l.name}</span>
                  <span className="bp-card__desc">{l.description}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </Detail>

      <Detail id="bp-ux-theme" title={u.theme.title} cliLabel={cli}>
        <p className="bp-text bp-text--muted">{u.theme.help}</p>
        <ul className="bp-plates">
          {plates.map((t) => (
            <li key={t.id} className="bp-plate">
              <span className="bp-plate__name" id={`bp-plate-${t.id}`}>
                {t.name}
              </span>
              <span
                className="bp-plate__tiles"
                role="radiogroup"
                aria-labelledby={`bp-plate-${t.id}`}
              >
                {(['dark', 'light'] as const).map((side) => {
                  const on = prefs.theme === t.id && prefs.mode === side;
                  return (
                    <button
                      key={side}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      className="bp-tile"
                      style={plateVars(t.set[side])}
                      onClick={() => {
                        prefs.setTheme(t.id);
                        prefs.setModeChoice(side);
                      }}
                    >
                      <span className="bp-tile__side">{u.sides[side]}</span>
                      <span className="bp-tile__line" aria-hidden="true" />
                      <span className="bp-tile__bar" aria-hidden="true" />
                      <span className="bp-tile__marks" aria-hidden="true">
                        <i data-r="ok">✓</i>
                        <i data-r="wait">◷</i>
                        <i data-r="bad">✕</i>
                        <i data-r="note">●</i>
                      </span>
                      {on ? (
                        <span className="bp-stamp">
                          <span aria-hidden="true">✓</span> {u.current}
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </span>
            </li>
          ))}
        </ul>
      </Detail>

      <div className="bp-ux__three">
        <Detail id="bp-ux-graphs" title={u.graphs.label} cliLabel={cli}>
          <p className="bp-text bp-text--muted">{u.graphs.help}</p>
          <div role="radiogroup" aria-label={u.graphs.label} className="bp-graphopts">
            {u.graphs.choices.map((c) => (
              <label key={c.value} className="bp-opt">
                <input
                  type="radio"
                  name="bp-graphs"
                  checked={prefs.graphs === c.value}
                  onChange={() =>
                    prefs.setGraphs(c.value === 'dotted' ? 'dotted' : 'blocks')
                  }
                />
                <span>
                  {c.label}
                  <span className="bp-sample" data-kind={c.value} aria-hidden="true">
                    <i />
                    <i />
                    <i />
                    <i />
                    <i />
                    <i />
                    <i />
                    <i />
                  </span>
                </span>
              </label>
            ))}
          </div>
        </Detail>

        <Detail id="bp-ux-text" title={u.textSize.label} cliLabel={cli}>
          <p className="bp-text bp-text--muted">{u.textSize.help}</p>
          <div className="bp-stepper">
            <button
              type="button"
              className="bp-btn bp-btn--sq"
              aria-label={ui.blueprint.smaller}
              disabled={sizeIx === 0}
              onClick={() => step(-1)}
            >
              −
            </button>
            <output className="bp-stepper__n" aria-live="polite">
              {prefs.textSize}%
            </output>
            <button
              type="button"
              className="bp-btn bp-btn--sq"
              aria-label={ui.blueprint.larger}
              disabled={sizeIx === TEXT_SIZE_STEPS.length - 1}
              onClick={() => step(1)}
            >
              +
            </button>
          </div>
          <Dim
            className="bp-stepper__dim"
            percent={((prefs.textSize - lo) / (hi - lo)) * 100}
            label={u.textSize.label}
            text={`${prefs.textSize}%`}
          />
        </Detail>

        <Detail id="bp-ux-mode" title={u.mode.label} cliLabel={cli}>
          <p className="bp-text bp-text--muted">{u.mode.help}</p>
          <div role="group" aria-label={u.mode.label} className="bp-seg bp-seg--three">
            {modeOptions.map((c) => (
              <button
                key={c.value}
                type="button"
                className="bp-seg__b"
                aria-pressed={prefs.modeChoice === c.value}
                onClick={() => prefs.setModeChoice(c.value)}
              >
                {c.label}
              </button>
            ))}
          </div>
        </Detail>
      </div>
    </div>
  );
}
