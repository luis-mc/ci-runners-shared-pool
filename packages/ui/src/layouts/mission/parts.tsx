// Mission Control's own small instruments (CRSP509, ported from the approved prototype): the segmented numerals and
// the rail clock. Layout-local: only the Mission Control frame draws them; the look is `mission.css`.
import { useNow } from '../../components/Clock';
import { formatDate, formatTime } from '../../components/format';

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

/** The rail clock: the time in segmented numerals, the date under it; it moves with the shared clock (UX-53). */
export function MissionClock() {
  const now = useNow();
  const date = formatDate(now);
  const time = formatTime(now);
  return (
    <p className="mission-clock" aria-label={`${date} ${time}`}>
      <Seg value={time} size="m" />
      <span className="mission-clock__date" aria-hidden="true">
        {date}
      </span>
    </p>
  );
}
