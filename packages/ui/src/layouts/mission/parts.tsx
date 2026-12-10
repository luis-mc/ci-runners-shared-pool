// Mission Control's own small instrument (CRSP509, ported from the approved prototype): the segmented numerals, drawn by
// the Telemetry picture. LOOK261 deleted the frame-only parts (rail clock, caution, logo) with the Mission frame (D442).

/** A number as a segmented display: a ghost of lit-off segments behind the value (decoration only). */
export function Seg({ value, size = 'm' }: { value: string; size?: 's' | 'm' | 'l' }) {
  return (
    <span className="mission-seg" data-size={size}>
      <span className="mission-seg__ghost" aria-hidden="true">
        {value.replace(/\d/g, '8')}
      </span>
      <span className="mission-seg__value">{value}</span>
    </span>
  );
}
