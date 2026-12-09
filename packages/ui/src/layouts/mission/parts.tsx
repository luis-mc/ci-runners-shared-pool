// Mission Control's own small instruments (CRSP509, ported from the approved prototype): the segmented numerals and
// the rail clock. Layout-local: only the Mission Control frame draws them; the look is `mission.css`.
import { LinkButton, TextLink } from '../../components/Button';
import { useNow } from '../../components/Clock';
import type { FrameAttention } from '../../components/Shell';
import { Status } from '../../components/Status';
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

/**
 * The status sentence on top of every page (the prototype's caution banner): a lamp with the worst state and the
 * count, the first thing that needs the owner as a heading, the others as lines with their links, and the action of
 * the first. It is drawn only while something needs the owner. The action is a plain button, not a primary: the page
 * keeps its one primary (UX-4).
 */
export function MissionCaution({
  attention,
  big,
}: {
  attention: FrameAttention | undefined;
  big: boolean;
}) {
  const first = attention?.items[0];
  if (!attention || !first) return null;
  const rest = attention.items.slice(1);
  return (
    <section
      className="mission-caution"
      data-tone={attention.tone}
      data-big={big || undefined}
      aria-labelledby="mission-caution"
    >
      <div className="mission-caution__lamp">
        <span className="mission-lamp" data-big>
          <Status
            kind={attention.tone === 'problem' ? 'failed' : 'waiting'}
            word={attention.word}
          />
        </span>
        <Seg value={String(attention.items.length)} size="m" />
      </div>
      <div className="mission-caution__text">
        <h2 id="mission-caution" className="mission-caution__title">
          {first.text}
        </h2>
        {rest.map((r) => (
          <p key={r.id} className="mission-caution__more">
            <span aria-hidden="true">▸</span> {r.text}{' '}
            <TextLink to={r.to}>{r.action}</TextLink>
          </p>
        ))}
      </div>
      <span className="mission-caution__act">
        <LinkButton to={first.to}>{first.action}</LinkButton>
      </span>
    </section>
  );
}

/** The mission patch of the topbar (CRSP792): CRSP widely spaced in the green inside HUD bracket corners, with a
 * pulsing status lamp (still under reduced motion). Decoration; the header's product span carries the name. */
export function MissionLogo() {
  return (
    <span className="mission-patch" aria-hidden="true">
      <span className="mission-patch__lamp" />
      <span className="mission-patch__word">CRSP</span>
    </span>
  );
}
