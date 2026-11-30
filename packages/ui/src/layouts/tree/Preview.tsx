// The picker thumbnail of Tree: a small window with a prompt and the product name in the header, two menu rows (the
// second behind a branch), two outlines side by side with wire marks between them, and the key-hint foot. Drawn with
// the theme's colours, never a screenshot, and in the mode asked for.
import { treeTheme } from './themeData';
import type { LayoutPreviewProps } from '../registry';

export function TreePreview({ mode }: LayoutPreviewProps) {
  const t = treeTheme[mode];
  return (
    <svg
      role="img"
      aria-label={`Tree, ${mode}`}
      viewBox="0 0 120 80"
      width="100%"
      data-layout-preview="tree"
    >
      <rect width="120" height="80" fill={t['bg-0']} stroke={t.divider} />
      <rect y="0" width="120" height="14" fill={t['bg-1']} />
      <rect x="6" y="5" width="3" height="4" fill={t.ok} />
      <rect x="12" y="5" width="22" height="4" fill={t.text} />
      <rect x="84" y="5" width="30" height="4" fill={t['bg-0']} stroke={t.border} />
      <line x1="0" y1="14" x2="120" y2="14" stroke={t.divider} />
      <rect x="6" y="18" width="16" height="5" fill={t.text} />
      <rect x="28" y="19" width="14" height="3" fill={t['text-2']} />
      <rect x="48" y="19" width="14" height="3" fill={t['text-2']} />
      <rect x="10" y="26" width="12" height="2" fill={t['text-3']} />
      <rect x="26" y="26" width="14" height="2" fill={t.ok} />
      <rect x="6" y="36" width="2" height="2" fill={t['text-3']} />
      <rect x="10" y="36" width="38" height="2" fill={t['text-2']} />
      <rect x="12" y="42" width="30" height="2" fill={t['text-2']} />
      <rect x="12" y="48" width="24" height="2" fill={t.waiting} />
      <rect x="54" y="38" width="12" height="1" fill={t.border} />
      <rect x="54" y="44" width="12" height="1" fill={t.border} />
      <rect x="54" y="50" width="12" height="1" fill={t.border} />
      <rect x="72" y="36" width="2" height="2" fill={t['text-3']} />
      <rect x="76" y="36" width="38" height="2" fill={t['text-2']} />
      <rect x="78" y="42" width="30" height="2" fill={t['text-2']} />
      <rect x="78" y="48" width="24" height="2" fill={t.ok} />
      <rect x="0" y="70" width="120" height="10" fill={t['bg-1']} />
      <line x1="0" y1="70" x2="120" y2="70" stroke={t.divider} />
      <rect x="6" y="74" width="8" height="3" fill={t['bg-2']} stroke={t.border} />
      <rect x="18" y="74" width="24" height="2" fill={t['text-2']} />
    </svg>
  );
}
