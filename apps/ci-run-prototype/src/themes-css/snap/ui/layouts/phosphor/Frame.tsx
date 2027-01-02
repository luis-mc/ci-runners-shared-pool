// The Phosphor layout's window (slug `phosphor`, "Phosphor", CRSP482): a single-colour CRT. Everything on screen is a
// shared part (`Frame` of the shell, `Pane`, `StatTile`, `KeyHints`, the menu); the look is `phosphor.css` under
// `layout-phosphor`: inverse-video title bars, box-drawing frames, a block caret and a function-key legend. The page
// passes data and nodes only.
import { Frame, type FrameProps } from '../../components/Shell';

export function PhosphorFrame(props: FrameProps) {
  return <Frame {...props} />;
}
