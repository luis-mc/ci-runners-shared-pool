// The picker thumbnail of Mission Control: a small window with the rail of numbered keys at the left (the open one lit),
// the status sentence across the top of the page in the waiting colour, two framed panels with corner marks and the
// legend at the foot. Drawn with the theme's colours, never a screenshot, and in the mode asked for.
import type { LayoutPreviewProps } from '../registry';
import { missionTheme } from './themeData';

export function MissionPreview({ mode }: LayoutPreviewProps) {
  const t = missionTheme[mode];
  return (
    <svg
      role="img"
      aria-label={`Mission Control, ${mode}`}
      viewBox="0 0 120 80"
      width="100%"
      data-layout-preview="mission"
    >
      <rect width="120" height="80" fill={t['bg-0']} stroke={t.divider} />
      <rect width="26" height="80" fill={t['bg-1']} />
      <line x1="26" y1="0" x2="26" y2="80" stroke={t.border} />
      <rect x="4" y="5" width="16" height="3" fill={t.accent} />
      <rect x="4" y="14" width="4" height="4" fill="none" stroke={t['text-2']} />
      <rect x="10" y="15" width="12" height="2" fill={t['text-2']} />
      <rect x="2" y="21" width="22" height="6" fill={t.accent} />
      <rect x="4" y="23" width="4" height="2" fill={t['on-accent']} />
      <rect x="10" y="23" width="10" height="2" fill={t['on-accent']} />
      <rect x="4" y="31" width="4" height="4" fill="none" stroke={t['text-2']} />
      <rect x="10" y="32" width="10" height="2" fill={t['text-2']} />
      <rect
        x="32"
        y="6"
        width="82"
        height="12"
        fill={t['waiting-bg']}
        stroke={t.waiting}
      />
      <rect x="32" y="6" width="3" height="12" fill={t.waiting} />
      <rect x="40" y="10" width="46" height="2" fill={t.text} />
      <rect x="40" y="14" width="30" height="1.5" fill={t['text-2']} />
      <rect x="32" y="24" width="38" height="36" fill={t['bg-1']} stroke={t.divider} />
      <path d="M32 27v-3h3M70 57v3h-3" fill="none" stroke={t.border} />
      <rect x="36" y="30" width="22" height="2" fill={t['text-2']} />
      <rect x="36" y="38" width="14" height="5" fill={t.ok} />
      <rect x="36" y="48" width="28" height="2" fill={t['text-3']} />
      <rect x="76" y="24" width="38" height="36" fill={t['bg-1']} stroke={t.divider} />
      <path d="M76 27v-3h3M114 57v3h-3" fill="none" stroke={t.border} />
      <rect x="80" y="30" width="20" height="2" fill={t['text-2']} />
      <rect x="80" y="38" width="14" height="5" fill={t.waiting} />
      <rect x="80" y="48" width="26" height="2" fill={t['text-3']} />
      <rect x="26" y="72" width="94" height="8" fill={t['bg-1']} />
      <line x1="26" y1="72" x2="120" y2="72" stroke={t.divider} />
      <rect x="32" y="75" width="3" height="3" fill="none" stroke={t['text-2']} />
      <rect x="37" y="76" width="18" height="1.5" fill={t['text-2']} />
    </svg>
  );
}
