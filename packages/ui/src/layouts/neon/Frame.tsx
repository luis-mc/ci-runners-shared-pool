// The Neon layout's window (slug `neon`, "Neon", CRSP477): the shared window with its slots; the horizon line, the
// lit keys and the halos are `neon.css` under `layout-neon`. Everything on screen is a shared part (`Frame` of the
// shell, `Pane`, `StatTile`, `NeedsYou`, `KeyHints`, the menu); the page passes data and nodes only.
import { FrameExtrasContext, type FrameExtras } from '../../components/FrameExtras';
import { Frame, type FrameProps } from '../../components/Shell';

// CRSP792: the logo is a lit sign: the four letters as neon tubes (pink to cyan) hung on two mounting clips.
const EXTRAS: FrameExtras = {
  logo: (
    <span className="nn-logo" aria-hidden="true">
      <span className="nn-logo__clip" />
      <span className="nn-logo__tube">CRSP</span>
      <span className="nn-logo__clip" />
    </span>
  ),
};

export function NeonFrame(props: FrameProps) {
  return (
    <FrameExtrasContext.Provider value={EXTRAS}>
      <Frame {...props} />
    </FrameExtrasContext.Provider>
  );
}
