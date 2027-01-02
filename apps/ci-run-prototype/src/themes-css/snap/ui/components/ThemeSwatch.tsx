// Component 95 (Theme swatch, CRSP470): a small sample of one theme in one mode beside its name in the Theme choice
// (component 42): a box in the theme's page colour holding six chips (surface, accent, done, needs you, problem and
// the text `Aa`) and the word of the side under it. The tokens of the theme scope it, so it never needs the theme
// applied to the page. It is a picture with one name, not a control.
import {
  isMachineScheme,
  isTerminalChoice,
  isThemeId,
  TERMINAL_THEME_ID,
  terminalChoicePalette,
  SCHEME_CHOICES,
} from '../themes';

const CHIPS = ['surface', 'primary', 'done', 'needs-you', 'problem'] as const;

export function ThemeSwatch({
  theme,
  side,
  label,
  name,
}: {
  /** A scheme id from `SCHEME_CHOICES`. */
  theme: string;
  side: 'dark' | 'light';
  /** The word under the swatch (content words: Dark, Light). */
  label: string;
  /** What a screen reader says; defaults to "<theme name>, <label>". */
  name?: string | undefined;
}) {
  const info = SCHEME_CHOICES.find((t) => t.id === theme);
  const terminal = isTerminalChoice(theme);
  const palette = terminalChoicePalette(theme);
  return (
    <span
      className="ds-theme-swatch"
      role="img"
      aria-label={name ?? `${info?.name ?? theme}, ${label}`}
      data-theme-id={
        terminal || isThemeId(theme) || isMachineScheme(theme) ? theme : undefined
      }
      data-theme-name={
        terminal || isMachineScheme(theme)
          ? TERMINAL_THEME_ID
          : isThemeId(theme)
            ? theme
            : undefined
      }
      data-pal={terminal && palette !== 'green' ? palette : undefined}
      data-theme={side}
    >
      <span className="ds-theme-swatch__chips" aria-hidden="true">
        {CHIPS.map((c) => (
          <span className="ds-swatch" data-swatch={c} key={c} />
        ))}
        <span className="ds-theme-swatch__text">Aa</span>
      </span>
      <span className="ds-theme-swatch__label" aria-hidden="true">
        {label}
      </span>
    </span>
  );
}
