// The Phosphor layout (CRSP482). The orchestrator registers `PHOSPHOR_LAYOUT` in `layouts/registry.ts` and imports
// `phosphor.css` and `phosphor.tokens.css` from `ui.css` at the join.
import type { LayoutInfo } from '../registry';
import { PhosphorFrame } from './Frame';
import { PhosphorPreview } from './Preview';
import { PHOSPHOR_THEME_ID } from './themeData';

export { PhosphorFrame } from './Frame';
export { PhosphorPreview } from './Preview';
export { PHOSPHOR_THEME_ID, phosphorTheme, themeDeclarations } from './themeData';

/** Phosphor (`phosphor`): a single-colour CRT. CSS `layouts/phosphor/phosphor.css` under `layout-phosphor`. */
export const PHOSPHOR_LAYOUT: LayoutInfo = {
  slug: 'phosphor',
  rootClass: 'layout-phosphor',
  theme: PHOSPHOR_THEME_ID,
  Frame: PhosphorFrame,
  Preview: PhosphorPreview,
};
