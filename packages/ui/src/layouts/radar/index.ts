// The Radar layout (CRSP489): the orchestrator's registry entry reads these. The CSS to import in `ui.css`:
// `./layouts/radar/radar.tokens.css` then `./layouts/radar/radar.css`.
import type { LayoutInfo } from '../registry';
import { RadarFrame } from './Frame';
import { RadarPreview } from './Preview';
import { RadarOverview } from './RadarOverview';
import { RadarJobs } from './pool/RadarJobs';
import { RadarPool } from './pool/RadarPool';
import { RadarRun } from './pool/RadarRun';
import { RadarAddMachine } from './machines/RadarAddMachine';
import { RadarMachine } from './machines/RadarMachine';
import { RadarMachines } from './machines/RadarMachines';
import { RadarRunner } from './machines/RadarRunner';
import { RadarLook } from './setup/RadarLook';
import { RadarRepositories } from './setup/RadarRepositories';
import { RadarSuggestions } from './setup/RadarSuggestions';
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
  screens: {
    overview: RadarOverview,
    pool: RadarPool,
    jobs: RadarJobs,
    run: RadarRun,
    machines: RadarMachines,
    machine: RadarMachine,
    addMachine: RadarAddMachine,
    runner: RadarRunner,
    repositories: RadarRepositories,
    suggestions: RadarSuggestions,
    look: RadarLook,
  },
};
