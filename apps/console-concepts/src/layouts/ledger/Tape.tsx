// The live tape: the last events of the graph clock, newest on top, one line each (time, glyph, job, the update line).
// It reads the shared clock of the parts, so it ticks with the Step board and the Pool tree on the same page.
import { useMemo } from 'react';
import { graphAt } from '../../graph.ts';
import { jobViews, type JobView } from '../../steps.ts';
import { useLive } from '../../parts/live.tsx';
import { Btn, Stamp, useLedger } from './paper.tsx';

const TAIL = 14;

/** `HH:MM:SS` of the data plus the seconds of the loop. */
function stamp(base: string, sec: number): string {
  const [h, m] = base.split(':').map((x) => Number(x));
  const total = ((h ?? 0) * 3600 + (m ?? 0) * 60 + Math.floor(sec)) % 86400;
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(Math.floor(total / 3600))}:${p(Math.floor((total % 3600) / 60))}:${p(total % 60)}`;
}

export interface TapeLine {
  key: string;
  at: string;
  view: JobView;
}

/** The newest `n` job events up to second `t`, newest first; the tail of the loop fills a young loop. */
export function useTapeLines(n: number, runKey?: string): TapeLine[] {
  const { props, time } = useLedger();
  const { graph, data, ui } = props;
  const { t } = useLive();
  return useMemo(() => {
    const jobEvents = graph.events.filter((e) => 'job' in e);
    const past = jobEvents.filter((e) => e.t <= t);
    const wrapped = past.length < TAIL ? jobEvents.slice(-(TAIL - past.length)) : [];
    const out: TapeLine[] = [];
    for (const e of [...wrapped, ...past].reverse()) {
      if (!('job' in e)) continue;
      const live = graphAt(graph, e.t);
      const view = jobViews(graph, data, ui, live, Math.floor(e.t)).find(
        (v) => v.id === e.job,
      );
      if (!view || (runKey && view.run.key !== runKey)) continue;
      out.push({ key: `${e.kind}-${e.job}-${e.t}`, at: stamp(`${time}`, e.t), view });
      if (out.length >= n) break;
    }
    return out;
  }, [graph, data, ui, t, time, n, runKey]);
}

/** The tape. `pause` shows its own Pause button (the Jobs screen has no part to carry it). */
export function Tape({
  lines = 5,
  runKey,
  pause,
}: {
  lines?: number;
  runKey?: string | undefined;
  pause?: boolean;
}) {
  const { props } = useLedger();
  const live = props.ui.graph.live;
  const { paused, held, toggle } = useLive();
  const rows = useTapeLines(lines, runKey);
  return (
    <div className="lg-tape" role="log" aria-label={props.ui.steps.title}>
      {paused ? (
        <p className="lg-tape__paused">
          <Stamp kind="note" glyph="⏸">
            {live.paused}
          </Stamp>
          <span>
            {held} {live.held}
          </span>
        </p>
      ) : null}
      <ol className="lg-tape__lines">
        {rows.map((r, i) => (
          <li key={r.key} data-new={i === 0 && !paused ? '' : undefined}>
            <span className="lg-tape__t">{r.at}</span>{' '}
            <span className="lg-tape__g" data-tone={r.view.tone} aria-hidden="true">
              {r.view.glyph}
            </span>{' '}
            <b>{r.view.name}</b> <span className="lg-tape__u">{r.view.update}</span>
          </li>
        ))}
      </ol>
      {pause ? <Btn onClick={toggle}>{paused ? live.resume : live.pause}</Btn> : null}
    </div>
  );
}
