// The picker thumbnail of Pulse: a small window with the rail at the left, a strip of three big numbers with block
// sparklines and a flat list under it. Drawn with the theme's colours, never a screenshot, and in the mode asked for.
import { pulseTheme } from './themeData';
import type { LayoutPreviewProps } from '../registry';

export function PulsePreview({ mode }: LayoutPreviewProps) {
  const t = pulseTheme[mode];
  return (
    <svg
      role="img"
      aria-label={`Pulse, ${mode}`}
      viewBox="0 0 120 80"
      width="100%"
      data-layout-preview="pulse"
    >
      <rect width="120" height="80" fill={t['bg-0']} stroke={t.divider} />
      <rect width="26" height="80" fill={t['bg-1']} />
      <rect x="5" y="6" width="14" height="3" fill={t.accent} />
      <rect x="5" y="16" width="16" height="2" fill={t.text} />
      <rect x="2" y="15" width="1.5" height="4" fill={t.accent} />
      <rect x="5" y="23" width="14" height="2" fill={t['text-2']} />
      <rect x="5" y="30" width="16" height="2" fill={t['text-2']} />
      <rect x="32" y="6" width="26" height="3" fill={t.text} />
      <rect x="32" y="16" width="8" height="2" fill={t['text-2']} />
      <rect x="32" y="21" width="14" height="7" fill={t.text} />
      <rect x="32" y="31" width="2" height="3" fill={t.accent} />
      <rect x="35" y="29" width="2" height="5" fill={t.accent} />
      <rect x="38" y="27" width="2" height="7" fill={t.accent} />
      <rect x="64" y="16" width="8" height="2" fill={t['text-2']} />
      <rect x="64" y="21" width="14" height="7" fill={t.waiting} />
      <rect x="96" y="16" width="8" height="2" fill={t['text-2']} />
      <rect x="96" y="21" width="14" height="7" fill={t.ok} />
      <rect x="32" y="42" width="82" height="8" fill={t['bg-1']} />
      <rect x="36" y="45" width="30" height="2" fill={t['text-2']} />
      <rect x="98" y="45" width="12" height="2" fill={t.ok} />
      <rect x="32" y="53" width="82" height="8" fill={t['waiting-bg']} />
      <rect x="36" y="56" width="36" height="2" fill={t.waiting} />
      <rect x="32" y="64" width="82" height="8" fill={t['bg-1']} />
      <rect x="36" y="67" width="24" height="2" fill={t['text-2']} />
    </svg>
  );
}
