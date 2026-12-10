// The Bulletin layout's window (slug `bulletin`, "Bulletin", CRSP481; ported from the approved prototype in CRSP511,
// D162): a 1990s bulletin board with today's usability. The arrangement is the prototype's, top to bottom: the
// 16-colour ANSI strip, the header frame (the shared header: the block-letter banner as its CRSP logo at the left, the
// sysop box with the version, the person and Commands at its right; CRSP792), a shaded rule, the numbered menu, the blue place bar, the page (breadcrumb trail, then the page itself), a
// shaded rule and the numbered key strip. The slots are the shared ones (header, menu, banner, strip, status, hints);
// the place comes as data (`FrameProps.place`). The decoration is glyphs and colour, hidden from assistive
// technology. The look is `bulletin.css` under `layout-bulletin`.
import { useMemo, useState } from 'react';
import { ActionBarSlotContext } from '../../components/ActionBar';
import { FrameExtrasContext, type FrameExtras } from '../../components/FrameExtras';
import { KeyHintsProvider, useKeyHints } from '../../components/KeyHints';
import { type FramePlace, type FrameProps } from '../../components/Shell';
import { PlaceTrail } from '../../components/FrameCrumb';

/** The block letters of the product initials (C R S P), five rows high, as the prototype draws them. */
const FONT: Readonly<Record<string, readonly string[]>> = {
  C: [' █████', '██    ', '██    ', '██    ', ' █████'],
  R: ['██████', '██  ██', '██████', '██ ██ ', '██  ██'],
  S: [' █████', '██    ', ' ████ ', '    ██', '█████ '],
  P: ['██████', '██  ██', '██████', '██    ', '██    '],
};

/** The five rows of the banner: the letters side by side, two spaces apart. */
export const BANNER: readonly string[] = [0, 1, 2, 3, 4].map((r) =>
  ['C', 'R', 'S', 'P'].map((l) => FONT[l]?.[r] ?? '').join('  '),
);

const SHADE = '░▒▓█▓▒░'.repeat(40);

function Ansi() {
  return (
    <div className="bulletin-ansi" aria-hidden="true">
      {Array.from({ length: 16 }, (_, i) => (
        <i key={i} />
      ))}
    </div>
  );
}

/** The block-letter banner: the header's CRSP logo (CRSP792; the header gives it the product's name). */
function Banner() {
  return (
    <span className="bulletin-banner" aria-hidden="true">
      {BANNER.map((row, i) => (
        <span key={i} data-row={i}>
          {row}
          {'\n'}
        </span>
      ))}
    </span>
  );
}

function Shade() {
  return (
    <div className="bulletin-shade ds-band" aria-hidden="true">
      {SHADE}
    </div>
  );
}

/** The blue bar under the menu: where you are in words, then the address. */
function PlaceBar({ place }: { place: FramePlace }) {
  if (place.trail.length === 0) return null;
  return (
    <div className="ds-band">
      <div className="bulletin-place" data-layout-group>
        <span aria-hidden="true">▌</span>
        <PlaceTrail place={place} />
        <code>{place.path}</code>
      </div>
    </div>
  );
}

/** The palette key, last in the numbered key strip (`Ctrl+K Commands`, `Cmd+K` on a Mac), as in the prototype. */
function PaletteHint() {
  const keys =
    typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)
      ? 'Cmd+K'
      : 'Ctrl+K';
  useKeyHints(useMemo(() => [{ keys, does: 'Commands', last: true }], [keys]));
  return null;
}

export function BulletinFrame({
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
  const [sections, setSections] = useState<HTMLElement | null>(null);
  const host = useMemo(() => ({ slot }), [slot]);
  const extras = useMemo<FrameExtras>(
    () => ({
      sectionSlot: sections,
      headerFacts: true,
      commandLines: true,
      listBoard: true,
      logo: <Banner />,
    }),
    [sections],
  );
  return (
    <KeyHintsProvider>
      <FrameExtrasContext.Provider value={extras}>
        <ActionBarSlotContext.Provider value={host}>
          <div className="ds-frame bulletin-frame">
            <Ansi />
            <div className="bulletin-top ds-band" data-layout-group>
              {header}
            </div>
            <Shade />
            <div className="bulletin-menu">
              {menu}
              {/* The area's sections (`Tabs section`), boxed under the main menu as in the prototype. */}
              <div className="bulletin-sections ds-band" ref={setSections} />
            </div>
            {place ? <PlaceBar place={place} /> : null}
            {banner}
            {strip}
            <main className="ds-main ds-band" id="main" data-frame-band>
              {children}
            </main>
            {/* As in every frame: the action bar sticks against the whole frame, over the foot (UX-71). */}
            <div className="ds-bar-slot" ref={setSlot} />
            {status}
            <Shade />
            {hints}
            <PaletteHint />
          </div>
        </ActionBarSlotContext.Provider>
      </FrameExtrasContext.Provider>
    </KeyHintsProvider>
  );
}
