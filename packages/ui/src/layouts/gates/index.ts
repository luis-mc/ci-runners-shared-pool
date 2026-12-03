// The Gate Board layout (CRSP478): its entry in the registry reads these. `GATES_LAYOUT` is the `LayoutInfo`; the
// orchestrator adds it to `LAYOUTS` at the join.
import type { LayoutInfo } from '../registry';
import { GatesFrame } from './Frame';
import { GatesMachines } from './screens/GatesMachines';
import { GatesRepositories } from './setup';
import { GatesPreview } from './Preview';
import { GatesRun } from './GatesRun';
import { GATES_THEME_ID } from './themeData';
import { GatesOverview } from './overview/GatesOverview';
import { GatesPool } from './overview/GatesPool';

export { GatesFrame } from './Frame';
export { GatesPreview } from './Preview';
export { GATES_THEME_ID, gatesTheme, themeDeclarations } from './themeData';
export { Elbow, Rack, RouteStrip, Tag } from './Trace';
export type {
  ElbowProps,
  RackMachine,
  RackProps,
  RackSlot,
  RouteChip,
  RouteStripProps,
  TagProps,
  TraceRoute,
} from './Trace';

/** Gate Board (`gates`, CRSP478). Its CSS is `layouts/gates/gates.css` under `layout-gates`. */
export const GATES_LAYOUT: LayoutInfo = {
  slug: 'gates',
  rootClass: 'layout-gates',
  theme: GATES_THEME_ID,
  Frame: GatesFrame,
  Preview: GatesPreview,
  // The page bodies Gate Board arranges its own way (LOOK95 to LOOK98); `registry.ts` GATES_SCREENS names the same keys.
  jobsFirst: true,
  screens: {
    overview: GatesOverview,
    pool: GatesPool,
    run: GatesRun,
    machines: GatesMachines,
    repositories: GatesRepositories,
  },
};
