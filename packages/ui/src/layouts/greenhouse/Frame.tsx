// The Greenhouse layout's window (slug `greenhouse`, CRSP488): the shared window with its slots, nothing else. Every
// pane, tag, tile and key hint on screen is a shared part; the look (trays on a bench, plants for jobs) is
// `greenhouse.css` under `layout-greenhouse`. The page passes data and nodes only.
import { Frame, type FrameProps } from '../../components/Shell';

export function GreenhouseFrame(props: FrameProps) {
  return <Frame {...props} />;
}
