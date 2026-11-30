// The Prompt layout's window (slug `prompt`, "Prompt", CRSP479): the page is a shell session. Everything on screen is a
// shared part (`Frame` of the shell, the header and its Commands button, the menu, the breadcrumbs, `Pane`,
// `KeyHints`); the prompt look (path segments, the `❯` mark, the caret) is `prompt.css` under `layout-prompt`. The page
// passes data and nodes only.
import { Frame, type FrameProps } from '../../components/Shell';

export function PromptFrame(props: FrameProps) {
  return <Frame {...props} />;
}
