// Gate Board: Settings > UX as a board of settings: each choice is a cell in a fixed grid. A choice applies and is
// saved at once; the one in force carries `● Current` and a 2 px accent edge (never colour alone).
// Words come from data.ux and data.layouts; the swatches carry the colours of the theme they show as CSS variables.
import type { CSSProperties } from 'react';
import { useNavigate } from 'react-router-dom';
import { TEXT_SIZE_STEPS } from '@crsp/ui';
import { DEFAULT_THEME, usePrefs } from '../../kit/theme.tsx';
import { layoutPath } from '../../routes.ts';
import { THEMES, type ThemeSet } from '../../themes.ts';
import { layoutBySlug } from '../registry.ts';
import type { P } from './trace.tsx';
import { Panel, Segmented } from './ui.tsx';

const swatch = (set: ThemeSet['dark']): CSSProperties =>
  ({
    '--sw-0': set['bg-0'],
    '--sw-1': set['bg-2'],
    '--sw-2': set.text,
    '--sw-3': set.accent,
    '--sw-4': set.ok,
    '--sw-5': set.problem,
    '--sw-edge': set.border,
  }) as CSSProperties;

/** A small plain picture of a layout, drawn with the theme in force: boxes only, no text. */
function Preview({ slug }: { slug: string }) {
  return (
    <span className="gb-pv" data-pv={slug} aria-hidden="true">
      <i />
      <i />
      <i />
      <i />
      <i />
      <i />
      <i />
    </span>
  );
}

export function Ux({ data, ui }: P) {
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
  const steps = TEXT_SIZE_STEPS;
  const at = steps.indexOf(prefs.textSize as (typeof steps)[number]);
  const less = steps[Math.max(0, at - 1)] ?? steps[0];
  const more = steps[Math.min(steps.length - 1, at + 1)] ?? steps[steps.length - 1];
  return (
    <div className="gb-stack" data-screen="ux">
      <Panel id="gb-ux-layout" title={u.layout.title} hint={u.layout.help} flush>
        <ul className="gb-uxlayouts">
          {data.layouts.map((l) => {
            const current = l.slug === prefs.layout;
            return (
              <li key={l.slug}>
                <button
                  type="button"
                  className="gb-uxrow"
                  aria-pressed={current}
                  onClick={() => {
                    prefs.setLayout(l.slug);
                    go(layoutPath(l.slug, 'ux'));
                  }}
                >
                  <Preview slug={l.slug} />
                  <span className="gb-uxrow__name">{l.name}</span>
                  <span className="gb-uxrow__desc">{l.description}</span>
                  {current ? (
                    <span className="gb-uxrow__cur">
                      <span aria-hidden="true">●</span> {u.current}
                    </span>
                  ) : null}
                </button>
              </li>
            );
          })}
        </ul>
      </Panel>
      <Panel id="gb-ux-theme" title={u.theme.title} hint={u.theme.help} flush>
        <table className="gb-matrix">
          <caption className="gb-sr">{u.theme.title}</caption>
          <thead>
            <tr>
              <th scope="col">{u.theme.title}</th>
              <th scope="col">{u.sides.dark}</th>
              <th scope="col">{u.sides.light}</th>
            </tr>
          </thead>
          <tbody>
            {themes.map((t) => (
              <tr key={t.id}>
                <th scope="row">{t.name}</th>
                {(['dark', 'light'] as const).map((side) => {
                  const current = prefs.theme === t.id && prefs.mode === side;
                  return (
                    <td key={side}>
                      <button
                        type="button"
                        className="gb-sw"
                        aria-pressed={current}
                        aria-label={`${t.name} ${u.sides[side]}`}
                        title={`${t.name} ${u.sides[side]}`}
                        onClick={() => {
                          prefs.setTheme(t.id);
                          prefs.setModeChoice(side);
                        }}
                      >
                        <span
                          className="gb-sw__strip"
                          style={swatch(t.set[side])}
                          aria-hidden="true"
                        >
                          <i />
                          <i />
                          <i />
                          <i />
                          <i />
                          <i />
                        </span>
                        {current ? (
                          <span className="gb-sw__cur">
                            <span aria-hidden="true">●</span> {u.current}
                          </span>
                        ) : null}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </Panel>
      <div className="gb-three">
        <Panel id="gb-ux-graphs" title={u.graphs.label} hint={u.graphs.help}>
          <div className="gb-uxrow2">
            <Segmented
              label={u.graphs.label}
              value={prefs.graphs}
              onChange={(v) => prefs.setGraphs(v === 'dotted' ? 'dotted' : 'blocks')}
              options={u.graphs.choices.map((c) => ({ id: c.value, label: c.label }))}
            />
            <span className="gb-sample" data-style={prefs.graphs} aria-hidden="true">
              <i />
              <i />
              <i />
              <i />
              <i />
              <i />
              <i />
              <i />
            </span>
          </div>
        </Panel>
        <Panel id="gb-ux-text" title={u.textSize.label} hint={u.textSize.help}>
          <div className="gb-uxrow2">
            <span className="gb-step">
              <button
                type="button"
                className="gb-btn"
                aria-label={`${less}%`}
                disabled={at <= 0}
                onClick={() => prefs.setTextSize(less ?? 100)}
              >
                <span aria-hidden="true">−</span>
              </button>
              <span className="gb-data gb-step__v">{prefs.textSize}%</span>
              <button
                type="button"
                className="gb-btn"
                aria-label={`${more}%`}
                disabled={at >= steps.length - 1}
                onClick={() => prefs.setTextSize(more ?? 100)}
              >
                <span aria-hidden="true">+</span>
              </button>
            </span>
            <span className="gb-strong">{ui.shell.product}</span>
          </div>
        </Panel>
        <Panel id="gb-ux-mode" title={u.mode.label} hint={u.mode.help}>
          <Segmented
            label={u.mode.label}
            value={prefs.modeChoice}
            onChange={(v) =>
              prefs.setModeChoice(
                v === 'light' ? 'light' : v === 'system' ? 'system' : 'dark',
              )
            }
            options={u.mode.choices.map((c) => ({ id: c.value, label: c.label }))}
          />
        </Panel>
      </div>
    </div>
  );
}
