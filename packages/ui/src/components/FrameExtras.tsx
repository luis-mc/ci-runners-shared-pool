// What a layout's frame adds to the shared parts inside it (CRSP511, additive). A frame that provides nothing (Terminal and
// every layout that does not opt in) gets the parts exactly as before: each extra is off unless the frame turns it on.
// Bulletin turns them on to draw the approved prototype: the area's section row under the main menu, the data time and
// role in the header, the `crsp` command line under a title or choice, and counts on the choices of a list.
import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';

export interface FrameExtras {
  /** Where a section row (`Tabs section`) is drawn instead of in the page: under the frame's main menu. */
  readonly sectionSlot?: HTMLElement | null | undefined;
  /** The header shows "Data as of" and the user's role beside the login. */
  readonly headerFacts?: boolean | undefined;
  /** Titles, panes and choices that name their `crsp` command show it as a prompt line. */
  readonly commandLines?: boolean | undefined;
  /** Choice rows show the count each choice holds, and a list puts its filters inside its pane, above the table. */
  readonly listBoard?: boolean | undefined;
  /** A list board keeps its filters folded under one summary line until the reader opens them (LOOK96, Gate Board). */
  readonly foldFilters?: boolean | undefined;
  /**
   * The layout's CRSP logo, drawn in the header where the product is named (CRSP792). Decoration in the layout's own
   * style; the header gives it the product's accessible name. Without it the header shows the plain word CRSP.
   */
  readonly logo?: ReactNode | undefined;
}

const NONE: FrameExtras = {};

export const FrameExtrasContext = createContext<FrameExtras>(NONE);

export function useFrameExtras(): FrameExtras {
  return useContext(FrameExtrasContext);
}

/** The `crsp` command of a title, pane or choice, as a prompt line; drawn only where the frame shows command lines. */
export function CommandLine({ cli }: { cli?: string | undefined }) {
  const { commandLines } = useFrameExtras();
  if (!commandLines || !cli) return null;
  return (
    <p className="ds-cmdline" title="The same in the crsp command line">
      <span aria-hidden="true">❯</span> <code>{cli}</code>
    </p>
  );
}

/**
 * LOOK260 (D442, LOOK258): the live mark of a list page in the top bar. The page publishes its `PageLive` through
 * `setLive`; the header draws `live` in `.ds-header__live`, before the version, styled as the version chip. A context,
 * never a portal or `document.querySelector`. Wired by the shared frame and read by the header in LOOK261.
 */
export interface HeaderLive {
  /** What the page published, or null when it publishes none. */
  readonly live: ReactNode;
  readonly setLive: (live: ReactNode) => void;
}

const NO_LIVE: HeaderLive = { live: null, setLive: () => undefined };

export const HeaderLiveContext = createContext<HeaderLive>(NO_LIVE);

export function HeaderLiveProvider({ children }: { children: ReactNode }) {
  const [live, setLive] = useState<ReactNode>(null);
  const value = useMemo<HeaderLive>(() => ({ live, setLive }), [live]);
  return (
    <HeaderLiveContext.Provider value={value}>{children}</HeaderLiveContext.Provider>
  );
}

export function useHeaderLive(): HeaderLive {
  return useContext(HeaderLiveContext);
}
