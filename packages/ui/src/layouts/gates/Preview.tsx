// The picker thumbnail of Gate Board: a navigation rail at the left with the open area marked, a status bar, the route
// strip with two chips, six step columns and the machine rack at the right. Drawn with the theme's colours, never a
// screenshot, and in the mode asked for.
import { gatesTheme } from './themeData';
import type { LayoutPreviewProps } from '../registry';

export function GatesPreview({ mode }: LayoutPreviewProps) {
  const t = gatesTheme[mode];
  return (
    <svg
      role="img"
      aria-label={`Gate Board, ${mode}`}
      viewBox="0 0 120 80"
      width="100%"
      data-layout-preview="gates"
    >
      <rect width="120" height="80" fill={t['bg-0']} stroke={t.divider} />
      <rect width="22" height="80" fill={t['bg-1']} />
      <line x1="22" y1="0" x2="22" y2="80" stroke={t.divider} />
      <rect x="4" y="6" width="12" height="3" fill={t.text} />
      <rect x="4" y="16" width="14" height="2" fill={t['text-2']} />
      <rect x="0" y="22" width="22" height="6" fill={t['bg-2']} />
      <rect x="0" y="22" width="1.5" height="6" fill={t.accent} />
      <rect x="4" y="24" width="12" height="2" fill={t.text} />
      <rect x="4" y="32" width="14" height="2" fill={t['text-2']} />
      <rect x="4" y="38" width="12" height="2" fill={t['text-2']} />
      <rect x="28" y="5" width="30" height="3" fill={t.text} />
      <rect x="28" y="14" width="14" height="5" fill="none" stroke={t.border} />
      <rect x="45" y="14" width="14" height="5" fill="none" stroke={t.accent} />
      <rect x="28" y="24" width="10" height="46" fill="none" stroke={t.divider} />
      <rect x="40" y="24" width="10" height="46" fill="none" stroke={t.divider} />
      <rect x="52" y="24" width="10" height="46" fill="none" stroke={t.divider} />
      <rect x="64" y="24" width="10" height="46" fill="none" stroke={t.divider} />
      <rect x="29.5" y="28" width="7" height="5" fill={t['bg-2']} stroke={t.border} />
      <rect x="41.5" y="36" width="7" height="5" fill={t['bg-2']} stroke={t.accent} />
      <rect
        x="53.5"
        y="30"
        width="7"
        height="5"
        fill={t['waiting-bg']}
        stroke={t.waiting}
      />
      <rect x="80" y="24" width="34" height="46" fill={t['bg-1']} stroke={t.divider} />
      <rect x="83" y="28" width="28" height="12" fill={t['bg-0']} stroke={t.border} />
      <rect x="85" y="34" width="4" height="4" fill="none" stroke={t.border} />
      <rect x="91" y="34" width="4" height="4" fill={t['bg-2']} stroke={t.info} />
      <rect x="83" y="44" width="28" height="12" fill={t['bg-0']} stroke={t.accent} />
      <path d="M62,38 H70 V50 H83" fill="none" stroke={t.accent} strokeWidth="1" />
      <rect x="0" y="73" width="120" height="7" fill={t['bg-1']} />
      <line x1="0" y1="73" x2="120" y2="73" stroke={t.divider} />
      <rect x="26" y="76" width="30" height="1.5" fill={t['text-2']} />
    </svg>
  );
}
