// The Pulse layout (CRSP484): its registry entry reads these. The orchestrator registers `PULSE_LAYOUT` in
// `layouts/registry.ts` and imports `pulse.tokens.css` and `pulse.css` in `ui.css` at the join.
import type { LayoutInfo } from '../registry';
import { PulseFrame } from './Frame';
import { PulsePreview } from './Preview';
import { PULSE_THEME_ID } from './themeData';

export { PulseFrame } from './Frame';
export { PulsePreview } from './Preview';
export { PULSE_THEME_ID, pulseTheme, themeDeclarations } from './themeData';

export const PULSE_LAYOUT: LayoutInfo = {
  slug: 'pulse',
  rootClass: 'layout-pulse',
  theme: PULSE_THEME_ID,
  Frame: PulseFrame,
  Preview: PulsePreview,
};
