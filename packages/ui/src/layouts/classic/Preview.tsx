// The picker thumbnail of Classic: a small window with a header line, two menu rows, the current place underlined in
// pink, two boxed panes with the title in the border and the key-hint foot. Drawn with the theme's colours, never a
// screenshot, and in the mode asked for.
import { classicTheme } from './themeData';
import type { LayoutPreviewProps } from '../registry';

export function ClassicPreview({ mode }: LayoutPreviewProps) {
  const t = classicTheme[mode];
  return (
    <svg
      role="img"
      aria-label={`Frames, ${mode}`}
      viewBox="0 0 120 80"
      width="100%"
      data-layout-preview="classic"
    >
      <rect width="120" height="80" fill={t['bg-0']} stroke={t.divider} />
      <rect x="6" y="6" width="22" height="3" fill={t.text} />
      <rect x="92" y="6" width="22" height="3" fill={t['text-2']} />
      <line x1="0" y1="14" x2="120" y2="14" stroke={t.divider} />
      <rect x="6" y="18" width="14" height="2" fill={t['text-2']} />
      <rect x="24" y="18" width="14" height="2" fill={t['text-2']} />
      <rect x="42" y="18" width="14" height="2" fill={t.text} />
      <rect x="42" y="22" width="14" height="1.5" fill={t.info} />
      <rect x="6" y="30" width="52" height="30" fill="none" stroke={t.border} />
      <rect x="10" y="29" width="16" height="3" fill={t['bg-0']} />
      <rect x="11" y="29.5" width="14" height="2" fill={t.text} />
      <rect x="10" y="38" width="20" height="2" fill={t['text-2']} />
      <rect x="10" y="44" width="30" height="2" fill={t['text-3']} />
      <rect x="62" y="30" width="52" height="30" fill="none" stroke={t.border} />
      <rect x="66" y="29" width="16" height="3" fill={t['bg-0']} />
      <rect x="67" y="29.5" width="14" height="2" fill={t.text} />
      <rect x="66" y="38" width="22" height="2" fill={t.waiting} />
      <rect x="92" y="64" width="22" height="6" fill={t.accent} />
      <rect x="0" y="73" width="120" height="7" fill={t['bg-1']} />
      <line x1="0" y1="73" x2="120" y2="73" stroke={t.divider} />
      <rect x="6" y="76" width="30" height="1.5" fill={t['text-2']} />
    </svg>
  );
}
