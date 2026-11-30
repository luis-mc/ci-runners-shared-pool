// The Pulse window (slug `pulse`, "Pulse", CRSP484): the menu is a rail at the left, the page opens with its strip
// of big numbers and block sparklines, then the lists. Everything on screen is a shared part: the shell `Frame`
// places the header, the rail menu (`menuPlacement: rail`, component 2), the banner, the page and the key hints;
// the look is `pulse.css` under `layout-pulse`. The page passes data and nodes only.
import { Frame, type FrameProps } from '../../components/Shell';

export function PulseFrame(props: FrameProps) {
  return <Frame {...props} menuPlacement="rail" />;
}
