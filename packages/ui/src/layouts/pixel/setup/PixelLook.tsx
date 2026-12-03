// The Pixel arrangement of Settings, Look (CRSP581): the layout cards, the themes and the small choices are the shared
// Look part's own, saved at once; the page only gives them the Pixel frame. The route keeps the app version and is
// exempt from the pixel test.
import type { LookTemplateProps } from '../../registry';

export function PixelLook({ slots, children }: LookTemplateProps) {
  return <div className="px-look">{slots.page ?? children}</div>;
}
