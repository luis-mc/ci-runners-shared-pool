// The picker thumbnail of Prompt: a small window with a header line, the prompt line with three path segments and a
// caret, the menu row with the current place marked `❯`, one pane and the key-hint foot. Drawn with the theme's
// colours, never a screenshot, and in the mode asked for.
import type { LayoutPreviewProps } from '../registry';
import { promptTheme } from './themeData';

export function PromptPreview({ mode }: LayoutPreviewProps) {
  const t = promptTheme[mode];
  return (
    <svg
      role="img"
      aria-label={`Prompt, ${mode}`}
      viewBox="0 0 120 80"
      width="100%"
      data-layout-preview="prompt"
    >
      <rect width="120" height="80" fill={t['bg-0']} stroke={t.divider} />
      <rect x="6" y="5" width="22" height="3" fill={t.text} />
      <rect x="92" y="5" width="22" height="3" fill={t['text-2']} />
      <rect x="0" y="12" width="120" height="10" fill={t['bg-1']} />
      <polygon points="6,14 22,14 25,17 22,20 6,20" fill={t.info} />
      <polygon points="21,14 38,14 41,17 38,20 21,20" fill={t.note} />
      <polygon points="37,14 54,14 57,17 54,20 37,20" fill={t.waiting} />
      <rect x="60" y="13.5" width="4" height="7" fill={t.ok} />
      <rect x="6" y="27" width="12" height="2" fill={t['text-2']} />
      <rect x="22" y="27" width="12" height="2" fill={t.text} />
      <rect x="22" y="30" width="12" height="1.5" fill={t.info} />
      <rect x="6" y="38" width="108" height="26" fill={t['bg-1']} stroke={t.border} />
      <rect x="10" y="43" width="26" height="2" fill={t['text-2']} />
      <rect x="10" y="49" width="40" height="2" fill={t['text-2']} />
      <rect x="10" y="55" width="18" height="2" fill={t.ok} />
      <rect x="0" y="71" width="120" height="9" fill={t['bg-1']} />
      <line x1="0" y1="71" x2="120" y2="71" stroke={t.divider} />
      <rect x="6" y="75" width="30" height="1.5" fill={t['text-2']} />
    </svg>
  );
}
