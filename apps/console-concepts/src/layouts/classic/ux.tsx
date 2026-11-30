// Settings > UX in Classic: five panes. Every choice applies at once and is saved; no Save button, no primary button.
import type { CSSProperties } from 'react';
import { useNavigate } from 'react-router-dom';
import { TEXT_SIZE_STEPS } from '@crsp/ui';
import { fmt } from '../../data.ts';
import { usePrefs, DEFAULT_THEME } from '../../kit/theme.tsx';
import { layoutPath } from '../../routes.ts';
import { THEMES, type ThemeSet } from '../../themes.ts';
import { layoutBySlug } from '../registry.ts';
import { Meter10, Pane } from './kit.tsx';
import type { Body } from './types.ts';

type Pattern = 'menu' | 'rows' | 'strip' | 'ring' | 'cols' | 'grid' | 'single';

const PATTERN: Record<string, Pattern> = {
  classic: 'menu',
  bulletin: 'rows',
  mission: 'strip',
  phosphor: 'rows',
  radar: 'ring',
  poolmap: 'ring',
  pulse: 'strip',
  neon: 'grid',
  gates: 'cols',
  tree: 'cols',
  blueprint: 'grid',
  broadsheet: 'cols',
  bento: 'grid',
  zen: 'single',
  pixel: 'grid',
  sheet: 'rows',
  ledger: 'single',
  greenhouse: 'grid',
};

/** A small drawing of a layout from boxes only, in the colours of the theme in force. No text. */
function Preview({ slug }: { slug: string }) {
  const pattern = PATTERN[slug] ?? 'grid';
  return (
    <span className="cl-pv" data-pattern={pattern} aria-hidden="true">
      <span className="cl-pv__bar" />
      <span className="cl-pv__body">
        {pattern === 'menu' ? (
          <>
            <span className="cl-pv__menu" />
            <span className="cl-pv__menu cl-pv__menu--cur" />
            <span className="cl-pv__two">
              <i />
              <i />
            </span>
          </>
        ) : pattern === 'ring' ? (
          <span className="cl-pv__ring" />
        ) : (
          <span className="cl-pv__blocks">
            <i />
            <i />
            <i />
            <i />
            <i />
            <i />
          </span>
        )}
      </span>
    </span>
  );
}

const swatchVars = (set: ThemeSet['dark']): CSSProperties =>
  ({
    '--sw-bg': set['bg-0'],
    '--sw-border': set.border,
    '--sw-text': set.text,
    '--sw-a': set.accent,
    '--sw-b': set.ok,
    '--sw-c': set.waiting,
    '--sw-d': set.problem,
  }) as CSSProperties;

export const Ux: Body = (p) => {
  const { data, ui } = p;
  const u = data.ux;
  const prefs = usePrefs();
  const to = useNavigate();
  const own = layoutBySlug(prefs.layout);
  const themes: { id: string; name: string; set: ThemeSet }[] = [
    {
      id: DEFAULT_THEME,
      name: `${own?.name ?? ''} ${ui.review.themeDefaultSuffix}`,
      set: own?.theme ?? THEMES[0]!.set,
    },
    ...THEMES.map((t) => ({ id: t.id, name: t.name, set: t.set })),
  ];
  const step = (d: number) => {
    const i = TEXT_SIZE_STEPS.indexOf(prefs.textSize as (typeof TEXT_SIZE_STEPS)[number]);
    const next =
      TEXT_SIZE_STEPS[Math.max(0, Math.min(TEXT_SIZE_STEPS.length - 1, i + d))];
    if (next) prefs.setTextSize(next);
  };
  const sizeIdx = TEXT_SIZE_STEPS.indexOf(
    prefs.textSize as (typeof TEXT_SIZE_STEPS)[number],
  );
  return (
    <div className="cl-grid">
      <div className="cl-c12">
        <Pane n={1} title={u.layout.title} hint={u.layout.help}>
          <ul className="cl-uxcards">
            {data.layouts.map((l) => {
              const cur = l.slug === prefs.layout;
              return (
                <li key={l.slug}>
                  <button
                    type="button"
                    className="cl-uxcard"
                    aria-pressed={cur}
                    onClick={() => {
                      prefs.setLayout(l.slug);
                      to(layoutPath(l.slug, 'ux'));
                    }}
                  >
                    <Preview slug={l.slug} />
                    <span className="cl-uxcard__name">
                      <strong>{l.name}</strong>
                      {cur ? (
                        <span className="cl-uxcard__cur">
                          <span aria-hidden="true">● </span>
                          {u.current}
                        </span>
                      ) : null}
                    </span>
                    <span className="cl-dim cl-small cl-uxcard__d">{l.description}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </Pane>
      </div>
      <div className="cl-c12">
        <Pane n={2} title={u.theme.title} hint={u.theme.help}>
          <ul className="cl-themes">
            {themes.map((t) => (
              <li key={t.id} className="cl-theme">
                <span className="cl-theme__name">{t.name}</span>
                <span className="cl-theme__sw">
                  {(['dark', 'light'] as const).map((side) => {
                    const cur = prefs.theme === t.id && prefs.mode === side;
                    return (
                      <button
                        key={side}
                        type="button"
                        className="cl-sw"
                        aria-pressed={cur}
                        aria-label={`${t.name}, ${u.sides[side]}`}
                        onClick={() => {
                          prefs.setTheme(t.id);
                          prefs.setModeChoice(side);
                        }}
                      >
                        <span className="cl-sw__box" style={swatchVars(t.set[side])}>
                          <span className="cl-sw__aa">Aa</span>
                          <span className="cl-sw__sq">
                            <i />
                            <i />
                            <i />
                            <i />
                          </span>
                        </span>
                        <span className="cl-sw__l">
                          {cur ? <span aria-hidden="true">● </span> : null}
                          {cur ? u.current : u.sides[side]}
                          {cur ? ` ${u.sides[side]}` : ''}
                        </span>
                      </button>
                    );
                  })}
                </span>
              </li>
            ))}
          </ul>
        </Pane>
      </div>
      <div className="cl-c4">
        <Pane n={3} title={u.graphs.label} hint={u.graphs.help}>
          <div className="cl-uxrow">
            <span role="group" aria-label={u.graphs.label} className="cl-seg">
              {u.graphs.choices.map((c) => (
                <button
                  key={c.value}
                  type="button"
                  className="cl-seg__b"
                  aria-pressed={prefs.graphs === c.value}
                  onClick={() =>
                    prefs.setGraphs(c.value === 'dotted' ? 'dotted' : 'blocks')
                  }
                >
                  {c.label}
                </button>
              ))}
            </span>
            <Meter10 m={{ label: u.graphs.label, text: '', percent: 50 }} />
          </div>
        </Pane>
      </div>
      <div className="cl-c4">
        <Pane n={4} title={u.textSize.label} hint={u.textSize.help}>
          <div className="cl-uxrow">
            <span className="cl-stepper">
              <button
                type="button"
                className="cl-btn"
                aria-label="−"
                disabled={sizeIdx <= 0}
                onClick={() => step(-1)}
              >
                −
              </button>
              <output className="cl-stepper__v">{fmt.percent(prefs.textSize)}</output>
              <button
                type="button"
                className="cl-btn"
                aria-label="+"
                disabled={sizeIdx >= TEXT_SIZE_STEPS.length - 1}
                onClick={() => step(1)}
              >
                +
              </button>
            </span>
            <strong className="cl-sample">{ui.shell.product}</strong>
          </div>
        </Pane>
      </div>
      <div className="cl-c4">
        <Pane n={5} title={u.mode.label} hint={u.mode.help}>
          <div className="cl-uxrow">
            <span role="group" aria-label={u.mode.label} className="cl-seg">
              {u.mode.choices.map((c) => (
                <button
                  key={c.value}
                  type="button"
                  className="cl-seg__b"
                  aria-pressed={prefs.modeChoice === c.value}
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
            </span>
          </div>
        </Pane>
      </div>
    </div>
  );
};
