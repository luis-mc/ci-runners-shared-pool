// Settings > UX of the Pixel layout (design/pixel.md, section 3.10): cartridges, themes, graphs, text size, mode.
import type { CSSProperties } from 'react';
import { useNavigate } from 'react-router-dom';
import { TEXT_SIZE_STEPS } from '@crsp/ui';
import type { LayoutProps } from '../../screens.ts';
import { DEFAULT_THEME, usePrefs } from '../../kit/theme.tsx';
import { layoutPath } from '../../routes.ts';
import { THEMES, type ThemeVars } from '../../themes.ts';
import { layoutBySlug } from '../registry.ts';
import { Panel, PixelText, Plate } from './kit.tsx';

const swatch = (s: ThemeVars): CSSProperties =>
  ({
    '--sw-0': s['bg-0'],
    '--sw-1': s['bg-1'],
    '--sw-2': s.accent,
    '--sw-3': s.ok,
    '--sw-4': s.waiting,
    '--sw-5': s.problem,
  }) as CSSProperties;

function Swatch({
  set,
  word,
  current,
  onPick,
}: {
  set: ThemeVars;
  word: string;
  current: boolean;
  onPick: () => void;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={current}
      className="px-swatch px-cut"
      style={swatch(set)}
      onClick={onPick}
    >
      <span>
        {current ? <span aria-hidden="true">✓ </span> : null}
        {word}
      </span>
      <span className="px-swatch__chips" aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
        <i />
        <i />
      </span>
    </button>
  );
}

export function Ux(p: LayoutProps) {
  const { data, ui } = p;
  const u = data.ux;
  const prefs = usePrefs();
  const go = useNavigate();
  const own = layoutBySlug('pixel');
  const themes = [
    {
      id: DEFAULT_THEME,
      name: `${own?.name ?? ''} ${ui.review.themeDefaultSuffix}`,
      set: own!.theme,
    },
    ...THEMES.map((t) => ({ id: t.id, name: t.name, set: t.set })),
  ];
  const stepIdx = Math.max(
    0,
    TEXT_SIZE_STEPS.indexOf(prefs.textSize as (typeof TEXT_SIZE_STEPS)[number]),
  );
  return (
    <>
      <Panel id="px-ux-layout" title={u.layout.title}>
        <p className="px-para">{u.layout.help}</p>
        <ul className="px-carts">
          {data.layouts.map((l) => {
            const current = l.slug === prefs.layout;
            return (
              <li key={l.slug}>
                <button
                  type="button"
                  className="px-cart px-cut"
                  aria-pressed={current}
                  onClick={() => {
                    prefs.setLayout(l.slug);
                    go(layoutPath(l.slug, 'ux'));
                  }}
                >
                  <span className="px-cart__pv" data-layout={l.slug} aria-hidden="true">
                    <i />
                    <i />
                    <i />
                  </span>
                  <strong>
                    {current ? <span aria-hidden="true">✓ </span> : null}
                    {l.name}
                    {current ? ` (${u.current})` : ''}
                  </strong>
                  <span className="px-muted">{l.description}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </Panel>
      <Panel id="px-ux-theme" title={u.theme.title}>
        <p className="px-para">{u.theme.help}</p>
        <ul className="px-themes">
          {themes.map((t) => (
            <li key={t.id} className="px-theme" data-current={prefs.theme === t.id}>
              <strong>
                <span aria-hidden="true">{prefs.theme === t.id ? '◉' : '○'} </span>
                {t.name}
              </strong>
              <span role="radiogroup" aria-label={t.name} className="px-chips">
                {(['dark', 'light'] as const).map((side) => (
                  <Swatch
                    key={side}
                    set={t.set[side]}
                    word={u.sides[side]}
                    current={prefs.theme === t.id && prefs.mode === side}
                    onPick={() => {
                      prefs.setTheme(t.id);
                      prefs.setModeChoice(side);
                    }}
                  />
                ))}
              </span>
            </li>
          ))}
        </ul>
      </Panel>
      <div className="px-pair">
        <Panel id="px-ux-graphs" title={u.graphs.label} className="px-pair__a">
          <p className="px-para">{u.graphs.help}</p>
          <div role="radiogroup" aria-label={u.graphs.label} className="px-chips">
            {u.graphs.choices.map((c) => (
              <Plate
                key={c.value}
                pressed={prefs.graphs === c.value}
                onClick={() =>
                  prefs.setGraphs(c.value === 'dotted' ? 'dotted' : 'blocks')
                }
              >
                {c.label}
              </Plate>
            ))}
          </div>
        </Panel>
        <Panel id="px-ux-mode" title={u.mode.label} className="px-pair__b">
          <p className="px-para">{u.mode.help}</p>
          <div role="radiogroup" aria-label={u.mode.label} className="px-chips">
            {u.mode.choices.map((c) => (
              <Plate
                key={c.value}
                pressed={prefs.modeChoice === c.value}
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
              </Plate>
            ))}
          </div>
        </Panel>
      </div>
      <Panel id="px-ux-text" title={u.textSize.label}>
        <p className="px-para">{u.textSize.help}</p>
        <p className="px-code">
          <PixelText text={`${prefs.textSize}%`} scale={3} />
        </p>
        <label className="px-range">
          <span className="px-sr">{u.textSize.label}</span>
          <input
            type="range"
            min={0}
            max={TEXT_SIZE_STEPS.length - 1}
            step={1}
            value={stepIdx}
            aria-valuetext={`${prefs.textSize}%`}
            onChange={(e) =>
              prefs.setTextSize(TEXT_SIZE_STEPS[Number(e.target.value)] ?? prefs.textSize)
            }
          />
        </label>
      </Panel>
    </>
  );
}
