// The Prompt layout's window (slug `prompt`, "Prompt", CRSP479): the page is a shell session. Everything on screen is a
// shared part (`Frame` of the shell, the header and its Commands button, the menu, `Pane`, `KeyHints`); the prompt
// look is `prompt.css` under `layout-prompt`. This frame adds one line between the header and the menu, the place as a
// row of path segments with a block caret (CRSP569; decoration, hidden from assistive technology; the menu below stays
// the way to move). The page passes data and nodes only.
import { useLocation } from 'react-router-dom';
import { Frame, type FrameProps } from '../../components/Shell';

/** The path segments of the place: the product command, then the area and the page, from the address. */
export function promptSegments(pathname: string): string[] {
  const parts = pathname.split('/').filter(Boolean);
  return ['crsp', ...(parts.length ? parts.slice(0, 3) : ['overview'])];
}

function PromptLine() {
  const { pathname } = useLocation();
  return (
    <div className="prompt-line ds-band" data-frame-band aria-hidden="true">
      <span className="prompt-path">
        {promptSegments(pathname).map((s, i) => (
          <span key={`${i}-${s}`} className="prompt-seg" data-i={Math.min(i, 4)}>
            {s}
          </span>
        ))}
      </span>
      <span className="prompt-go">❯</span>
      <span className="prompt-caret" />
    </div>
  );
}

export function PromptFrame({ header, ...rest }: FrameProps) {
  return (
    <Frame
      {...rest}
      header={
        <>
          {header}
          <PromptLine />
        </>
      }
    />
  );
}
