// The Pixel layout's window (slug `pixel`, "Pixel", CRSP485): the same slots as every layout, built from the shared
// parts (header, menu, banner, strip, main column, action bar slot, status line, key hints). The page passes the slots;
// this frame only places them and adds the cartridge strip: the product mark in the 5 by 7 face and one idle bot.
// The strip is decoration (`aria-hidden`); the product name is in the header already.
import { useMemo, useState } from 'react';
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
        <div
          className="ds-frame px-frame"
          data-menu={menuPlacement === 'rail' ? 'rail' : undefined}
        >
          <div className="px-cartridge" aria-hidden="true" data-frame-band>
            <PixelText text="CRSP" scale={3} />
            <Bot pose="idle" size={2} />
          </div>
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
      </ActionBarSlotContext.Provider>
    </KeyHintsProvider>
  );
}
