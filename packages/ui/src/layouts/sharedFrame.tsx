// LOOK260 (owner decision D442): the ONE window every layout draws. Whatever layout is chosen, the console mounts the
// Terminal frame with these extras on, so the component tree, the views, the words and the data are the same; only CSS
// keyed on the page root differs. Where a layout once switched a feature on for itself (Bulletin's data time and list
// board, its numbered menu; Radar's stat tile glyphs and "Needs you" count) the feature is now on for every layout.
// `commandLines` stays off (LOOK258 removed the command line under titles) and so does a layout `logo` (the CRSP mark
// is CSS, `topbar-logos.css`). LOOK261 folds this wrapper into `current/Frame.tsx` and deletes the nine other frames.
import { useMemo } from 'react';
import { FrameExtrasContext, type FrameExtras } from '../components/FrameExtras';
import type { FrameProps } from '../components/Shell';
import { Frame } from './current/Frame';

const EXTRAS: FrameExtras = { headerFacts: true, listBoard: true };

export function SharedFrame(props: FrameProps) {
  const extras = useMemo(() => EXTRAS, []);
  return (
    <FrameExtrasContext.Provider value={extras}>
      <Frame {...props} />
    </FrameExtrasContext.Provider>
  );
}
