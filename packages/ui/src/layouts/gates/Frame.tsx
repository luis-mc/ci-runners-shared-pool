// The Gate Board window (slug `gates`, "Gate Board", CRSP478; arrangement ported from the approved prototype in
// CRSP562). Two columns on a wide view: the rail at the left (the product, the pool's status line, the shared rail
// menu with the sub-pages of the open area, then the account and Commands at its foot) and the column beside it (a
// thin bar with the pool status and the live mark, the page, the action bar and the key hints). Under 1100 px the
// shared rail menu turns into tabs and on a phone into one button, as the shared rail does. The page passes data and
// nodes only; every part is shared; the look is `gates.css` under `layout-gates`.
import {
  isValidElement,
  useMemo,
  useState,
  type ComponentProps,
  type ReactElement,
  type ReactNode,
} from 'react';
import { useLocation } from 'react-router-dom';
import { ActionBarSlotContext } from '../../components/ActionBar';
import { FrameExtrasContext, type FrameExtras } from '../../components/FrameExtras';
import { KeyHintsProvider } from '../../components/KeyHints';
import { Header, type FrameProps } from '../../components/Shell';
import { FrameCrumb } from '../../components/FrameCrumb';
import { MachineCardFormContext } from '../machineCard';
import { MachineListFormContext } from '../machineList';
import { MenuPlacementContext } from '../menuPlacement';
import { StateStripContext } from '../stateStrip';
import { TimelineFormContext } from '../timelineForm';

type HeaderProps = ComponentProps<typeof Header>;

/** The screen of a path, as the prototype names it (`data-screen` on its frame): the page bodies in `gates.css` that
 * differ per screen key on it. Every other path is `page`. */
export function gatesScreenOf(path: string): string {
  if (path === '/' || path === '') return 'overview';
  if (path === '/pool') return 'pool';
  if (path === '/pool/jobs') return 'jobs';
  if (/^\/(pool\/)?(runs?|jobs)\/[^/]+/.test(path)) return 'run';
  return 'page';
}

/** The words and nodes of the shared `Header`, when the page passes one; the rail and the bar place them apart. */
function headerParts(header: ReactNode): HeaderProps | undefined {
  if (isValidElement(header) && header.type === Header)
    return (header as ReactElement<HeaderProps>).props;
  return undefined;
}

export function GatesFrame({
  header,
  menu,
  banner,
  strip,
  hints,
  status,
  place,
  children,
}: FrameProps) {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const host = useMemo(() => ({ slot }), [slot]);
  const h = headerParts(header);
  const screen = gatesScreenOf(useLocation().pathname);
  // LOOK96: the jobs list is drawn as one board (the prototype's): command line, choices, search, folded filters.
  const extras = useMemo<FrameExtras>(
    () =>
      screen === 'jobs' ? { commandLines: true, listBoard: true, foldFilters: true } : {},
    [screen],
  );
  return (
    <KeyHintsProvider>
      <FrameExtrasContext.Provider value={extras}>
        <ActionBarSlotContext.Provider value={host}>
          <MenuPlacementContext.Provider value="rail">
            <TimelineFormContext.Provider value="lanes">
              <MachineCardFormContext.Provider value="unit">
                <MachineListFormContext.Provider value="actions">
                  <StateStripContext.Provider value={true}>
                    <div className="gates-shell" data-menu="rail" data-screen={screen}>
                      <div className="gates-rail" data-gates-rail>
                        {h ? (
                          <>
                            <p className="gates-brand">
                              <span aria-hidden="true">▦</span> {h.product}
                            </p>
                            <p className="gates-rail__state">
                              {h.status ? (
                                <span className="gates-rail__status">{h.status}</span>
                              ) : null}
                            </p>
                          </>
                        ) : null}
                        {menu}
                        {h ? (
                          <div className="gates-rail__foot">
                            <span className="gates-rail__user">{h.menu}</span>
                            {h.version ? <span>{h.version}</span> : null}
                            <button
                              type="button"
                              className="ds-button ds-header__commands"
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
                          <p className="gates-bar" data-gates-bar>
                            {h.status ? (
                              <span className="gates-bar__pool">{h.status}</span>
                            ) : null}
                            {h.live ? (
                              <span className="gates-bar__live">{h.live}</span>
                            ) : null}
                            {h.needs ? (
                              <span className="gates-bar__needs">{h.needs}</span>
                            ) : null}
                          </p>
                        ) : (
                          header
                        )}
                        {banner}
                        {strip}
                        <main className="ds-main ds-band" id="main" data-frame-band>
                          <FrameCrumb place={place} />
                          {children}
                        </main>
                        <div className="ds-bar-slot" ref={setSlot} />
                        {status}
                        {hints}
                      </div>
                    </div>
                  </StateStripContext.Provider>
                </MachineListFormContext.Provider>
              </MachineCardFormContext.Provider>
            </TimelineFormContext.Provider>
          </MenuPlacementContext.Provider>
        </ActionBarSlotContext.Provider>
      </FrameExtrasContext.Provider>
    </KeyHintsProvider>
  );
}
