// LOOK240: the ONE layout the React tree ever sees. Whatever Theme is chosen, the console mounts this frame with these
// extras, so the component tree, the views, the words and the data are the same; only CSS on the root differs.
// Where main's layouts each switched a feature on for themselves (Bulletin's command lines and header facts, Radar's
// stat tile glyphs and "Needs you" count, Bulletin's numbered menu), the feature is now on for every Theme.
import { useMemo } from 'react';
import { FrameExtrasContext, type FrameExtras } from './snap/ui/components/FrameExtras';
import type { FrameProps } from './snap/ui/components/Shell';
import { TERMINAL_LAYOUT, type LayoutInfo } from './snap/ui/layouts/registry';
import { Frame } from './snap/ui/layouts/current/Frame';

const EXTRAS: FrameExtras = { headerFacts: true, commandLines: true, listBoard: true };

/** The shared window: main's Terminal frame (Neon and Phosphor already used it), with every frame extra on. */
export function SharedFrame(props: FrameProps) {
  const extras = useMemo(() => EXTRAS, []);
  return (
    <FrameExtrasContext.Provider value={extras}>
      <Frame {...props} />
    </FrameExtrasContext.Provider>
  );
}

export const SHARED_LAYOUT: LayoutInfo = {
  ...TERMINAL_LAYOUT,
  Frame: SharedFrame,
  numberKeys: true,
  statTile: { glyph: true, linkLine: true },
  headerNeeds: true,
};
