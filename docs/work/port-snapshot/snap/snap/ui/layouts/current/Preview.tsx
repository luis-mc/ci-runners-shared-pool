// The picker thumbnail of the 80s Terminal (LOOK396): its own default scheme, Micro (C64), drawn from the layout's tokens
// (`data-theme-id` + `data-layout`), with the box frame, a reverse-video row, a prompt line and the CRT scan lines. The
// scheme is dark only, so the mode does not change it.
import type { LayoutPreviewProps } from '../registry';

export function Preview({ mode }: LayoutPreviewProps) {
  return (
    <span
      className="ds-terminal-preview"
      role="img"
      aria-label={`Terminal, ${mode}`}
      data-layout="current"
      data-layout-preview="current"
      data-theme-id="micro-c64"
      data-theme="dark"
    >
      <span className="ds-terminal-preview__frame" aria-hidden="true">
        <span className="ds-terminal-preview__title">MACHINES 3</span>
        <span className="ds-terminal-preview__row" data-selected="true">
          <span>home-pc</span>
          <span>ok</span>
        </span>
        <span className="ds-terminal-preview__row">
          <span>build-box</span>
          <span>waiting</span>
        </span>
      </span>
      <span className="ds-terminal-preview__prompt" aria-hidden="true">
        &gt; ready
        <span className="ds-terminal-preview__caret" />
      </span>
    </span>
  );
}
