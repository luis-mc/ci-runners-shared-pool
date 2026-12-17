// The Radar layout (CRSP489): the orchestrator's registry entry reads these. The CSS to import in `ui.css`:
// `./layouts/radar/radar.tokens.css` then `./layouts/radar/radar.css`.
import type { LayoutInfo } from '../registry';
import { RadarFrame } from './Frame';
import { RadarPreview } from './Preview';
import { RadarOverview } from './RadarOverview';
import { RADAR_THEME_ID } from './themeData';

export { RadarFrame } from './Frame';
export { RadarPreview } from './Preview';
export { RadarOverview } from './RadarOverview';
export { RADAR_THEME_ID, radarTheme, themeDeclarations } from './themeData';

/** Radar (`radar`): the pool as a radar scope. Its CSS is `layouts/radar/radar.css` under `layout-radar`. */
export const RADAR_LAYOUT: LayoutInfo = {
  slug: 'radar',
  rootClass: 'layout-radar',
  theme: RADAR_THEME_ID,
  Frame: RadarFrame,
  Preview: RadarPreview,
  statTile: { glyph: true, linkLine: true },
  headerNeeds: true,
  screens: { overview: RadarOverview },
};
