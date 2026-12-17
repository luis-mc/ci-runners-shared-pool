// The Neon layout (CRSP477): the entry the orchestrator registers in `layouts/registry.ts` (`layout-neon`), plus its
// frame, picker thumbnail and theme data. Its CSS is `neon.css` under `layout-neon` and the colours of its default
// theme are `neon.tokens.css`; both are imported by `ui.css` at the join.
import type { LayoutInfo } from '../registry';
import { NeonFrame } from './Frame';
import { NeonPreview } from './Preview';
import { NEON_THEME_ID } from './themeData';

export { NeonFrame } from './Frame';
export { NeonPreview } from './Preview';
export { NEON_THEME_ID, neonTheme, themeDeclarations } from './themeData';

/** Neon (`neon`): a night street of signs, lit tubes with halos. Its CSS is `layouts/neon/neon.css` under `layout-neon`. */
export const NEON_LAYOUT: LayoutInfo = {
  slug: 'neon',
  rootClass: 'layout-neon',
  theme: NEON_THEME_ID,
  Frame: NeonFrame,
  Preview: NeonPreview,
};
