// The Pool Map layout's window (slug `poolmap`, "Pool Map", CRSP490): the shared window with the rail of a pool map
// under the header. Everything on screen is a shared part (`Frame` of the shell, `Pane`, `StatTile`, `NeedsYou`,
// `PoolTree`, `KeyHints`, the menu); the look is `poolmap.css` under `layout-poolmap`. The page passes data and nodes only.
import { Frame as SharedFrame, type FrameProps } from '../../components/Shell';

export function PoolMapFrame(props: FrameProps) {
  return <SharedFrame {...props} />;
}
