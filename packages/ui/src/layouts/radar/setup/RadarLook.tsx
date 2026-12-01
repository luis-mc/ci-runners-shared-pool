// The Radar arrangement of Settings, Look (CRSP508, D162: ported from the approved prototype, not redesigned): the
// layout cards in a wide grid, the themes as tiles, then Graphs, Text size and Mode side by side in one row. The
// choices are the shared Look part's own, saved at once; the page only gives the row its frame.
import type { LookTemplateProps } from '../../registry';

export function RadarLook({ slots, children }: LookTemplateProps) {
  return <div className="rdr-look">{slots.page ?? children}</div>;
}
