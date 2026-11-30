// The Gate Board window (slug `gates`, "Gate Board", CRSP478): a control-room board. The menu is the shared rail menu
// (component 2, `placement: rail`, D161) in a column at the left, the page beside it, the key hints along the foot.
// Everything on screen is a shared part (`Frame` of the Terminal layout with the rail, `KeyHints`, the menu); the look
// is `gates.css` under `layout-gates`. The trace parts (route strip, tag, machine rack, elbow) are layout-local, in
// `Trace.tsx`. The page passes data and nodes only.
import { Frame, type FrameProps } from '../../components/Shell';

/** Gate Board always draws its menu as the rail; a page that asks for the top menu still gets the rail. */
export function GatesFrame(props: FrameProps) {
  return <Frame {...props} menuPlacement="rail" />;
}
