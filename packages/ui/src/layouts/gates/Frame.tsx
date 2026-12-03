// The Gate Board window (slug `gates`, "Gate Board", CRSP478; arrangement ported from the approved prototype in
// CRSP576). A control-room board: the rail at the left, full height (the product, the pool's status line, the area menu
// with the sub-pages of the open area under it, the account and Commands at its foot), the content column beside it (a
// thin status bar, the page, the action bar, the key hints). Under 1100 px the rail is a band across the top, and on a
// phone the areas fold behind one Menu button. The menu is the shared rail menu (component 2, `placement: rail`, D161),
// the key hints are the shared `KeyHints`; the page passes data and nodes only. The look is `gates.css`.
import {
  isValidElement,
  useMemo,
  useState,
  type ComponentProps,
  type ReactElement,
  type ReactNode,
} from 'react';
import { ActionBarSlotContext } from '../../components/ActionBar';
import { KeyHintsProvider } from '../../components/KeyHints';
import { Header, type FrameProps } from '../../components/Shell';
import { MachineListFormContext } from '../machineList';
import { MenuPlacementContext } from '../menuPlacement';

type HeaderProps = ComponentProps<typeof Header>;

/** The words and nodes of the shared `Header`, when the page passes one; the rail and the bar place them apart. */
function headerParts(header: ReactNode): HeaderProps | undefined {
  if (isValidElement(header) && header.type === Header)
    return (header as ReactElement<HeaderProps>).props;
  return undefined;
}

/** Gate Board always draws its menu as the rail; a page that asks for the top menu still gets the rail. */
export function GatesFrame({
  header,
  menu,
  banner,
  strip,
  hints,
  status,
  children,
}: FrameProps) {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const host = useMemo(() => ({ slot }), [slot]);
  const h = headerParts(header);
  return (
    <KeyHintsProvider>
      <ActionBarSlotContext.Provider value={host}>
        <MenuPlacementContext.Provider value="rail">
          <MachineListFormContext.Provider value="actions">
            <div className="gates-shell" data-menu="rail">
              <div className="gates-rail" data-gates-rail>
                {h ? (
                  <>
                    <p className="gates-brand">
                      <span aria-hidden="true">▦</span> {h.product}
                    </p>
                    {h.status ? (
                      <p className="gates-rail__status">
                        <span aria-hidden="true">◷</span> {h.status}
                      </p>
                    ) : null}
                  </>
                ) : null}
                {menu}
                {h ? (
                  <div className="gates-rail__foot">
                    <p className="gates-rail__user">
                      <span aria-hidden="true">◍</span> {h.menu}
                    </p>
                    <button
                      type="button"
                      className="ds-button gates-rail__cmd"
                      onClick={h.onPalette}
                      aria-keyshortcuts="Control+K Meta+K"
                    >
                      Commands <kbd className="ds-kbd">{h.paletteHint}</kbd>
                    </button>
                  </div>
                ) : null}
              </div>
              <div className="ds-frame gates-col" data-menu="rail">
                {h ? (
                  <header className="ds-header gates-bar">
                    <div className="ds-header__frame ds-band" data-frame-band>
                      <p className="gates-bar__state">
                        {h.status ? <span>{h.status}</span> : null}
                        {h.live ? (
                          <span className="gates-bar__live">
                            <span aria-hidden="true">●</span> {h.live}
                          </span>
                        ) : null}
                      </p>
                    </div>
                  </header>
                ) : (
                  header
                )}
                {banner}
                {strip}
                <main className="ds-main ds-band" id="main" data-frame-band>
                  {children}
                </main>
                <div className="ds-bar-slot" ref={setSlot} />
                {status}
                {hints}
              </div>
            </div>
          </MachineListFormContext.Provider>
        </MenuPlacementContext.Provider>
      </ActionBarSlotContext.Provider>
    </KeyHintsProvider>
  );
}
