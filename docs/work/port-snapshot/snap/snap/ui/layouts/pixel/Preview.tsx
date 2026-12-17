// The picker thumbnail of Pixel: a small window with the cartridge strip and its bot, a pressed-in menu plate beside
// plates with a hard shadow, and two panels with a hard shadow. Drawn with the theme's colours in the mode asked for.
import { pixelTheme } from './themeData';
import type { LayoutPreviewProps } from '../registry';

export function PixelPreview({ mode }: LayoutPreviewProps) {
  const t = pixelTheme[mode];
  return (
    <svg
      role="img"
      aria-label={`Pixel, ${mode}`}
      viewBox="0 0 120 80"
      width="100%"
      data-layout-preview="pixel"
      shapeRendering="crispEdges"
    >
      <rect width="120" height="80" fill={t['bg-0']} stroke={t.divider} strokeWidth="2" />
      <rect x="6" y="5" width="18" height="6" fill={t.text} />
      <rect x="104" y="4" width="8" height="8" fill={t.accent} />
      <rect x="6" y="16" width="20" height="8" fill={t.accent} />
      <rect x="31" y="18" width="20" height="8" fill={t.divider} />
      <rect
        x="30"
        y="17"
        width="20"
        height="8"
        fill={t['bg-1']}
        stroke={t.border}
        strokeWidth="2"
      />
      <rect x="58" y="18" width="20" height="8" fill={t.divider} />
      <rect
        x="57"
        y="17"
        width="20"
        height="8"
        fill={t['bg-1']}
        stroke={t.border}
        strokeWidth="2"
      />
      <rect x="10" y="34" width="46" height="30" fill={t.divider} />
      <rect
        x="6"
        y="30"
        width="46"
        height="30"
        fill={t['bg-1']}
        stroke={t.border}
        strokeWidth="2"
      />
      <rect x="10" y="36" width="20" height="4" fill={t.text} />
      <rect x="10" y="44" width="30" height="2" fill={t['text-2']} />
      <rect x="10" y="50" width="12" height="4" fill={t.ok} />
      <rect x="70" y="34" width="46" height="30" fill={t.divider} />
      <rect
        x="66"
        y="30"
        width="46"
        height="30"
        fill={t['bg-1']}
        stroke={t.border}
        strokeWidth="2"
      />
      <rect x="70" y="36" width="20" height="4" fill={t.text} />
      <rect x="70" y="44" width="26" height="2" fill={t.waiting} />
      <rect x="0" y="70" width="120" height="10" fill={t['bg-1']} />
      <rect x="6" y="74" width="30" height="2" fill={t['text-2']} />
    </svg>
  );
}
