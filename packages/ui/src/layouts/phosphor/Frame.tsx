// The Phosphor layout's window (slug `phosphor`, "Phosphor", CRSP482): a single-colour CRT. Everything on screen is a
// shared part (`Frame` of the shell, `Pane`, `StatTile`, `KeyHints`, the menu); the look is `phosphor.css` under
// `layout-phosphor`: inverse-video title bars, box-drawing frames, a block caret and a function-key legend. The page
// passes data and nodes only.
import { FrameExtrasContext, type FrameExtras } from '../../components/FrameExtras';
import { Frame, type FrameProps } from '../../components/Shell';

// CRSP792: the logo is a glowing CRT title: the name in box-drawing brackets, with a blinking block caret.
const EXTRAS: FrameExtras = {
  logo: (
    <span className="ph-logo" aria-hidden="true">
      <span className="ph-logo__edge">[</span>
      <span className="ph-logo__name">CRSP</span>
      <span className="ph-logo__caret">_</span>
      <span className="ph-logo__edge">]</span>
    </span>
  ),
};

export function PhosphorFrame(props: FrameProps) {
  return (
    <FrameExtrasContext.Provider value={EXTRAS}>
      <Frame {...props} />
    </FrameExtrasContext.Provider>
  );
}
