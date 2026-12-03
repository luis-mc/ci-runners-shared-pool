// The Classic layout (CRSP476): its entry in the registry reads these.
export { ClassicFrame } from './Frame';
export { ClassicPreview } from './Preview';
export { CLASSIC_THEME_ID, classicTheme, themeDeclarations } from './themeData';
import type { ScreenTemplates } from '../registry';
import { ClassicOverview } from './overview/ClassicOverview';

/** The page bodies Classic arranges its own way (LOOK89); `registry.ts` CLASSIC_SCREEN_KEYS names the same keys. */
export const CLASSIC_SCREENS: ScreenTemplates = { overview: ClassicOverview };
