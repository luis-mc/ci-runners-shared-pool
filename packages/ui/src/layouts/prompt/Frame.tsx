// The Prompt layout's window (slug `prompt`, "Prompt", CRSP479): the page is a shell session. Everything on screen is a
// shared part (`Frame` of the shell, the header and its Commands button, the menu, `Pane`, `KeyHints`); the prompt
// look is `prompt.css` under `layout-prompt`. This frame adds one line between the header and the menu, the place as a
// row of path segments with a block caret (CRSP569; decoration, hidden from assistive technology; the menu below stays
// the way to move). The page passes data and nodes only.
import { useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { FrameExtrasContext, type FrameExtras } from '../../components/FrameExtras';
import { Frame, type FramePlace, type FrameProps } from '../../components/Shell';

/** The path segments of the place: the product command, then the area and the page, from the address. */
export function promptSegments(pathname: string): string[] {
  const parts = pathname.split('/').filter(Boolean);
  return ['crsp', ...(parts.length ? parts.slice(0, 3) : ['overview'])];
}

/** The segments from the place the console reports (the area, then the section), as the prototype's line reads. */
function placeSegments(place: FramePlace | undefined, pathname: string): string[] {
  const labels = place?.trail.map((s) => s.label.toLowerCase()) ?? [];
  // An area with sections opens on its first one (Pool: Overview), as the prototype's line reads.
  if (
    labels.length === 1 &&
    labels[0] === 'pool' &&
    pathname.replace(/\/$/, '') === '/pool'
  )
    labels.push('overview');
  return labels.length > 0 ? ['crsp', ...labels.slice(0, 4)] : promptSegments(pathname);
}

function PromptLine({ place }: { place: FramePlace | undefined }) {
  const { pathname } = useLocation();
  return (
    <div className="prompt-line ds-band" data-frame-band aria-hidden="true">
      <span className="prompt-path">
        {placeSegments(place, pathname).map((s, i) => (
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

export function PromptFrame({ header, menu, place, ...rest }: FrameProps) {
  // The area's section row (`Tabs section`) is drawn under the menu, as the prototype's second menu row.
  const [sections, setSections] = useState<HTMLElement | null>(null);
  const extras = useMemo<FrameExtras>(() => ({ sectionSlot: sections }), [sections]);
  return (
    <FrameExtrasContext.Provider value={extras}>
      <Frame
        {...rest}
        {...(place ? { place } : {})}
        header={
          <>
            {header}
            <PromptLine place={place} />
          </>
        }
        menu={
          <>
            {menu}
            <div className="prompt-sections ds-band" ref={setSections} />
          </>
        }
      />
    </FrameExtrasContext.Provider>
  );
}
