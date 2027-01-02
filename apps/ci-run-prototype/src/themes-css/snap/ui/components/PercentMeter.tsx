// LOOK211: a percentage with its inline bar, the cell of the Machines table model (Status, name, Slots busy, CPU, Memory,
// Disk used). It is the shared Meter with the number in words, so the colour is never the only signal (CORE-5).
import { Meter } from './Meter';

export function PercentMeter({
  label,
  value,
  warnAt,
}: {
  label: string;
  value: number;
  /** A level at or above this is amber; above 100 keeps the bar calm (a pass rate). */
  warnAt?: number | undefined;
}) {
  // A level above 100 never turns amber or red: the bar is a plain share, not a load.
  const calm = warnAt !== undefined && warnAt > 100;
  return (
    <Meter
      label={label}
      value={value}
      cells={5}
      text={`${value}%`}
      {...(warnAt === undefined ? {} : { warnAt })}
      {...(calm ? { badAt: warnAt } : {})}
    />
  );
}
