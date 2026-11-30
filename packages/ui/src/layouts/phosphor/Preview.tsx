// The picker thumbnail of Phosphor: a small window with an inverse title bar, an inverse current menu item, two boxed
// frames with inverse title bars, a block caret and the function-key legend at the foot. Drawn with the theme's
// colours, never a screenshot, and in the mode asked for.
import { phosphorTheme } from './themeData';
import type { LayoutPreviewProps } from '../registry';

export function PhosphorPreview({ mode }: LayoutPreviewProps) {
  const t = phosphorTheme[mode];
  return (
    <svg
      role="img"
      aria-label={`Phosphor, ${mode}`}
      viewBox="0 0 120 80"
      width="100%"
      data-layout-preview="phosphor"
    >
      <rect width="120" height="80" fill={t['bg-0']} stroke={t.divider} />
      <rect x="0" y="0" width="120" height="9" fill={t.text} />
      <rect x="6" y="3" width="24" height="3" fill={t['bg-0']} />
      <rect x="92" y="3" width="22" height="3" fill={t['bg-0']} />
      <rect x="6" y="13" width="16" height="6" fill={t.text} />
      <rect x="26" y="15" width="14" height="2" fill={t['text-2']} />
      <rect x="44" y="15" width="14" height="2" fill={t['text-2']} />
      <rect x="6" y="26" width="52" height="34" fill={t['bg-1']} stroke={t.border} />
      <rect x="6" y="26" width="52" height="5" fill={t.text} />
      <rect x="10" y="27.5" width="16" height="2" fill={t['bg-0']} />
      <rect x="10" y="37" width="30" height="2" fill={t['text-2']} />
      <rect x="10" y="43" width="22" height="2" fill={t['text-3']} />
      <rect x="62" y="26" width="52" height="34" fill={t['bg-1']} stroke={t.border} />
      <rect x="62" y="26" width="52" height="5" fill={t.text} />
      <rect x="66" y="27.5" width="16" height="2" fill={t['bg-0']} />
      <rect x="66" y="37" width="24" height="2" fill={t.accent} />
      <rect x="66" y="43" width="5" height="7" fill={t.text} />
      <line x1="0" y1="68" x2="120" y2="68" stroke={t.text} strokeWidth="1.5" />
      <rect x="6" y="72" width="6" height="4" fill={t.text} />
      <rect x="14" y="73" width="14" height="2" fill={t['text-2']} />
      <rect x="34" y="72" width="6" height="4" fill={t.text} />
      <rect x="42" y="73" width="14" height="2" fill={t['text-2']} />
    </svg>
  );
}
