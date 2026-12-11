// THE window of the console (D442, LOOK261): header, menu, banner, strip, main column, action bar slot, status line and
// key hints, and (D477, LOOK266) the two optional slots, the status sentence over the page and the ruler row over the main
// column, both hidden until a look turns them on in its CSS. Built from the shared parts. Every layout mounts this one frame; its look is CSS keyed on the page root. The
// page passes the slots; this frame only places them.
import { useMemo, useState } from 'react';
import { useInRouterContext, useLocation } from 'react-router-dom';
import { ActionBarSlotContext } from '../../components/ActionBar';
import { KeyHintsProvider } from '../../components/KeyHints';
import type { FrameProps } from '../../components/Shell';
import { FrameCrumb } from '../../components/FrameCrumb';
import { FrameRuler, FrameStatusLine } from './FrameSlots';
import {
  FrameExtrasContext,
  HeaderLiveProvider,
  type FrameExtras,
} from '../../components/FrameExtras';

/**
 * What the one frame switches on for every layout (D442; the prototype's `SHARED_LAYOUT`): the list board (counts on the
 * choices, filters inside the pane). `commandLines` stays off (LOOK258 removed the line under titles) and the CRSP mark is
 * CSS (`topbar-logos.css`), so no layout draws its own logo.
 */
const EXTRAS: FrameExtras = { listBoard: true };

/** The screen of a path, as the prototype names it (`data-screen` on the frame): `screens.css` keys the page bodies on it.
 * Every other path is `page`. */
export function terminalScreenOf(path: string): string {
  if (path === '/' || path === '') return 'overview';
  if (path === '/pool') return 'pool';
  return 'page';
}

function useScreen(): string {
  // The frame is also drawn by a picture with no router around it (`Preview`, tests): there the screen is `page`.
  const inRouter = useInRouterContext();
  return inRouter ? terminalScreenOf(useLocation().pathname) : 'page';
}

/** The one frame, mounted by the console whatever the layout. */
export function Frame({
  header,
  menu,
  banner,
  strip,
  hints,
  status,
  place,
  placeInBand,
  attention,
  menuPlacement = 'top',
  children,
}: FrameProps) {
  const screen = useScreen();
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const host = useMemo(() => ({ slot }), [slot]);
  const page = (
    <>
      {/* D477: the two optional slots; the shared CSS hides them and a look turns one on in its CSS only. */}
      <FrameStatusLine attention={attention} big={screen === 'overview'} />
      {banner}
      {strip}
      <FrameRuler />
      <main className="ds-main ds-band" id="main" data-frame-band>
        <FrameCrumb place={place} placeInBand={placeInBand} />
        {children}
      </main>
    </>
  );
  return (
    <KeyHintsProvider>
      <FrameExtrasContext.Provider value={EXTRAS}>
        <HeaderLiveProvider>
          <ActionBarSlotContext.Provider value={host}>
            <div
              className="ds-frame"
              data-menu={menuPlacement === 'rail' ? 'rail' : undefined}
              data-screen={screen}
            >
              {header}
              {menuPlacement === 'rail' ? (
                <div className="ds-frame__body">
                  {menu}
                  <div className="ds-frame__page">{page}</div>
                </div>
              ) : (
                <>
                  {menu}
                  {page}
                </>
              )}
              {/* The action bar is drawn here, right after the main column and as a child of the frame, so it sticks
            against the whole frame: a tall header, menu or banner above the main column never holds it below
            its place over the key-hint bar at the top of the page (UX-71). */}
              <div className="ds-bar-slot" ref={setSlot} />
              {status}
              {hints}
            </div>
          </ActionBarSlotContext.Provider>
        </HeaderLiveProvider>
      </FrameExtrasContext.Provider>
    </KeyHintsProvider>
  );
}
