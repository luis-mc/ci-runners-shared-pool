// The Ledger layout's window (slug `ledger`, CRSP487): the shared window with its slots. The print head, the key row,
// the roll of slips and the display are the shared header, menu, main column and key-hint bar, drawn by `ledger.css`
// under `layout-ledger`. The page passes data and nodes only.
import { Frame, type FrameProps } from '../../components/Shell';

export function LedgerFrame(props: FrameProps) {
  return <Frame {...props} />;
}
