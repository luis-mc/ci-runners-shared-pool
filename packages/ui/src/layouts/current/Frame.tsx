// The Terminal layout's window (layout `current`, CRSP475): header, menu, banner, strip, main column, action bar slot,
// status line and key hints, built from the shared parts. The page passes the slots; this frame only places them.
import { useMemo, useState } from 'react';
import { ActionBarSlotContext } from '../../components/ActionBar';
import { KeyHintsProvider } from '../../components/KeyHints';
import type { FrameProps } from '../../components/Shell';

/** The Terminal frame; `layouts/registry.ts` registers it. Every layout's Frame takes `FrameProps`. */
export function Frame({
  header,
  menu,
  banner,
  strip,
  hints,
  status,
  menuPlacement = 'top',
  children,
}: FrameProps) {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const host = useMemo(() => ({ slot }), [slot]);
  const page = (
    <>
      {banner}
      {strip}
      <main className="ds-main ds-band" id="main" data-frame-band>
        {children}
      </main>
    </>
  );
  return (
    <KeyHintsProvider>
      <ActionBarSlotContext.Provider value={host}>
        <div
          className="ds-frame"
          data-menu={menuPlacement === 'rail' ? 'rail' : undefined}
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
    </KeyHintsProvider>
  );
}
