// The Sheet layout (CRSP486): the entry the registry reads (`SHEET_LAYOUT`) and the parts of the folder. Join: add
// `SHEET_LAYOUT` to `LAYOUTS` in `layouts/registry.ts`, `export * from './sheet'` in `layouts/index.ts`, and import
// `./layouts/sheet/sheet.tokens.css` and `./layouts/sheet/sheet.css` in `ui.css`.
import type { LayoutInfo } from '../registry';
import { SheetFrame } from './Frame';
import { SheetJobs } from './Jobs';
import { SheetRun } from './Run';
import { SheetPreview } from './Preview';
import { SHEET_THEME_ID } from './themeData';
import { SheetOverview } from './overview/SheetOverview';
import { SheetMachine, SheetMachines, SheetRunner } from './setup/SheetSetup';
import { SheetAddMachine, SheetRepositories, SheetSuggestions } from './setup/index';

export { SheetFrame } from './Frame';
export { SheetPreview } from './Preview';
export { SHEET_THEME_ID, sheetTheme, themeDeclarations } from './themeData';

/** Sheet (`sheet`): the console as one worksheet. Its CSS is `layouts/sheet/sheet.css` under `layout-sheet`. */
export const SHEET_LAYOUT: LayoutInfo = {
  slug: 'sheet',
  rootClass: 'layout-sheet',
  theme: SHEET_THEME_ID,
  Frame: SheetFrame,
  Preview: SheetPreview,
  headerNeeds: true,
  // The page bodies Sheet arranges its own way (LOOK105 on); `registry.ts` SHEET_SCREENS names the same keys.
  screens: {
    overview: SheetOverview,
    jobs: SheetJobs,
    run: SheetRun,
    machines: SheetMachines,
    machine: SheetMachine,
    runner: SheetRunner,
    addMachine: SheetAddMachine,
    repositories: SheetRepositories,
    suggestions: SheetSuggestions,
  },
};
