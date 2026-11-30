// The picker thumbnail of Greenhouse: a window with a header line, a bench with three planters, a bare ground line, a
// running plant, a bloom and a wilted one, and the key-hint foot. Drawn with the theme's colours, never a screenshot,
// and in the mode asked for.
import type { LayoutPreviewProps } from '../registry';
import { greenhouseTheme } from './themeData';

export function GreenhousePreview({ mode }: LayoutPreviewProps) {
  const t = greenhouseTheme[mode];
  return (
    <svg
      role="img"
      aria-label={`Greenhouse, ${mode}`}
      viewBox="0 0 120 80"
      width="100%"
      data-layout-preview="greenhouse"
    >
      <rect width="120" height="80" fill={t['bg-0']} stroke={t.divider} />
      <rect x="6" y="6" width="22" height="3" fill={t.text} />
      <rect x="92" y="6" width="22" height="3" fill={t['text-2']} />
      <line x1="0" y1="14" x2="120" y2="14" stroke={t.divider} />
      <rect x="6" y="18" width="14" height="2" fill={t['text-2']} />
      <rect x="24" y="18" width="14" height="2" fill={t.text} />
      <rect x="24" y="22" width="14" height="1.5" fill={t.accent} />
      <rect
        x="6"
        y="28"
        width="34"
        height="38"
        rx="2"
        fill={t['bg-1']}
        stroke={t.border}
      />
      <rect
        x="44"
        y="28"
        width="34"
        height="38"
        rx="2"
        fill={t['bg-1']}
        stroke={t.border}
      />
      <rect
        x="82"
        y="28"
        width="32"
        height="38"
        rx="2"
        fill={t['bg-1']}
        stroke={t.border}
      />
      <line x1="10" y1="60" x2="36" y2="60" stroke={t.border} />
      <line x1="48" y1="60" x2="74" y2="60" stroke={t.border} />
      <line x1="86" y1="60" x2="110" y2="60" stroke={t.border} />
      <line x1="16" y1="60" x2="16" y2="44" stroke={t['text-2']} />
      <circle cx="16" cy="42" r="2.5" fill={t.ok} />
      <line x1="28" y1="60" x2="28" y2="50" stroke={t['text-2']} />
      <circle cx="28" cy="48" r="2.5" fill={t.ok} />
      <line x1="58" y1="60" x2="58" y2="38" stroke={t['text-2']} />
      <circle cx="58" cy="36" r="3" fill={t.info} />
      <line x1="94" y1="60" x2="94" y2="42" stroke={t['text-2']} />
      <circle cx="94" cy="40" r="2.5" fill={t.problem} />
      <circle cx="104" cy="58" r="1.5" fill={t.waiting} />
      <rect x="0" y="73" width="120" height="7" fill={t['bg-1']} />
      <line x1="0" y1="73" x2="120" y2="73" stroke={t.divider} />
      <rect x="6" y="76" width="30" height="1.5" fill={t['text-2']} />
    </svg>
  );
}
