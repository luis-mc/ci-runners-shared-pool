// The picker thumbnail of Sheet: a small window with a header line, the rail menu at the left with the current place
// lit, a ruler of column letters, the gutter of row numbers and one bright cursor cell. Drawn with the theme's
// colours, never a screenshot, and in the mode asked for.
import type { LayoutPreviewProps } from '../registry';
import { sheetTheme } from './themeData';

export function SheetPreview({ mode }: LayoutPreviewProps) {
  const t = sheetTheme[mode];
  return (
    <svg
      role="img"
      aria-label={`Sheet, ${mode}`}
      viewBox="0 0 120 80"
      width="100%"
      data-layout-preview="sheet"
    >
      <rect width="120" height="80" fill={t['bg-0']} stroke={t.divider} />
      <rect width="120" height="10" fill={t['bg-1']} />
      <line x1="0" y1="10" x2="120" y2="10" stroke={t.border} />
      <rect x="6" y="4" width="22" height="3" fill={t.text} />
      <rect x="92" y="4" width="22" height="3" fill={t['text-2']} />
      <rect x="0" y="10" width="26" height="62" fill={t['bg-1']} />
      <line x1="26" y1="10" x2="26" y2="72" stroke={t.border} />
      <rect x="0" y="14" width="26" height="6" fill={t['bg-2']} />
      <rect x="0" y="14" width="1.5" height="6" fill={t.accent} />
      <rect x="6" y="16" width="14" height="2" fill={t.accent} />
      <rect x="6" y="24" width="14" height="2" fill={t['text-2']} />
      <rect x="6" y="30" width="14" height="2" fill={t['text-2']} />
      <rect x="6" y="36" width="14" height="2" fill={t['text-2']} />
      <rect x="26" y="10" width="94" height="8" fill={t['bg-1']} />
      <rect x="26" y="18" width="94" height="6" fill={t['bg-1']} />
      <line x1="26" y1="24" x2="120" y2="24" stroke={t.border} />
      <rect x="62" y="24" width="18" height="6" fill={t['bg-2']} />
      <rect x="31" y="12" width="12" height="2" fill={t['text-2']} />
      <rect x="66" y="19.5" width="10" height="2" fill={t.accent} />
      <rect x="26" y="24" width="8" height="48" fill={t['bg-1']} />
      <line x1="34" y1="24" x2="34" y2="72" stroke={t.border} />
      <line x1="34" y1="38" x2="120" y2="38" stroke={t.divider} />
      <line x1="34" y1="52" x2="120" y2="52" stroke={t.divider} />
      <rect x="27" y="29" width="5" height="2" fill={t['text-2']} />
      <rect x="27" y="43" width="5" height="2" fill={t['text-2']} />
      <rect x="62" y="24" width="18" height="14" fill="none" stroke={t.accent} />
      <rect x="38" y="28" width="20" height="2" fill={t.text} />
      <rect x="62" y="28" width="14" height="2" fill={t.ok} />
      <rect x="38" y="42" width="30" height="2" fill={t['text-2']} />
      <rect x="84" y="42" width="14" height="2" fill={t.waiting} />
      <rect x="0" y="72" width="120" height="8" fill={t['bg-1']} />
      <line x1="0" y1="72" x2="120" y2="72" stroke={t.border} />
      <rect x="6" y="75.5" width="30" height="1.5" fill={t['text-2']} />
    </svg>
  );
}
