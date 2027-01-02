// The picker thumbnail of the Terminal (LOOK396, redrawn by CRSP863): a small picture of the real default screen, drawn in
// its default theme (Terminal Dracula, `data-theme-id` + `data-layout`): the block-pixel CRSP mark with its cursor, the
// tab row (the first tab lit), and bordered panes with their titles cut into the border. Shapes only, no words; the
// colours are the theme's tokens. The scheme is dark only, so the mode does not change it.
import type { LayoutPreviewProps } from '../registry';

const TABS = [0, 1, 2, 3, 4, 5, 6] as const;
const PANES = [1, 2, 3] as const;

export function Preview({ mode }: LayoutPreviewProps) {
  return (
    <span
      className="ds-terminal-preview"
      role="img"
      aria-label={`Terminal, ${mode}`}
      data-layout="current"
      data-layout-preview="current"
      data-theme-id="terminal-dracula"
      data-theme="dark"
    >
      <span className="ds-terminal-preview__head" aria-hidden="true">
        <span className="ds-terminal-preview__logo" />
        <span className="ds-terminal-preview__cursor" />
      </span>
      <span className="ds-terminal-preview__tabs" aria-hidden="true">
        {TABS.map((t) => (
          <span
            key={t}
            className="ds-terminal-preview__tab"
            data-current={t === 0 || undefined}
          />
        ))}
      </span>
      <span className="ds-terminal-preview__panes" aria-hidden="true">
        {PANES.map((p) => (
          <span key={p} className="ds-terminal-preview__pane" data-pane={p}>
            <span className="ds-terminal-preview__title" />
            <span className="ds-terminal-preview__meter" />
            <span className="ds-terminal-preview__line" />
            <span className="ds-terminal-preview__line" data-short="true" />
          </span>
        ))}
      </span>
    </span>
  );
}
