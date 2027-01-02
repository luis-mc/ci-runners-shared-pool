// The Neon layout's window (slug `neon`, "Neon", CRSP477): the shared window with its slots; the horizon line, the
// lit keys and the halos are `neon.css` under `layout-neon`. Everything on screen is a shared part (`Frame` of the
// shell, `Pane`, `StatTile`, `NeedsYou`, `KeyHints`, the menu); the page passes data and nodes only.
import { Frame, type FrameProps } from '../../components/Shell';

export function NeonFrame(props: FrameProps) {
  return <Frame {...props} />;
}
