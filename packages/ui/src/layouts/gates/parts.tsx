// The Gate Board's own small parts (CRSP792): the split-flap logo of its topbar. Layout-local; the look is `gates.css`.

/** CRSP as four split-flap tiles of a departures board, each with its mid split line (decoration; the header's
 * product span carries the accessible name). */
export function GatesLogo() {
  return (
    <span className="gates-flaps" aria-hidden="true">
      {['C', 'R', 'S', 'P'].map((c) => (
        <span key={c} className="gates-flap">
          {c}
        </span>
      ))}
    </span>
  );
}
