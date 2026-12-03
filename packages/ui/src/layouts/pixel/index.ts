// The Pixel layout (CRSP485): its entry for the registry. The orchestrator registers `PIXEL_LAYOUT` in
// `layouts/registry.ts` at the join; the CSS files are `pixel.tokens.css` and `pixel.css`, both imported by `ui.css`.
import type { LayoutInfo } from '../registry';
import { PixelFrame } from './Frame';
import { PixelJobs } from './PixelJobs';
import { PixelPreview } from './Preview';
import { PIXEL_THEME_ID } from './themeData';
import { PixelOverview } from './overview/PixelOverview';

export { PixelFrame } from './Frame';
export { PixelPreview } from './Preview';
export { Bot, PixelText, Sprite } from './Sprite';
export { PIXEL_THEME_ID, pixelTheme, themeDeclarations } from './themeData';

/** Pixel (`pixel`, CRSP485): the pool as a small yard built of tiles. CSS: `layouts/pixel/pixel.css` under `layout-pixel`. */
export const PIXEL_LAYOUT: LayoutInfo = {
  slug: 'pixel',
  rootClass: 'layout-pixel',
  theme: PIXEL_THEME_ID,
  Frame: PixelFrame,
  Preview: PixelPreview,
  // The page bodies Pixel arranges its own way (LOOK99, LOOK100); `registry.ts` PIXEL_SCREENS names the same keys.
  screens: {
    overview: PixelOverview,
    jobs: PixelJobs,
  },
};
