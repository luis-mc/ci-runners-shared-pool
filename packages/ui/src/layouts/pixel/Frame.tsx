// The Pixel layout's window (slug `pixel`, "Pixel", CRSP485): the same slots as every layout, built from the shared
// parts (header, menu, banner, strip, main column, action bar slot, status line, key hints). The page passes the slots;
// this frame only places them and gives the header its logo (CRSP792): the product mark in the 5 by 7 face beside one idle bot, on a cartridge label.
// The logo is decoration (`aria-hidden`); the header names the product.
import { useMemo, useState } from 'react';
import { FrameExtrasContext, type FrameExtras } from '../../components/FrameExtras';
import { ActionBarSlotContext } from '../../components/ActionBar';
import { KeyHintsProvider } from '../../components/KeyHints';
import type { FrameProps } from '../../components/Shell';
import { FrameCrumb } from '../../components/FrameCrumb';
import { Bot, PixelText } from './Sprite';

export function PixelFrame({
  header,
  menu,
  banner,
  strip,
  hints,
  status,
  menuPlacement = 'top',
  place,
  children,
}: FrameProps) {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const host = useMemo(() => ({ slot }), [slot]);
  const extras = useMemo<FrameExtras>(
    () => ({
      logo: (
        <span className="px-logo" aria-hidden="true">
          <Bot pose="idle" size={3} />
          <PixelText text="CRSP" scale={5} />
        </span>
      ),
    }),
    [],
  );
  const page = (
    <>
      {banner}
      {strip}
      <main className="ds-main ds-band" id="main" data-frame-band>
        <FrameCrumb place={place} />
        {children}
      </main>
    </>
  );
  return (
    <KeyHintsProvider>
      <ActionBarSlotContext.Provider value={host}>
        <FrameExtrasContext.Provider value={extras}>
          <div
            className="ds-frame px-frame"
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
            <div className="ds-bar-slot" ref={setSlot} />
            {status}
            {hints}
          </div>
        </FrameExtrasContext.Provider>
      </ActionBarSlotContext.Provider>
    </KeyHintsProvider>
  );
}
