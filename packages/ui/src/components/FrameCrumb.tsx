// The one breadcrumb of the console (CRSP715, UX-112): the frame draws it from `place`, once, on every screen and in
// every layout. A page never draws a trail or a "Back to <parent>" link of its own; the parent step of this trail is
// the way up. A layout that draws its own place band (Radar, Prompt, Bulletin) puts this same part in the band and
// passes `placeInBand`, so the page area has none.
import { Breadcrumbs, type FramePlace } from './Shell';

/** The trail of `place` as the shared Breadcrumbs: each step above the page a link, the page itself the current one. */
export function PlaceTrail({ place }: { place: FramePlace | undefined }) {
  if (!place || place.trail.length === 0) return null;
  return (
    <Breadcrumbs
      trail={place.trail.map((s) =>
        s.to ? { label: s.label, to: s.to } : { label: s.label },
      )}
    />
  );
}

/** The frame's breadcrumb over the page, for a layout without a place band of its own. */
export function FrameCrumb({
  place,
  placeInBand,
}: {
  place: FramePlace | undefined;
  placeInBand?: boolean | undefined;
}) {
  // Owner, 09 Dec 18:40 (LOOK258): an area or a section page (one or two steps) is already lit in the menu, so the
  // crumb would only repeat it; it shows on deeper pages (three steps or more), where its parent step is the way up.
  if (placeInBand || !place || place.trail.length < 3) return null;
  return (
    <div className="ds-frame-crumb" data-frame-crumb>
      <PlaceTrail place={place} />
    </div>
  );
}
