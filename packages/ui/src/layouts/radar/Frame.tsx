// The Radar layout's window (slug `radar`, "Radar", CRSP489): the pool as a radar scope. Header, menu, banner, strip,
// main column, action bar slot, status line and key hints are the shared parts; the scope look (a ring grid behind
// the page, square cells, mono type) is `radar.css` under `layout-radar`. The page passes data and nodes only.
import { Frame, type FrameProps } from '../../components/Shell';

export function RadarFrame(props: FrameProps) {
  return <Frame {...props} />;
}
