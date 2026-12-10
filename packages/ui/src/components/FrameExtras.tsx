// What the one frame (D442) adds to the shared parts inside it (CRSP511, additive): the area's section row under the main
// menu, the `crsp` command line under a title or choice (off: LOOK258 removed it), counts on the choices of a list, and
// the page's live mark in the top bar (`HeaderLive`, LOOK258). A part drawn with no frame around it (a test) gets none.
import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';

export interface FrameExtras {
  /** Where a section row (`Tabs section`) is drawn instead of in the page: under the frame's main menu. */
  readonly sectionSlot?: HTMLElement | null | undefined;
  /** Titles, panes and choices that name their `crsp` command show it as a prompt line. */
  readonly commandLines?: boolean | undefined;
  /** Choice rows show the count each choice holds, and a list puts its filters inside its pane, above the table. */
  readonly listBoard?: boolean | undefined;
  /** A list board keeps its filters folded under one summary line until the reader opens them (LOOK96, Gate Board). */
  readonly foldFilters?: boolean | undefined;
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
 * never a portal or `document.querySelector`. Mounted by the one frame; the header and `PageHeader` read it.
 */
export interface HeaderLive {
  /** What the page published, or null when it publishes none. */
  readonly live: ReactNode;
  readonly setLive: (live: ReactNode) => void;
  /** True inside the frame's provider: the header has the slot. Without a frame the page draws its live mark itself. */
  readonly hosted: boolean;
}

const NO_LIVE: HeaderLive = { live: null, setLive: () => undefined, hosted: false };

export const HeaderLiveContext = createContext<HeaderLive>(NO_LIVE);

export function HeaderLiveProvider({ children }: { children: ReactNode }) {
  const [live, setLive] = useState<ReactNode>(null);
  const value = useMemo<HeaderLive>(() => ({ live, setLive, hosted: true }), [live]);
  return (
    <HeaderLiveContext.Provider value={value}>{children}</HeaderLiveContext.Provider>
  );
}

export function useHeaderLive(): HeaderLive {
  return useContext(HeaderLiveContext);
}
