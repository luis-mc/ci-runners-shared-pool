// A number as a segmented display (CRSP509; shared by D477): a ghost of lit-off segments behind the value (decoration only).
// The look is the layout's CSS (`.mission-seg`); in a look that does not style it the value shows as plain text.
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
