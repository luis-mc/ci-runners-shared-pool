// LOOK95: the Gate Board Overview body in the approved prototype's arrangement: the route strip (idle: the pool's
// status line), the six counters in one panel, Needs you, "Where the jobs are" with the machine rack at its right and
// the one elbow over both, Best next change, Next to start and Routing labels side by side, and Jobs over time folded.
// The page draws what the console hands it (`data.view`); while it is not there the console's own page is shown.
// The trace parts (Rack, Elbow, Tag, RouteStrip) are the layout's own, in `../Trace`.
import { useMemo, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Page, PageHeader } from '../../../components/layout';
import type {
  OverviewMeter,
  OverviewScreenData,
  OverviewTemplateProps,
} from '../../registry';
import { GLYPH, OVERVIEW_WORDS as W } from '../../bulletin/overview/words';
import { Elbow, Rack, RouteStrip, type RackMachine } from '../Trace';
import { GatesBoard, type BoardData } from './Board';

const TONE_STATE = {
  ok: 'ok',
  info: 'info',
  warn: 'waiting',
  problem: 'problem',
  off: 'off',
  time: 'info',
} as const;

export function Panel({
  id,
  title,
  count,
  alert,
  cli,
  children,
}: {
  id: string;
  title: string;
  count?: number | undefined;
  alert?: 'waiting' | 'problem' | undefined;
  cli?: string | undefined;
  children: ReactNode;
}) {
  return (
    <section className="gb-panel" data-alert={alert} aria-labelledby={id}>
      <div className="gb-panel__head">
        <h2 id={id} className="gb-panel__t">
          {title}
          {count === undefined ? null : <span className="gb-panel__n"> {count}</span>}
        </h2>
        {cli ? <span className="gb-cli-text">{cli}</span> : null}
      </div>
      <div className="gb-panel__body">{children}</div>
    </section>
  );
}

export interface Counter {
  id: string;
  tone: string;
  label: string;
  value: string;
  unit?: string;
  note?: string;
  to: string;
  title: string;
}

export function Counters({ items }: { items: readonly Counter[] }) {
  return (
    <ul className="gb-counters" style={{ '--n': items.length } as React.CSSProperties}>
      {items.map((t) => (
        <li key={t.id} className="gb-counter" data-tone={t.tone}>
          <Link to={t.to} title={t.title}>
            <span className="gb-counter__l">{t.label}</span>
            <span className="gb-counter__v">
              <span aria-hidden="true">
                {t.tone === 'money' ? '$' : GLYPH[t.tone as keyof typeof GLYPH]}
              </span>{' '}
              {t.value}
              {t.unit ? <span className="gb-counter__u"> {t.unit}</span> : null}
            </span>
            {t.note ? <span className="gb-counter__note">{t.note}</span> : null}
          </Link>
        </li>
      ))}
    </ul>
  );
}

function Meter({ label, m }: { label: string; m: OverviewMeter }) {
  return (
    <div className="gb-bar" data-unknown={m.percent === null ? 'true' : undefined}>
      <span className="gb-bar__label">
        {label} {m.text}
      </span>
      <span className="gb-bar__track">
        <span className="gb-bar__fill" style={{ inlineSize: `${m.percent ?? 0}%` }} />
      </span>
    </div>
  );
}

const cellText = (machine: string, n: number) => `▣ ${machine} ■${n}`;

function rackOf(
  data: OverviewScreenData,
  sel: number | null,
  machineOf: ReadonlyMap<number, string>,
): RackMachine[] {
  const cards = data.view?.machineCards ?? [];
  const selMachine = sel === null ? undefined : machineOf.get(sel);
  return cards.map((c) => {
    const m = data.machines.find((x) => x.id === c.id);
    const jobs = data.running.filter((j) => j.machine_id === c.id);
    const n = m?.settings.job_slots ?? Math.max(jobs.length, 1);
    const state =
      c.tone === 'off'
        ? 'off'
        : c.tone === 'warn'
          ? 'drained'
          : jobs.length > 0
            ? 'busy'
            : 'online';
    return {
      id: c.id,
      name: c.title,
      nameNode: <Link to={c.to}>{c.title}</Link>,
      state,
      glyph: GLYPH[c.tone],
      stateLabel: c.status ?? '',
      route: sel === null ? undefined : selMachine === c.id ? 'on' : 'dim',
      slots: Array.from({ length: n }, (_, i) => {
        const j = jobs[i];
        return {
          n: i + 1,
          text: cellText(c.title, i + 1),
          held: j
            ? {
                id: String(j.id),
                route: sel === null ? undefined : sel === j.id ? 'on' : 'dim',
              }
            : undefined,
        };
      }),
      meters: (
        <>
          <Meter label="CPU" m={c.cpu} />
          <Meter label="Memory" m={c.memory} />
        </>
      ),
    } satisfies RackMachine;
  });
}

/** The board with the machine rack at its right and the one elbow over both: a job pressed lights its route. */
export function LiveView({
  data,
  board,
  sel,
  onSelect,
}: {
  data: OverviewScreenData;
  board: BoardData;
  sel: number | null;
  onSelect: (id: number | null) => void;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const machineOf = useMemo(() => machineByJob(data), [data]);
  const rack = rackOf(data, sel, machineOf);
  const lit = sel === null ? null : new Set([sel]);
  const selMachine = sel === null ? undefined : machineOf.get(sel);
  return (
    <div className="gb-live" ref={wrap} data-scope="overview">
      <div className="gb-panel gb-panel--board">
        <GatesBoard board={board} sel={{ id: sel, onSelect, lit }} />
      </div>
      <Rack title={W.machines} machines={rack} />
      <Elbow
        wrap={wrap}
        card={sel === null ? null : `[data-gb="${sel}"]`}
        block={selMachine ? `#gb-m-${selMachine}` : null}
        panel=".gb-panel--board"
        others=".gb-card"
      />
    </div>
  );
}

export function machineByJob(data: OverviewScreenData | undefined): Map<number, string> {
  const map = new Map<number, string>();
  for (const j of data?.running ?? []) if (j.machine_id) map.set(j.id, j.machine_id);
  return map;
}

/** The strip over the page: the chips of the selected job, or the pool's status line. */
export function boardStrip(
  board: BoardData | undefined,
  sel: number | null,
  onClear: () => void,
) {
  const chip = board?.lanes
    .flatMap((l) => l.chips.map((c) => ({ c, repo: l.name })))
    .find((x) => x.c.id === sel);
  const status = board
    ? W.board.status(W.board.pool, board.running, board.waiting, board.finished)
    : '';
  return (
    <RouteStrip
      label="You are here"
      idle={status}
      clearLabel="Clear"
      chips={
        chip
          ? [
              { key: 'repo', text: chip.repo, title: 'Repository' },
              {
                key: 'job',
                text: chip.c.name,
                sub: `#${chip.c.id}`,
                title: chip.c.title,
              },
            ]
          : []
      }
      onClear={onClear}
    />
  );
}

/** The counters of the pool: the four counts, then (when `savings`) the minutes and the money saved today. */
export function countersOf(
  v: NonNullable<OverviewScreenData['view']>,
  savings: boolean,
): Counter[] {
  return [
    ...(v.counts
      ? [
          {
            id: 'running',
            tone: 'ok',
            label: 'Running',
            value: String(v.counts.running),
            to: '/pool/timeline?show=jobs',
            title: W.tiles.running,
          },
          {
            id: 'starting',
            tone: 'info',
            label: 'Starting',
            value: String(v.counts.starting),
            to: '/pool/timeline?show=jobs',
            title: W.tiles.starting,
          },
          {
            id: 'queued',
            tone: 'warn',
            label: 'Queued',
            value: String(v.counts.queued),
            to: '/pool/board?show=jobs',
            title: W.tiles.queued,
          },
          {
            id: 'no-runner',
            tone: 'problem',
            label: 'No runner fits',
            value: String(v.counts.noRunner),
            to: '/pool/board?show=jobs',
            title: W.tiles.noRunner,
          },
        ]
      : []),
    ...(savings && v.savings
      ? [
          {
            id: 'minutes',
            tone: 'time',
            label: W.minutesSaved,
            value: v.savings.minutes,
            unit: W.minutesUnit,
            to: '/analytics/savings',
            title: W.tiles.savings,
          },
          {
            id: 'money',
            tone: 'money',
            label: W.moneySaved,
            value: v.savings.money,
            unit: W.estimate,
            ...(v.savings.copiedOn ? { note: W.ratesCopied(v.savings.copiedOn) } : {}),
            to: '/analytics/savings',
            title: W.tiles.savings,
          },
        ]
      : []),
  ];
}

export function GatesOverview({
  title,
  lead,
  data,
  slots,
  children,
}: OverviewTemplateProps) {
  const v = data?.view;
  const [sel, setSel] = useState<number | null>(null);
  if (!data || !v) return <>{children}</>;
  const labels = v.labels ?? [];
  const board: BoardData | undefined = v.board;
  const counters = countersOf(v, true);
  return (
    <Page>
      <PageHeader title={title} lead={lead} />
      <div className="gb-stack">
        {boardStrip(board, sel, () => setSel(null))}
        {slots.notices}
        <section className="gb-panel gb-panel--counters" aria-label="The pool">
          <Counters items={counters} />
        </section>
        {(v.needsYou?.length ?? 0) > 0 ? (
          <Panel
            id="gb-needs"
            title={W.needsYou}
            count={v.needsYou?.length}
            alert="waiting"
          >
            <ul className="gb-needs">
              {v.needsYou?.map((a) => (
                <li key={a.id}>
                  <span className="gb-state" data-tone="waiting">
                    <span aria-hidden="true">◷</span>
                  </span>
                  <span className="gb-needs__t">{a.text}</span>
                  <Link className="gb-btn" to={a.to}>
                    {a.action}
                  </Link>
                </li>
              ))}
            </ul>
          </Panel>
        ) : null}
        {slots.alert}
        {board ? (
          <LiveView data={data} board={board} sel={sel} onSelect={setSel} />
        ) : null}
        <div className="gb-three">
          {v.bestNext ? (
            <Panel id="gb-best" title={W.bestNextTitle} count={v.bestNext.count}>
              <p className="gb-strong">{v.bestNext.line}</p>
              <p className="gb-ok">{v.bestNext.saves}</p>
              <p>
                <Link to={v.bestNext.to}>{W.bestNextLink}</Link>
              </p>
            </Panel>
          ) : null}
          <Panel id="gb-next" title={W.nextTitle} count={data.queuedCount}>
            {!v.nextRows || v.nextRows.length === 0 ? (
              <p>{W.noJobWaiting}</p>
            ) : (
              <ul className="gb-rows">
                {v.nextRows.map((r) => (
                  <li key={r.id}>
                    <span className="gb-data">{r.job}</span>
                    <span className="gb-state" data-tone={TONE_STATE[r.tone]}>
                      <span aria-hidden="true">{GLYPH[r.tone]}</span> {r.status}
                    </span>
                    <span className="gb-data gb-dim">{r.when}</span>
                  </li>
                ))}
              </ul>
            )}
            <p>
              <Link to="/pool/board?show=jobs">{W.planLink(data.queuedCount)}</Link>
            </p>
          </Panel>
          <Panel id="gb-labels" title={W.routingTitle} count={labels.length}>
            {labels.length === 0 ? (
              <p>{W.noLabels}</p>
            ) : (
              <ul className="gb-chips">
                {labels.map((l) => (
                  <li key={l} className="gb-data">
                    {l}
                  </li>
                ))}
              </ul>
            )}
            <p>
              <Link to="/pool">{W.labelsLink(labels.length)}</Link>
            </p>
          </Panel>
        </div>
        {slots.timeline ? (
          <details className="gb-folded" id="gb-timeline">
            <summary className="gb-folded__b">
              <span aria-hidden="true">▸</span> {W.timeline.title}{' '}
              <span className="gb-panel__n">{v.timeline?.rows.length ?? 0}</span>
              <span className="gb-folded__s">
                {W.timeline.label} · {W.timeline.now(clockOf(v.timeline?.nowMs))}
              </span>
            </summary>
            <div className="gb-folded__body">{slots.timeline}</div>
          </details>
        ) : null}
        {slots.machines ? (
          <details className="gb-folded" id="gb-cards">
            <summary className="gb-folded__b">
              <span aria-hidden="true">▸</span> {W.machines}{' '}
              <span className="gb-panel__n">{v.machineCards?.length ?? 0}</span>
            </summary>
            <div className="gb-folded__body">{slots.machines}</div>
          </details>
        ) : null}
      </div>
    </Page>
  );
}

function clockOf(ms: number | undefined): string {
  if (ms === undefined) return '';
  const d = new Date(ms);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getHours())}:${p(d.getMinutes())}`;
}
