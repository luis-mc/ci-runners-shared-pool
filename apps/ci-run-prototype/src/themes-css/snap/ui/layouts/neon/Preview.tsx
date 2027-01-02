// The picker thumbnail of Neon: a small window with a tube line under the header, a row of keys with one lit pink,
// two cards with a coloured bar and a lit tile row. Drawn with the theme's colours, never a screenshot, and in the
// mode asked for.
import type { LayoutPreviewProps } from '../registry';
import { neonTheme } from './themeData';

export function NeonPreview({ mode }: LayoutPreviewProps) {
  const t = neonTheme[mode];
  const id = `neon-tube-${mode}`;
  return (
    <svg
      role="img"
      aria-label={`Neon, ${mode}`}
      viewBox="0 0 120 80"
      width="100%"
      data-layout-preview="neon"
    >
      <defs>
        <linearGradient id={id} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor={t.accent} />
          <stop offset="0.45" stopColor={t.info} />
          <stop offset="1" stopColor={t.note} />
        </linearGradient>
      </defs>
      <rect width="120" height="80" fill={t['bg-0']} stroke={t.divider} />
      <rect x="6" y="5" width="24" height="3" fill={t.accent} />
      <rect x="86" y="5" width="28" height="3" fill={t['text-2']} />
      <rect x="0" y="12" width="120" height="1.5" fill={`url(#${id})`} />
      <rect
        x="6"
        y="17"
        width="14"
        height="6"
        rx="2"
        fill={t['bg-2']}
        stroke={t.border}
      />
      <rect
        x="23"
        y="17"
        width="14"
        height="6"
        rx="2"
        fill={t['bg-1']}
        stroke={t.accent}
        strokeWidth="1.5"
      />
      <rect
        x="40"
        y="17"
        width="14"
        height="6"
        rx="2"
        fill={t['bg-2']}
        stroke={t.border}
      />
      <rect x="6" y="27" width="22" height="12" rx="2" fill={t['bg-1']} stroke={t.ok} />
      <rect
        x="31"
        y="27"
        width="22"
        height="12"
        rx="2"
        fill={t['bg-1']}
        stroke={t.note}
      />
      <rect
        x="56"
        y="27"
        width="22"
        height="12"
        rx="2"
        fill={t['bg-1']}
        stroke={t.waiting}
      />
      <rect
        x="81"
        y="27"
        width="22"
        height="12"
        rx="2"
        fill={t['bg-1']}
        stroke={t.problem}
      />
      <rect
        x="6"
        y="43"
        width="52"
        height="22"
        rx="3"
        fill={t['bg-1']}
        stroke={t.divider}
      />
      <rect x="6" y="43" width="2" height="22" fill={t.accent} />
      <rect
        x="62"
        y="43"
        width="52"
        height="22"
        rx="3"
        fill={t['bg-1']}
        stroke={t.divider}
      />
      <rect x="62" y="43" width="2" height="22" fill={t.note} />
      <rect
        x="6"
        y="69"
        width="108"
        height="6"
        rx="3"
        fill={t['bg-1']}
        stroke={t.divider}
      />
    </svg>
  );
}
