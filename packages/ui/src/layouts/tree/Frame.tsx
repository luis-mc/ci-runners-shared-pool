// The Tree layout's window (slug `tree`, "Tree", CRSP480): a prompt-shaped frame, a thin re-skin of the shared window.
// The header, the two menu rows, the banner, the page and the key hints are the shared parts of the shell; the look
// (a prompt before the product name, bars between the menu entries, a branch before the second row) is `tree.css`
// under `layout-tree`. The page passes data and nodes only.
import { Frame, type FrameProps } from '../../components/Shell';

export function TreeFrame(props: FrameProps) {
  return <Frame {...props} />;
}
