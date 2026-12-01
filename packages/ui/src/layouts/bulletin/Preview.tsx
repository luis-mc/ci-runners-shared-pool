// The picker thumbnail of Bulletin: a small board with the ANSI strip, the block-letter banner, a row of blue menu
// buttons with the current one lit, a double-line box and the key bar. Drawn with the theme's colours, never a
// screenshot, and in the mode asked for.
import { bulletinTheme } from './themeData';
import type { LayoutPreviewProps } from '../registry';

export function BulletinPreview({ mode }: LayoutPreviewProps) {
  const t = bulletinTheme[mode];
  const strip = [
    t.text,
    t.problem,
    t.ok,
    t.waiting,
    t.accent,
    t.info,
    t.note,
    t['text-3'],
  ];
  return (
    <svg
      role="img"
      aria-label={`Bulletin, ${mode}`}
      viewBox="0 0 120 80"
      width="100%"
      data-layout-preview="bulletin"
    >
      <rect width="120" height="80" fill={t['bg-0']} stroke={t.divider} />
      {strip.map((c, i) => (
        <rect key={i} x={i * 15} y="0" width="15" height="3" fill={c} />
      ))}
      <rect x="6" y="7" width="26" height="9" fill={t.note} />
      <rect x="36" y="7" width="26" height="4" fill={t.info} />
      <rect x="36" y="12" width="26" height="4" fill={t.waiting} />
      <rect x="6" y="20" width="18" height="6" fill={t.accent} />
      <rect x="27" y="20" width="18" height="6" fill={t.waiting} />
      <rect x="48" y="20" width="18" height="6" fill={t.accent} />
      <rect
        x="6"
        y="31"
        width="108"
        height="34"
        fill={t['bg-1']}
        stroke={t.border}
        strokeWidth="1.5"
      />
      <rect x="8.5" y="33.5" width="103" height="29" fill="none" stroke={t.border} />
      <rect x="12" y="37" width="30" height="2" fill={t.waiting} />
      <rect x="12" y="43" width="50" height="2" fill={t['text-2']} />
      <rect x="12" y="49" width="40" height="2" fill={t.ok} />
      <rect x="12" y="55" width="24" height="2" fill={t.problem} />
      <rect x="0" y="70" width="120" height="3" fill={t.border} opacity="0.6" />
      <rect x="0" y="73" width="120" height="7" fill={t.accent} />
      <rect x="6" y="76" width="36" height="2" fill={t['on-accent']} />
    </svg>
  );
}
