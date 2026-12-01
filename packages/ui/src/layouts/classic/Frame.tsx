// The Classic layout's window (slug `classic`, "Frames", CRSP476): the console you already know with the clutter taken
// out. Same header, same two menu rows, boxed panes with the title in the border and one frame wide. Everything on
// screen is a shared part (`Frame` of the shell, `Pane`, `KeyHints`, the menu); the look is `classic.css` under
// `layout-classic`. The page passes data and nodes only.
import { Frame, type FrameProps } from '../../components/Shell';

export function ClassicFrame(props: FrameProps) {
  return <Frame {...props} />;
}
