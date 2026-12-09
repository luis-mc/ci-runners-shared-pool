// The Terminal layout's window (layout `current`, CRSP475): header, menu, banner, strip, main column, action bar slot,
// status line and key hints, built from the shared parts. The page passes the slots; this frame only places them.
import { useMemo, useState } from 'react';
import { useInRouterContext, useLocation } from 'react-router-dom';
import { ActionBarSlotContext } from '../../components/ActionBar';
import { KeyHintsProvider } from '../../components/KeyHints';
import type { FrameProps } from '../../components/Shell';
import { FrameCrumb } from '../../components/FrameCrumb';
import {
  FrameExtrasContext,
  useFrameExtras,
  type FrameExtras,
} from '../../components/FrameExtras';

// CRSP792: the Terminal's logo is a shell prompt: the accent prompt glyph, the bold mono name, a blinking block cursor.
const TERMINAL_LOGO = (
  <span className="term-logo" aria-hidden="true">
    <span className="term-logo__prompt">❯</span>
    <span className="term-logo__name">CRSP</span>
    <span className="term-logo__cursor">▊</span>
  </span>
);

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

/** The Terminal frame; `layouts/registry.ts` registers it. Every layout's Frame takes `FrameProps`. */
export function Frame({
  header,
  menu,
  banner,
  strip,
  hints,
  status,
  place,
  placeInBand,
  menuPlacement = 'top',
  children,
}: FrameProps) {
  const screen = useScreen();
  // Neon and Phosphor draw their window through this frame and bring their own logo; the Terminal's is the default.
  const outer = useFrameExtras();
  const extras = useMemo<FrameExtras>(
    () => ({ ...outer, logo: outer.logo ?? TERMINAL_LOGO }),
    [outer],
  );
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const host = useMemo(() => ({ slot }), [slot]);
  const page = (
    <>
      {banner}
      {strip}
      <main className="ds-main ds-band" id="main" data-frame-band>
        <FrameCrumb place={place} placeInBand={placeInBand} />
        {children}
      </main>
    </>
  );
  return (
    <KeyHintsProvider>
      <FrameExtrasContext.Provider value={extras}>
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
      </FrameExtrasContext.Provider>
    </KeyHintsProvider>
  );
}
