// The picker thumbnail of Ledger: a print head and a row of till keys on the counter, a roll of paper with a torn
// foot, two slips (one with a tilted stamp) and the display along the foot. Drawn with the theme's colours, never a
// screenshot, and in the mode asked for.
import type { LayoutPreviewProps } from '../registry';
import { ledgerTheme } from './themeData';

export function LedgerPreview({ mode }: LayoutPreviewProps) {
  const t = ledgerTheme[mode];
  return (
    <svg
      role="img"
      aria-label={`Ledger, ${mode}`}
      viewBox="0 0 120 80"
      width="100%"
      data-layout-preview="ledger"
    >
      <rect width="120" height="80" fill={t['bg-0']} stroke={t.divider} />
      <rect x="0" y="0" width="120" height="10" fill={t['bg-2']} />
      <line x1="0" y1="10" x2="120" y2="10" stroke={t.border} strokeWidth="1.5" />
      <rect x="6" y="4" width="22" height="3" fill={t.text} />
      <rect x="6" y="14" width="14" height="6" fill={t.accent} />
      <rect x="23" y="14" width="14" height="6" fill={t['bg-1']} stroke={t.border} />
      <rect x="40" y="14" width="14" height="6" fill={t['bg-1']} stroke={t.border} />
      <rect x="57" y="14" width="14" height="6" fill={t['bg-1']} stroke={t.border} />
      <rect x="26" y="22" width="68" height="46" fill={t['bg-1']} />
      <rect x="40" y="25" width="40" height="3" fill={t.text} />
      <line x1="30" y1="32" x2="90" y2="32" stroke={t.border} strokeDasharray="1 2" />
      <rect x="30" y="35" width="24" height="2" fill={t['text-2']} />
      <rect x="72" y="35" width="18" height="2" fill={t.text} />
      <rect x="30" y="40" width="30" height="2" fill={t['text-2']} />
      <rect x="76" y="40" width="14" height="2" fill={t.ok} />
      <rect
        x="64"
        y="46"
        width="22"
        height="9"
        fill="none"
        stroke={t.problem}
        strokeWidth="1.5"
        transform="rotate(-4 75 50)"
      />
      <rect x="30" y="58" width="22" height="5" fill={t.accent} />
      <path
        d="M26 68 l4 3 l4 -3 l4 3 l4 -3 l4 3 l4 -3 l4 3 l4 -3 l4 3 l4 -3 l4 3 l4 -3 l4 3 l4 -3 l4 3 l4 -3 l4 3 l4 -3 l4 3 l2 -3 z"
        fill={t['bg-1']}
      />
      <rect x="0" y="73" width="120" height="7" fill={t['bg-2']} />
      <line x1="0" y1="73" x2="120" y2="73" stroke={t.border} strokeWidth="1.5" />
      <rect x="6" y="76" width="20" height="1.5" fill={t.accent} />
      <rect x="84" y="76" width="30" height="1.5" fill={t['text-2']} />
    </svg>
  );
}
