// The Pool Map layout (CRSP490): the entry the registry reads at the join, and the parts of the folder.
import type { LayoutInfo } from '../registry';
import { PoolMapFrame } from './Frame';
import { PoolMapPreview } from './Preview';
import { POOLMAP_THEME_ID } from './themeData';

/** Pool Map (`poolmap`): home is a map of the pool. Its CSS is `layouts/poolmap/poolmap.css` under `layout-poolmap`. */
export const POOLMAP_LAYOUT: LayoutInfo = {
  slug: 'poolmap',
  rootClass: 'layout-poolmap',
  theme: POOLMAP_THEME_ID,
  Frame: PoolMapFrame,
  Preview: PoolMapPreview,
};

export { PoolMapFrame, PoolMapPreview };
export { PoolRail, type PoolRailNode, type PoolRailTone } from './PoolRail';
export { POOLMAP_THEME_ID, poolmapTheme } from './themeData';
