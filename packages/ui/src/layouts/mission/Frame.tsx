// The Mission Control layout's window (slug `mission`, CRSP483; arrangement ported from the approved prototype in
// CRSP509). Two columns on a wide view: the rail at the left, full height (the product, the clock, the pool's status
// lines, then the numbered area menu with the sub-pages of the open area under it), and the content column beside it
// (a thin bar with Commands and the account, the problem banner on top of the page, the page, the action bar and the
// legend of keys). Under 1100 px the rail is a band across the top; on a phone the areas hide behind one Menu button.
// The page passes data and nodes only; the shared parts keep their behaviour; the look is `mission.css`.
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
import { KeyHintsProvider } from '../../components/KeyHints';
import { Header, type FrameProps } from '../../components/Shell';
import { FrameCrumb } from '../../components/FrameCrumb';
import { MenuPlacementContext } from '../menuPlacement';
import { TimelineFormContext } from '../timelineForm';
import { MachineCardFormContext } from '../machineCard';
import { StateStripContext } from '../stateStrip';
import { MissionCaution, MissionClock } from './parts';

type HeaderProps = ComponentProps<typeof Header>;

/** The screen of a path, as the prototype names it (`data-screen` on its frame): the page bodies in `mission.css` that
 * differ per screen key on it. Every other path is `page`. */
export function missionScreenOf(path: string): string {
  if (path === '/' || path === '') return 'overview';
  if (path === '/setup/repositories') return 'repositories';
  if (path === '/analytics') return 'suggestions';
  if (path === '/setup/pool') return 'machines';
  if (path === '/setup/pool/machines/add') return 'add-machine';
  if (path === '/pool') return 'pool';
  if (path === '/pool/jobs') return 'jobs';
  return 'page';
}

/** The words and nodes of the shared `Header`, when the page passes one; the rail and the bar place them apart. */
function headerParts(header: ReactNode): HeaderProps | undefined {
  if (isValidElement(header) && header.type === Header)
    return (header as ReactElement<HeaderProps>).props;
  return undefined;
}

export function MissionFrame({
  header,
  menu,
  banner,
  strip,
  hints,
  status,
  attention,
  place,
  children,
}: FrameProps) {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const host = useMemo(() => ({ slot }), [slot]);
  const h = headerParts(header);
  const screen = missionScreenOf(useLocation().pathname);
  return (
    <KeyHintsProvider>
      <ActionBarSlotContext.Provider value={host}>
        <MenuPlacementContext.Provider value="rail">
          {/* "Jobs over time" as the prototype draws it: the whole window, thin slot lines per machine. */}
          <TimelineFormContext.Provider value="lanes">
            <MachineCardFormContext.Provider value="unit">
              <StateStripContext.Provider value={true}>
                <div className="mission-shell" data-menu="rail" data-screen={screen}>
                  <div className="mission-rail" data-mission-rail>
                    {h ? (
                      <>
                        <p className="mission-brand">
                          <span aria-hidden="true">◈</span> {h.product}
                        </p>
                        <MissionClock />
                        <p className="mission-rail__state">
                          {h.status ? (
                            <span className="mission-lamp">{h.status}</span>
                          ) : null}
                          {h.live ? (
                            <span className="mission-lamp" data-pulse>
                              {h.live}
                            </span>
                          ) : null}
                          {h.needs ? (
                            <span className="mission-lamp">{h.needs}</span>
                          ) : null}
                        </p>
                      </>
                    ) : null}
                    {menu}
                  </div>
                  <div className="ds-frame mission-col" data-menu="rail">
                    {h ? (
                      <header className="ds-header mission-bar">
                        <div className="ds-header__frame ds-band" data-frame-band>
                          <span className="mission-bar__trail" />
                          <div className="ds-header__group" data-layout-group>
                            <button
                              type="button"
                              className="ds-button ds-header__commands"
                              onClick={h.onPalette}
                              aria-keyshortcuts="Control+K Meta+K"
                            >
                              Commands <kbd className="ds-kbd">{h.paletteHint}</kbd>
                            </button>
                            {h.version ? (
                              <span className="ds-header__version">{h.version}</span>
                            ) : null}
                            <span className="ds-header__login">{h.menu}</span>
                          </div>
                        </div>
                      </header>
                    ) : (
                      header
                    )}
                    <MissionCaution attention={attention} big={screen === 'overview'} />
                    {banner}
                    {strip}
                    <main className="ds-main ds-band" id="main" data-frame-band>
                      <FrameCrumb place={place} />
                      {children}
                    </main>
                    {/* The action bar is drawn right after the main column, as a child of the frame, so it sticks against
                  the content column above the legend of keys (UX-71), as in the Terminal frame. */}
                    <div className="ds-bar-slot" ref={setSlot} />
                    {status}
                    {hints}
                  </div>
                </div>
              </StateStripContext.Provider>
            </MachineCardFormContext.Provider>
          </TimelineFormContext.Provider>
        </MenuPlacementContext.Provider>
      </ActionBarSlotContext.Provider>
    </KeyHintsProvider>
  );
}
