// Neon: Settings > UX (design/neon.md, section 4). Layout tiles with a small preview drawn in the theme in force,
// theme tiles with a dark and a light swatch, and three small cards (Graphs, Text size, Mode). Each choice applies
// and is saved at once; the choice in force carries the chip `● Current`, never colour alone.
import type { CSSProperties } from 'react';
import { useNavigate } from 'react-router-dom';
import { TEXT_SIZE_STEPS } from '@crsp/ui';
import { DEFAULT_THEME, usePrefs } from '../../kit/theme.tsx';
import { layoutPath } from '../../routes.ts';
import { THEMES, type ThemeSet } from '../../themes.ts';
import { theme as neonTheme } from './theme.ts';
import { Card, Segment, type P } from './parts.tsx';

const swatchVars = (v: ThemeSet['dark']): CSSProperties =>
  ({
    '--sw-bg': v['bg-0'],
    '--sw-edge': v.border,
    '--sw-text': v.text,
    '--sw-a': v.accent,
    '--sw-b': v.ok,
    '--sw-c': v.problem,
  }) as CSSProperties;

function Current({ word }: { word: string }) {
  return (
    <span className="nn-chip nn-chip--current">
      <span aria-hidden="true">●</span> {word}
    </span>
  );
}

/** The mark of a layout: plain boxes in the theme in force, no text. */
function Preview({ slug }: { slug: string }) {
  return (
    <span className="nn-prev" data-mark={slug} aria-hidden="true">
      <span className="nn-prev__bar" />
      {slug === 'neon' ? <span className="nn-prev__line" /> : null}
      <span className="nn-prev__body">
        <i />
        <i />
        <i />
        <i />
      </span>
    </span>
  );
}

export function Ux(p: P) {
  const { data, ui } = p;
  const u = data.ux;
  const prefs = usePrefs();
  const go = useNavigate();
  const cli = ui.shell.cli;
  const own = data.layouts.find((l) => l.slug === 'neon');
  const themes: { id: string; name: string; set: ThemeSet }[] = [
    {
      id: DEFAULT_THEME,
      name: `${own?.name ?? ''} ${ui.review.themeDefaultSuffix}`,
      set: neonTheme,
    },
    ...THEMES.map((t) => ({ id: t.id, name: t.name, set: t.set })),
  ];
  const steps = TEXT_SIZE_STEPS as readonly number[];
  const at = Math.max(0, steps.indexOf(prefs.textSize));
  const prev = steps[Math.max(0, at - 1)] ?? prefs.textSize;
  const next = steps[Math.min(steps.length - 1, at + 1)] ?? prefs.textSize;
  return (
    <>
      <Card head={u.layout} id="nn-ux-layout" cliLabel={cli} tone="accent" hideHint>
        <p className="nn-hint">{u.layout.help}</p>
        <ul className="nn-gallery">
          {data.layouts.map((l) => {
            const current = l.slug === prefs.layout;
            return (
              <li key={l.slug}>
                <button
                  type="button"
                  className="nn-lay"
                  aria-pressed={current}
                  onClick={() => {
                    prefs.setLayout(l.slug);
                    go(layoutPath(l.slug, 'ux'));
                  }}
                >
                  <Preview slug={l.slug} />
                  <span className="nn-lay__top">
                    <strong>{l.name}</strong>
                    {current ? <Current word={u.current} /> : null}
                  </span>
                  <span className="nn-lay__desc">{l.description}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </Card>

      <Card head={u.theme} id="nn-ux-theme" cliLabel={cli} tone="info" hideHint>
        <p className="nn-hint">{u.theme.help}</p>
        <ul className="nn-themes">
          {themes.map((t) => (
            <li key={t.id} className="nn-themetile">
              <p className="nn-themetile__name">{t.name}</p>
              <div className="nn-pair">
                {(['dark', 'light'] as const).map((side) => {
                  const on = prefs.theme === t.id && p.mode === side;
                  return (
                    <div key={side} className="nn-pair__side">
                      <button
                        type="button"
                        className="nn-sw"
                        style={swatchVars(t.set[side])}
                        aria-pressed={on}
                        aria-label={`${t.name} ${u.sides[side]}`}
                        onClick={() => {
                          prefs.setTheme(t.id);
                          prefs.setModeChoice(side);
                        }}
                      >
                        <span className="nn-sw__aa">Aa</span>
                        <span className="nn-sw__dots">
                          <i />
                          <i />
                          <i />
                        </span>
                      </button>
                      <span className="nn-pair__word">
                        {on ? <Current word={u.current} /> : null}
                        <span>{u.sides[side]}</span>
                      </span>
                    </div>
                  );
                })}
              </div>
            </li>
          ))}
        </ul>
      </Card>

      <div className="nn-three">
        <Card
          head={{ title: u.graphs.label }}
          id="nn-ux-graphs"
          cliLabel={cli}
          tone="ok"
          hideHint
        >
          <p className="nn-hint">{u.graphs.help}</p>
          <div className="nn-ux-row">
            <Segment
              label={u.graphs.label}
              options={u.graphs.choices.map((c) => ({ id: c.value, label: c.label }))}
              value={prefs.graphs}
              onPick={(v) => prefs.setGraphs(v === 'dotted' ? 'dotted' : 'blocks')}
            />
            {prefs.graphs === 'dotted' ? (
              <span className="nn-dots" aria-hidden="true">
                {Array.from({ length: 8 }, (_, i) => (
                  <i key={i} data-on={i < 5 ? 'true' : undefined} />
                ))}
              </span>
            ) : (
              <span
                className="nn-track"
                data-r="ok"
                aria-hidden="true"
                style={{ '--v': '62%' } as CSSProperties}
              />
            )}
          </div>
        </Card>
        <Card
          head={{ title: u.textSize.label }}
          id="nn-ux-size"
          cliLabel={cli}
          tone="note"
          hideHint
        >
          <p className="nn-hint">{u.textSize.help}</p>
          <div className="nn-ux-row">
            <div className="nn-step" role="group" aria-label={u.textSize.label}>
              <button
                type="button"
                className="nn-step__b"
                aria-label={`${prev}%`}
                disabled={at === 0}
                onClick={() => prefs.setTextSize(prev)}
              >
                −
              </button>
              <output className="nn-step__v">{prefs.textSize}%</output>
              <button
                type="button"
                className="nn-step__b"
                aria-label={`${next}%`}
                disabled={at === steps.length - 1}
                onClick={() => prefs.setTextSize(next)}
              >
                +
              </button>
            </div>
            <span className="nn-sample" style={{ fontSize: `${prefs.textSize}%` }}>
              {ui.shell.product}
            </span>
          </div>
        </Card>
        <Card
          head={{ title: u.mode.label }}
          id="nn-ux-mode"
          cliLabel={cli}
          tone="waiting"
          hideHint
        >
          <p className="nn-hint">{u.mode.help}</p>
          <Segment
            label={u.mode.label}
            options={u.mode.choices.map((c) => ({
              id: c.value,
              label: `${c.value === 'light' ? '☀' : c.value === 'dark' ? '☾' : '◐'} ${c.label}`,
            }))}
            value={prefs.modeChoice}
            onPick={(v) =>
              prefs.setModeChoice(
                v === 'light' ? 'light' : v === 'system' ? 'system' : 'dark',
              )
            }
          />
        </Card>
      </div>
    </>
  );
}
