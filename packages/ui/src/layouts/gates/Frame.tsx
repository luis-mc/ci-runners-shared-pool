// The Gate Board window (slug `gates`, "Gate Board", CRSP478; arrangement ported from the approved prototype in
// CRSP562). Two columns on a wide view: the rail at the left (the shared rail menu with the sub-pages of the open
// area) and the column beside it (the page's own shared header as a departures-board strip, CRSP792: the split-flap
// CRSP logo, then the version, the account and Commands in one row; the page, the action bar and the key hints). Under
// 1100 px the
// shared rail menu turns into tabs and on a phone into one button, as the shared rail does. The page passes data and
// nodes only; every part is shared; the look is `gates.css` under `layout-gates`.
import { useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { ActionBarSlotContext } from '../../components/ActionBar';
import { FrameExtrasContext, type FrameExtras } from '../../components/FrameExtras';
import { KeyHintsProvider } from '../../components/KeyHints';
import type { FrameProps } from '../../components/Shell';
import { FrameCrumb } from '../../components/FrameCrumb';
import { MachineCardFormContext } from '../machineCard';
import { MachineListFormContext } from '../machineList';
import { MenuPlacementContext } from '../menuPlacement';
import { StateStripContext } from '../stateStrip';
import { TimelineFormContext } from '../timelineForm';
import { GatesLogo } from './parts';

/** The screen of a path, as the prototype names it (`data-screen` on its frame): the page bodies in `gates.css` that
 * differ per screen key on it. Every other path is `page`. */
export function gatesScreenOf(path: string): string {
  if (path === '/' || path === '') return 'overview';
  if (path === '/pool') return 'pool';
  if (path === '/pool/jobs') return 'jobs';
  if (/^\/(pool\/)?(runs?|jobs)\/[^/]+/.test(path)) return 'run';
  return 'page';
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
  const screen = gatesScreenOf(useLocation().pathname);
  // LOOK96: the jobs list is drawn as one board (the prototype's): command line, choices, search, folded filters.
  const extras = useMemo<FrameExtras>(
    () =>
      screen === 'jobs'
        ? { commandLines: true, listBoard: true, foldFilters: true, logo: <GatesLogo /> }
        : { logo: <GatesLogo /> },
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
                        {menu}
                      </div>
                      <div className="ds-frame gates-col" data-menu="rail">
                        {header}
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
