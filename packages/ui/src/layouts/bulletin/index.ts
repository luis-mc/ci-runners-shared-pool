// The Bulletin layout (CRSP481): the entry the orchestrator registers in `registry.ts` at the join.
import type { LayoutInfo } from '../registry';
import { BulletinFrame } from './Frame';
import { BulletinPreview } from './Preview';
import { BULLETIN_THEME_ID } from './themeData';
import { BulletinOverview } from './overview/BulletinOverview';
import { BulletinRun } from './overview/Run';
import {
  BulletinMachine,
  BulletinMachines,
  BulletinPool,
  BulletinRunner,
} from './pool/index';
import {
  BulletinAddMachine,
  BulletinLook,
  BulletinRepositories,
  BulletinSuggestions,
} from './setup/index';

export { BulletinFrame } from './Frame';
export { BulletinPreview } from './Preview';
export { BULLETIN_THEME_ID, bulletinTheme, themeDeclarations } from './themeData';

/** Bulletin (`bulletin`): a bulletin board with ANSI colour and double-line boxes. CSS: `bulletin.css` under `layout-bulletin`. */
export const BULLETIN_LAYOUT: LayoutInfo = {
  slug: 'bulletin',
  rootClass: 'layout-bulletin',
  theme: BULLETIN_THEME_ID,
  Frame: BulletinFrame,
  Preview: BulletinPreview,
  numberKeys: true,
  // The page bodies Bulletin arranges its own way (CRSP511); `registry.ts` BULLETIN_SCREENS names the same keys.
  screens: {
    overview: BulletinOverview,
    run: BulletinRun,
    pool: BulletinPool,
    machines: BulletinMachines,
    machine: BulletinMachine,
    addMachine: BulletinAddMachine,
    runner: BulletinRunner,
    repositories: BulletinRepositories,
    suggestions: BulletinSuggestions,
    look: BulletinLook,
  },
};
