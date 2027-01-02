// The Mission Control layout (CRSP483): the registry entry the join registers as `MISSION_LAYOUT`. Its CSS is
// `mission.tokens.css` and `mission.css` under `layout-mission`; the join imports both from `ui.css`.
import type { LayoutInfo } from '../registry';
import { MissionFrame } from './Frame';
import { MissionPreview } from './Preview';
import { MISSION_THEME_ID } from './themeData';

export { MissionFrame } from './Frame';
export { MissionPreview } from './Preview';
export { MISSION_THEME_ID, missionTheme, themeDeclarations } from './themeData';

/** Mission Control (`mission`, CRSP483): a control room with a rail of numbered keys and one status sentence. */
export const MISSION_LAYOUT: LayoutInfo = {
  slug: 'mission',
  rootClass: 'layout-mission',
  theme: MISSION_THEME_ID,
  Frame: MissionFrame,
  Preview: MissionPreview,
};
