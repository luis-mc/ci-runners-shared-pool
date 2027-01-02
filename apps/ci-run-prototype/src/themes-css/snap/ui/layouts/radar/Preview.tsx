// The picker thumbnail of Radar: a scope with three rings and a sweep line, a header line and the key-hint foot.
// Drawn with the theme's colours, never a screenshot, and in the mode asked for.
import { radarTheme } from './themeData';
import type { LayoutPreviewProps } from '../registry';

export function RadarPreview({ mode }: LayoutPreviewProps) {
  const t = radarTheme[mode];
  return (
    <svg
      role="img"
      aria-label={`Radar, ${mode}`}
      viewBox="0 0 120 80"
      width="100%"
      data-layout-preview="radar"
    >
      <rect width="120" height="80" fill={t['bg-0']} stroke={t.divider} />
      <rect x="6" y="5" width="22" height="3" fill={t.text} />
      <rect x="92" y="5" width="22" height="3" fill={t['text-2']} />
      <line x1="0" y1="12" x2="120" y2="12" stroke={t.divider} />
      <circle cx="60" cy="40" r="8" fill="none" stroke={t.border} />
      <circle cx="60" cy="40" r="16" fill="none" stroke={t.border} opacity="0.7" />
      <circle cx="60" cy="40" r="24" fill="none" stroke={t.border} opacity="0.45" />
      <line x1="60" y1="40" x2="82" y2="26" stroke={t.accent} strokeWidth="1.5" />
      <rect x="70" y="38" width="4" height="4" fill={t.ok} />
      <rect x="48" y="28" width="4" height="4" fill={t.waiting} />
      <rect x="52" y="52" width="4" height="4" fill={t.info} />
      <rect x="8" y="20" width="22" height="2" fill={t['text-2']} />
      <rect x="8" y="26" width="16" height="2" fill={t['text-3']} />
      <rect x="0" y="73" width="120" height="7" fill={t['bg-1']} />
      <line x1="0" y1="73" x2="120" y2="73" stroke={t.divider} />
      <rect x="6" y="76" width="30" height="1.5" fill={t['text-2']} />
    </svg>
  );
}
