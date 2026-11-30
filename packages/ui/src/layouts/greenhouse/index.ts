// The Greenhouse layout (CRSP488). The orchestrator registers GREENHOUSE_LAYOUT in `layouts/registry.ts` at the join.
import type { LayoutInfo } from '../registry';
import { GreenhouseFrame } from './Frame';
import { GreenhousePreview } from './Preview';
import { GREENHOUSE_THEME_ID } from './themeData';

export { GreenhouseFrame } from './Frame';
export { GreenhousePreview } from './Preview';
export { Plant, PlantHead, plantOfJob, plantRows, stemRows } from './Plant';
export type { PlantKind, PlantJobState } from './Plant';
export { GREENHOUSE_THEME_ID, greenhouseTheme, themeDeclarations } from './themeData';

/** Greenhouse (`greenhouse`): machines as planters, runners as plants, jobs as growth. CSS: `greenhouse.css` under `layout-greenhouse`. */
export const GREENHOUSE_LAYOUT: LayoutInfo = {
  slug: 'greenhouse',
  rootClass: 'layout-greenhouse',
  theme: GREENHOUSE_THEME_ID,
  Frame: GreenhouseFrame,
  Preview: GreenhousePreview,
};
