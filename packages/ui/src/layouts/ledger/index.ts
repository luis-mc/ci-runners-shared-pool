// The Ledger layout (CRSP487): its entry for the registry (`LEDGER_LAYOUT`), the orchestrator registers it at the join.
import type { LayoutInfo } from '../registry';
import { LedgerFrame } from './Frame';
import { LedgerPreview } from './Preview';
import { LEDGER_THEME_ID } from './themeData';

export { LedgerFrame } from './Frame';
export { LedgerPreview } from './Preview';
export {
  LEDGER_THEME_ID,
  LEDGER_THEME_NAME,
  ledgerTheme,
  themeDeclarations,
} from './themeData';

/** Ledger (`ledger`): the pool on a receipt roll. Its CSS is `layouts/ledger/ledger.css` under `layout-ledger`. */
export const LEDGER_LAYOUT: LayoutInfo = {
  slug: 'ledger',
  rootClass: 'layout-ledger',
  theme: LEDGER_THEME_ID,
  Frame: LedgerFrame,
  Preview: LedgerPreview,
};
