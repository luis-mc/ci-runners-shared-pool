// The picker thumbnail of Pool Map: a header line, the lens bar with the current place filled, a pool node, a rail
// and three machine nodes with a state stripe on top. Drawn with the theme's colours, never a screenshot, and in the
// mode asked for.
import { poolmapTheme } from './themeData';
import type { LayoutPreviewProps } from '../registry';

export function PoolMapPreview({ mode }: LayoutPreviewProps) {
  const t = poolmapTheme[mode];
  return (
    <svg
      role="img"
      aria-label={`Pool Map, ${mode}`}
      viewBox="0 0 120 80"
      width="100%"
      data-layout-preview="poolmap"
    >
      <rect width="120" height="80" fill={t['bg-0']} stroke={t.divider} />
      <rect x="6" y="6" width="22" height="3" fill={t.accent} />
      <rect x="84" y="6" width="30" height="3" fill={t['text-2']} />
      <rect x="6" y="14" width="108" height="8" fill={t['bg-2']} opacity="0.5" />
      <rect x="7" y="15" width="20" height="6" fill={t.accent} />
      <rect x="32" y="17.5" width="14" height="2" fill={t.text} />
      <rect x="52" y="17.5" width="14" height="2" fill={t.text} />
      <rect x="38" y="28" width="44" height="12" fill={t['bg-2']} opacity="0.8" />
      <rect x="44" y="32" width="32" height="2" fill={t.text} />
      <line x1="60" y1="40" x2="60" y2="46" stroke={t.border} />
      <line x1="20" y1="46" x2="100" y2="46" stroke={t.border} />
      <rect x="8" y="48" width="30" height="20" fill={t['bg-1']} />
      <rect x="8" y="48" width="30" height="2" fill={t.ok} />
      <rect x="12" y="55" width="18" height="2" fill={t.text} />
      <rect x="45" y="48" width="30" height="20" fill={t['waiting-bg']} />
      <rect x="45" y="48" width="30" height="2" fill={t.waiting} />
      <rect x="49" y="55" width="18" height="2" fill={t.text} />
      <rect x="82" y="48" width="30" height="20" fill={t['problem-bg']} />
      <rect x="82" y="48" width="30" height="2" fill={t.problem} />
      <rect x="86" y="55" width="18" height="2" fill={t.text} />
      <rect x="0" y="73" width="120" height="7" fill={t['bg-1']} />
      <line x1="0" y1="73" x2="120" y2="73" stroke={t.divider} />
      <rect x="6" y="76" width="30" height="1.5" fill={t['text-2']} />
    </svg>
  );
}
