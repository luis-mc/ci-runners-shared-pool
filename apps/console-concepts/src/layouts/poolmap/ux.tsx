// Settings > UX in the Pool Map style: each layout a node with a tiny live map, each theme a node with its two
// swatch rails, the three choices as segmented bars. Choices apply at once; the shell remembers them.
import type { CSSProperties } from 'react';
import { useNavigate } from 'react-router-dom';
import { TEXT_SIZE_STEPS } from '@crsp/ui';
import type { LayoutProps } from '../../screens.ts';
import { DEFAULT_THEME, usePrefs } from '../../kit/theme.tsx';
import { layoutBySlug } from '../registry.ts';
import { layoutPath } from '../../routes.ts';
import { THEMES, type ThemeSet } from '../../themes.ts';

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
    <span className="pm-sw" style={swatchVars(set)}>
      <span className="pm-sw__word">{word}</span>
      <span className="pm-sw__chips" aria-hidden="true">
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

/** A tiny pool map: a pool node, a rail, three machine nodes, drawn with the theme in force. */
function Mini() {
  return (
    <span className="pm-mini" aria-hidden="true">
      <span className="pm-mini__pool">┬</span>
      <span className="pm-mini__rail" />
      <span className="pm-mini__nodes">
        <i data-tone="ok" />
        <i data-tone="waiting" />
        <i data-tone="problem" />
      </span>
    </span>
  );
}

export function Ux({ data, ui }: LayoutProps) {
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
  return (
    <>
      <section aria-labelledby="pm-ux-layout">
        <h2 id="pm-ux-layout">{u.layout.title}</h2>
        <p className="pm-muted">{u.layout.help}</p>
        <ul className="pm-uxgrid">
          {data.layouts.map((l) => {
            const current = l.slug === prefs.layout;
            return (
              <li key={l.slug} data-current={current ? 'true' : undefined}>
                <button
                  type="button"
                  className="pm-uxcard"
                  aria-pressed={current}
                  onClick={() => {
                    prefs.setLayout(l.slug);
                    go(layoutPath(l.slug, 'ux'));
                  }}
                >
                  <Mini />
                  <span className="pm-uxcard__name">
                    {current ? '● ' : '○ '}
                    {l.name}
                    {current ? ` (${u.current})` : ''}
                  </span>
                  <span className="pm-muted">{l.description}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>
      <section aria-labelledby="pm-ux-theme">
        <h2 id="pm-ux-theme">{u.theme.title}</h2>
        <p className="pm-muted">{u.theme.help}</p>
        <ul className="pm-themes">
          {themes.map((t) => (
            <li key={t.id}>
              <label
                className="pm-theme"
                data-on={prefs.theme === t.id ? 'true' : undefined}
              >
                <input
                  type="radio"
                  name="ux-theme"
                  value={t.id}
                  checked={prefs.theme === t.id}
                  onChange={() => prefs.setTheme(t.id)}
                />
                <span className="pm-theme__name">{t.name}</span>
                <Swatch set={t.set.dark} word={u.sides.dark} />
                <Swatch set={t.set.light} word={u.sides.light} />
              </label>
            </li>
          ))}
        </ul>
      </section>
      <div className="pm-uxrow">
        <fieldset className="pm-field">
          <legend>{u.graphs.label}</legend>
          <p className="pm-muted">{u.graphs.help}</p>
          <div className="pm-seg">
            {u.graphs.choices.map((c) => (
              <label key={c.value} className="pm-seg__opt">
                <input
                  type="radio"
                  name="ux-graphs"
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
        <fieldset className="pm-field">
          <legend>{u.textSize.label}</legend>
          <p className="pm-muted">{u.textSize.help}</p>
          <div className="pm-seg">
            {TEXT_SIZE_STEPS.map((n) => (
              <label key={n} className="pm-seg__opt">
                <input
                  type="radio"
                  name="ux-text"
                  checked={prefs.textSize === n}
                  onChange={() => prefs.setTextSize(n)}
                />
                <span>{n}%</span>
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset className="pm-field">
          <legend>{u.mode.label}</legend>
          <p className="pm-muted">{u.mode.help}</p>
          <div className="pm-seg">
            {u.mode.choices.map((c) => (
              <label key={c.value} className="pm-seg__opt">
                <input
                  type="radio"
                  name="ux-mode"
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
