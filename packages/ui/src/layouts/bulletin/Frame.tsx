// The Bulletin layout's window (slug `bulletin`, "Bulletin", CRSP481): a 1990s bulletin board with today's usability.
// The window is the shared one (`Frame` of the shell: header, menu, banner, strip, main column, status line, key
// hints); this frame only adds the board's decoration around the slots: the 16-colour ANSI strip and the block-letter
// banner above the header, and a shaded rule above the key hints. The decoration is glyphs and colour, hidden from
// assistive technology, and carries no word of its own. The look is `bulletin.css` under `layout-bulletin`.
import { Frame, type FrameProps } from '../../components/Shell';

/** The block letters of the product initials (C R S P), five rows high. */
const BANNER: readonly string[] = [
  ' █████ ██████  █████ ██████ ',
  '██     ██  ██ ██     ██  ██ ',
  '██     ██████  ████  ██████ ',
  '██     ██ ██       ██ ██    ',
  ' █████ ██  ██ █████  ██    ',
];

const SHADE = '░▒▓█▓▒░'.repeat(40);

function Decoration() {
  return (
    <div className="bulletin-deco" aria-hidden="true">
      <div className="bulletin-ansi">
        {Array.from({ length: 16 }, (_, i) => (
          <i key={i} />
        ))}
      </div>
      <pre className="bulletin-banner">
        {BANNER.map((row, i) => (
          <span key={i} data-row={i}>
            {row}
            {'\n'}
          </span>
        ))}
      </pre>
    </div>
  );
}

function Shade() {
  return (
    <div className="bulletin-shade" aria-hidden="true">
      {SHADE}
    </div>
  );
}

export function BulletinFrame({ header, hints, ...rest }: FrameProps) {
  return (
    <Frame
      {...rest}
      header={
        <>
          <Decoration />
          {header}
        </>
      }
      hints={
        <>
          <Shade />
          {hints}
        </>
      }
    />
  );
}
