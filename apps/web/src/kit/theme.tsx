// The site's nod to the console: the same twelve themes and two modes, applied to the whole page (owner, 29 Nov).
// Names and the apply functions are the console's own (@crsp/ui themes.ts); nothing is redefined here. The page is written
// in the default look; `islands.ts` makes the controls work.
import { THEME_CHOICES } from '@crsp/ui';
import { content } from '../content.ts';

/** The site's default look: Terminal Dracula, dark (owner, 29 Nov). A visitor's own choice wins after that. */
export const DEFAULT_CHOICE = 'terminal-dracula';

/**
 * The header switcher, unstyled beyond `kit.css`: a labelled select for the theme and a button for the mode. The button
 * carries both mode words so the script can swap them without knowing any text.
 */
export function ThemeSwitcher({ className }: { className?: string }) {
  const modes = content.themes.modes;
  const dark = modes.find((m) => m.id === 'dark')!;
  const light = modes.find((m) => m.id === 'light')!;
  return (
    <div className={`kit-theme kit-js ${className ?? ''}`}>
      <label className="kit-theme__label">
        <span className="kit-theme__text">{content.themes.switcherLabel}</span>
        <select
          className="kit-theme__select"
          defaultValue={DEFAULT_CHOICE}
          data-theme-select
        >
          {THEME_CHOICES.map((th) => (
            <option key={th.id} value={th.id}>
              {th.name}
            </option>
          ))}
        </select>
      </label>
      <button
        type="button"
        className="kit-theme__mode"
        data-mode-button
        data-label-dark={dark.label}
        data-label-light={light.label}
        data-aria={content.themes.modeLabel}
        aria-label={`${content.themes.modeLabel}: ${light.label}`}
      >
        {light.label}
      </button>
    </div>
  );
}
