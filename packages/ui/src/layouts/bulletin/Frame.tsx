// The Bulletin layout's window (slug `bulletin`, "Bulletin", CRSP481; ported from the approved prototype in CRSP511,
// D162): a 1990s bulletin board with today's usability. The arrangement is the prototype's, top to bottom: the
// 16-colour ANSI strip, the header frame (block-letter banner at the left, the sysop box at the right: the shared
// header), a shaded rule, the numbered menu, the blue place bar, the page (breadcrumb trail, then the page itself), a
// shaded rule and the numbered key strip. The slots are the shared ones (header, menu, banner, strip, status, hints);
// the place comes as data (`FrameProps.place`). The decoration is glyphs and colour, hidden from assistive
// technology. The look is `bulletin.css` under `layout-bulletin`.
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ActionBarSlotContext } from '../../components/ActionBar';
import { KeyHintsProvider } from '../../components/KeyHints';
import type { FramePlace, FrameProps } from '../../components/Shell';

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

function Banner() {
  return (
    <pre className="bulletin-banner" aria-hidden="true">
      {BANNER.map((row, i) => (
        <span key={i} data-row={i}>
          {row}
          {'\n'}
        </span>
      ))}
    </pre>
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
        <span>{place.trail.map((s) => s.label).join(' / ')}</span>
        <code>{place.path}</code>
      </div>
    </div>
  );
}

/** The breadcrumb trail over the page, shown once the page is below its area. */
function Trail({ place }: { place: FramePlace }) {
  if (place.trail.length < 2) return null;
  return (
    <nav aria-label="You are here" className="bulletin-trail">
      <ol>
        {place.trail.map((s, i) => (
          <li key={`${s.label}-${i}`}>
            {s.to ? (
              <Link className="ds-link" to={s.to}>
                {s.label}
              </Link>
            ) : (
              <span aria-current="page">{s.label}</span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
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
  const host = useMemo(() => ({ slot }), [slot]);
  return (
    <KeyHintsProvider>
      <ActionBarSlotContext.Provider value={host}>
        <div className="ds-frame bulletin-frame">
          <Ansi />
          <div className="bulletin-top ds-band" data-layout-group>
            <Banner />
            {header}
          </div>
          <Shade />
          <div className="bulletin-menu">{menu}</div>
          {place ? <PlaceBar place={place} /> : null}
          {banner}
          {strip}
          <main className="ds-main ds-band" id="main" data-frame-band>
            {place ? <Trail place={place} /> : null}
            {children}
          </main>
          {/* As in every frame: the action bar sticks against the whole frame, over the foot (UX-71). */}
          <div className="ds-bar-slot" ref={setSlot} />
          {status}
          <Shade />
          {hints}
        </div>
      </ActionBarSlotContext.Provider>
    </KeyHintsProvider>
  );
}
