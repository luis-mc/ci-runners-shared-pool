// Concept 10, Mission Control: the eight screens. Each reads the same page data as the plain baseline and shows
// every section of its real page; only the presentation is new.
import { Link } from 'react-router-dom';
import { fmt } from '../../data.ts';
import type {
  Block,
  DoctorFinding,
  Machine,
  MachineState,
  Timeline,
  TimelineSpan,
  Tone,
  WizardState,
} from '../../data.ts';
import type { ConceptProps } from '../../screens.ts';
import {
  Chips,
  Cli,
  Gauge,
  Lamp,
  PageLinkItem,
  Panel,
  Seg,
  SlotBulbs,
  Spark,
  Switch,
  Tbl,
  TONE_GLYPH,
  series,
} from './parts.tsx';
import type { Href } from './parts.tsx';

export type P = Pick<
  ConceptProps,
  'data' | 'ui' | 'href' | 'wizardHref' | 'wizardState' | 'go'
>;

const MACHINE_TONE: Record<MachineState, Tone> = {
  online: 'ok',
  busy: 'info',
  drained: 'warn',
  offline: 'problem',
};

const SEVERITY_TONE = { problem: 'problem', 'needs-you': 'warn', note: 'info' } as const;

/** The clock of the data (`14:32`) in minutes, and the minutes until a `HH:MM` found in a sentence. */
const clockMinutes = (s: string): number | null => {
  const m = /(\d{1,2}):(\d{2})/.exec(s);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};

/** `T−4 min` for a start time written as `starts about 14:36`; null when there is no time. */
export function countdown(when: string, asOf: string): string | null {
  const at = clockMinutes(when);
  const now = clockMinutes(asOf);
  if (at === null || now === null) return null;
  return `T−${fmt.duration(Math.max(0, at - now) * 60)}`;
}

const screenOfScope = (scope: string | null): 'machines' | 'repositories' | 'pool' =>
  scope?.startsWith('m-')
    ? 'machines'
    : scope?.startsWith('r-')
      ? 'repositories'
      : 'pool';

// ---------------------------------------------------------------------------------------------- shared pieces

/** The annunciator: one lit tile per doctor finding, worst first. */
function Annunciator({ p, id }: { p: P; id: string }) {
  const { ui, data, href } = p;
  const order = { problem: 0, 'needs-you': 1, note: 2 } as const;
  const list: readonly DoctorFinding[] = [...data.findings].sort(
    (a, b) => order[a.severity] - order[b.severity],
  );
  return (
    <Panel
      id={id}
      head={{
        title: ui.sections.doctor,
        count: list.length,
        cli: 'crsp doctor',
        hint: null,
      }}
      cliLabel={ui.shell.cli}
      className="c10-annun"
    >
      {list.length === 0 ? (
        <p>{ui.empty.findings}</p>
      ) : (
        <ul className="c10-annun__grid">
          {list.map((f) => {
            const tone: Tone = SEVERITY_TONE[f.severity];
            return (
              <li key={f.id} data-tone={tone} data-row>
                <Lamp tone={tone} pulse={f.severity === 'problem'}>
                  {ui.severity[f.severity]}
                </Lamp>
                <h3>{f.title}</h3>
                <p>{f.text}</p>
                {f.fix === ui.actions.open ? (
                  <Link className="c10-btn" to={href(screenOfScope(f.scope))}>
                    {f.fix}
                  </Link>
                ) : (
                  <button type="button" className="c10-btn">
                    {f.fix}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}

function TimelineView({
  t,
  p,
  id,
  compact,
}: {
  t: Timeline;
  p: P;
  id: string;
  compact?: boolean;
}) {
  const pct = (m: number) =>
    `${Math.max(0, Math.min(100, (m / t.windowMinutes) * 100)).toFixed(2)}%`;
  const span = (s: TimelineSpan) => {
    const end = s.end ?? (s.kind === 'running' ? t.nowMinute : t.windowMinutes);
    return (
      <span
        key={s.id}
        className="c10-span"
        data-kind={s.kind}
        data-state={s.state}
        style={
          {
            '--from': pct(s.start),
            '--len': pct(Math.max(end - s.start, 6)),
            '--wait': s.waitFrom === null ? '0%' : pct(s.waitFrom),
          } as React.CSSProperties
        }
      >
        {s.waitFrom === null ? null : (
          <i
            className="c10-span__wait"
            style={
              {
                '--from': pct(s.waitFrom),
                '--len': pct(s.start - s.waitFrom),
              } as React.CSSProperties
            }
          />
        )}
        <span className="c10-span__bar" title={`${s.glyph} ${s.label}`}>
          <span aria-hidden="true">{s.glyph}</span>
          <span className="c10-span__label">{s.label}</span>
        </span>
      </span>
    );
  };
  return (
    <Panel
      id={id}
      head={compact ? { ...t.section, hint: null } : t.section}
      cliLabel={p.ui.shell.cli}
      className="c10-flight"
      aside={
        <ul className="c10-legend" aria-label={t.legendTitle}>
          {t.legend.map((l) => (
            <li key={l.state} data-state={l.state}>
              <span aria-hidden="true">{l.glyph}</span> {l.word}
            </li>
          ))}
        </ul>
      }
    >
      <div
        className="c10-flight__plot"
        role="img"
        aria-label={t.label}
        style={
          { '--now': pct(t.nowMinute), '--ticks': t.ticks.length } as React.CSSProperties
        }
      >
        {t.machines.map((m) => (
          <div key={m.machineId} className="c10-lanes">
            <div className="c10-lanes__head">
              <h3>{m.name}</h3>
              <span className="c10-axis">
                {t.ticks
                  .filter((x) => Math.abs(x.minute - t.nowMinute) > 40)
                  .map((x) => (
                    <span
                      key={x.minute}
                      style={{ '--at': pct(x.minute) } as React.CSSProperties}
                    >
                      {x.label}
                    </span>
                  ))}
                <span
                  className="c10-axis__now"
                  style={{ '--at': pct(t.nowMinute) } as React.CSSProperties}
                >
                  {t.nowLabel}
                </span>
              </span>
            </div>
            {[...m.slots, m.waiting].map((slot) => (
              <div key={slot.id} className="c10-lane" data-wait={slot === m.waiting}>
                <span className="c10-lane__label">{slot.label}</span>
                <span className="c10-lane__track">{slot.spans.map(span)}</span>
              </div>
            ))}
          </div>
        ))}
      </div>
      {compact ? null : <p className="c10-panel__hint">{t.hint}</p>}
      <details className="c10-fold">
        <summary>{t.showAsTable}</summary>
        <Tbl
          caption={t.label}
          columns={t.columns}
          rowKey={(i) => t.rows[i]!.id}
          rows={t.rows.map((r) => [r.slot, r.job, r.state, r.start, r.end])}
        />
      </details>
    </Panel>
  );
}

// ---------------------------------------------------------------------------------------------- overview

/** A counter: a lamp, a segmented numeral, a trend line. */
function Counter({
  tile,
  href,
  trend,
  nowAt,
  max,
}: {
  tile: P['data']['overview']['countTiles'][number];
  href: Href;
  trend: number[] | null;
  nowAt: number;
  max: number;
}) {
  return (
    <li className="c10-counter" data-tone={tile.tone}>
      <p className="c10-counter__label">
        <Lamp tone={tile.tone}>{tile.label}</Lamp>
      </p>
      <div className="c10-counter__row">
        <p className="c10-counter__value">
          <Seg value={tile.value} size="l" />
          {tile.unit ? <span className="c10-counter__unit">{tile.unit}</span> : null}
        </p>
        {trend ? <Spark values={trend} nowAt={nowAt} max={max} /> : null}
      </div>
      {tile.note ? <p className="c10-counter__note">{tile.note}</p> : null}
      {tile.link ? (
        <PageLinkItem item={tile.link} href={href} className="c10-counter__link" />
      ) : null}
    </li>
  );
}

function MachinePanel({ p, id }: { p: P; id: string }) {
  const { data, ui, href } = p;
  const o = data.overview;
  return (
    <Panel id={id} head={o.machines} cliLabel={ui.shell.cli} className="c10-fleet">
      {o.machines.cards.length === 0 ? (
        <p>
          {o.machines.empty} <PageLinkItem item={o.machines.addLink} href={href} />
        </p>
      ) : (
        <ul className="c10-fleet__grid">
          {o.machines.cards.map((c) => {
            const m = data.machines.find((x) => x.id === c.machineId);
            const tone: Tone = m ? MACHINE_TONE[m.state] : 'off';
            const over = m?.overBudget ?? false;
            return (
              <li
                key={c.machineId}
                className="c10-unit"
                data-tone={over ? 'problem' : tone}
              >
                <h3>
                  <Link to={href('machine')}>{c.title}</Link>
                </h3>
                <p className="c10-unit__lamps">
                  <Lamp tone={tone} pulse={m?.state === 'busy'}>
                    {m ? ui.machineState[m.state] : c.status}
                  </Lamp>
                  {over ? <Lamp tone="problem">{ui.overBudget}</Lamp> : null}
                </p>
                {m ? (
                  <Gauge
                    meter={{
                      label: ui.columns.load,
                      text: fmt.percent(m.load),
                      percent: m.state === 'offline' ? 0 : m.load,
                    }}
                    budget={m.loadBudget}
                    tone={over ? 'problem' : undefined}
                  />
                ) : null}
                <Gauge meter={c.cpu} />
                <Gauge meter={c.memory} />
                {m ? (
                  <p className="c10-unit__slots">
                    <span>{ui.columns.slots}</span>
                    <SlotBulbs
                      used={m.slotsUsed}
                      total={m.slotsTotal}
                      word={`${ui.columns.slots} ${m.slotsUsed} ${ui.shell.of} ${m.slotsTotal}`}
                    />
                    <span>
                      {m.slotsUsed} {ui.shell.of} {m.slotsTotal}
                    </span>
                  </p>
                ) : null}
                {c.running ? <p className="c10-unit__jobs">{c.running}</p> : null}
                <PageLinkItem item={c.link} href={href} className="c10-unit__link" />
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}

function QueueCountdown({ p, id }: { p: P; id: string }) {
  const { data, ui, href } = p;
  const n = data.overview.nextToStart;
  return (
    <Panel id={id} head={n} cliLabel={ui.shell.cli} className="c10-countdown">
      {n.rows.length === 0 ? (
        <p>{n.empty}</p>
      ) : (
        <ol className="c10-countdown__list">
          {n.rows.map((r, i) => {
            const t = countdown(r.when, data.asOf);
            return (
              <li key={r.id} data-tone={r.tone} data-row>
                <span className="c10-countdown__n">{i + 1}</span>
                <span className="c10-countdown__job">
                  <code>{r.job}</code>
                  <Lamp tone={r.tone}>{r.status}</Lamp>
                </span>
                <span className="c10-countdown__t">
                  {t ? <Seg value={t} size="s" /> : <span aria-hidden="true">⊘</span>}
                  <small>{r.when}</small>
                </span>
              </li>
            );
          })}
        </ol>
      )}
      <PageLinkItem item={n.link} href={href} />
    </Panel>
  );
}

export function Overview(p: P) {
  const { data, ui, href } = p;
  const o = data.overview;
  const t = o.timeline;
  const nowAt = t.nowMinute / t.windowMinutes;
  const run = series(t, ['running', 'done', 'failed', 'timer_ran_out']);
  const wait = series(t, ['waiting_runner', 'waiting_room', 'reserved', 'waiting']);
  const stuck = series(t, ['no_runner_fits']);
  const trendOf: Record<string, number[] | null> = {
    running: run,
    queued: wait,
    'no-runner': stuck,
  };
  const maxOf: Record<string, number> = {
    running: Math.max(...run),
    queued: Math.max(...wait),
    'no-runner': Math.max(...stuck),
  };
  return (
    <div className="c10-wall" data-screen="overview">
      <ul className="c10-counters" aria-label={ui.sections.pool}>
        {[...o.countTiles, ...o.savingsTiles].map((x) => (
          <Counter
            key={x.id}
            tile={x}
            href={href}
            trend={trendOf[x.id] ?? null}
            nowAt={nowAt}
            max={maxOf[x.id] ?? 1}
          />
        ))}
      </ul>
      <MachinePanel p={p} id="c10-fleet" />
      <QueueCountdown p={p} id="c10-next" />
      <Annunciator p={p} id="c10-doctor" />
      <div className="c10-stack">
        <Panel
          id="c10-best"
          head={o.bestNext}
          cliLabel={ui.shell.cli}
          className="c10-best"
        >
          <p className="c10-best__line">{o.bestNext.line}</p>
          <p className="c10-best__saves">{o.bestNext.saves}</p>
          <PageLinkItem item={o.bestNext.link} href={href} />
        </Panel>
        <Panel id="c10-routing" head={o.routing} cliLabel={ui.shell.cli}>
          {o.routing.labels.length === 0 ? (
            <p>{o.routing.empty}</p>
          ) : (
            <ul className="c10-tags">
              {o.routing.labels.map((l) => (
                <li key={l}>
                  <code>{l}</code>
                </li>
              ))}
            </ul>
          )}
          <PageLinkItem item={o.routing.link} href={href} />
        </Panel>
      </div>
      <TimelineView t={t} p={p} id="c10-flight" compact />
    </div>
  );
}

// ---------------------------------------------------------------------------------------------- machines

export function Machines(p: P) {
  const { data, ui, href } = p;
  const m = data.machinesList;
  const byName = (name: string): Machine | undefined =>
    data.machines.find((x) => x.name === name);
  return (
    <div className="c10-wall c10-split" data-screen="machines">
      <Panel
        id="c10-machines"
        head={m.section}
        cliLabel={ui.shell.cli}
        className="c10-main"
      >
        <div className="c10-tools">
          <label className="c10-field">
            <span>{m.search}</span>
            <input type="search" />
          </label>
          <Chips label={m.chips.label} chips={m.chips.chips} cliLabel={ui.shell.cli} />
        </div>
        <p className="c10-count">{m.countText}</p>
        {m.rows.length === 0 ? (
          <p>{m.empty}</p>
        ) : (
          <Tbl
            caption={m.caption}
            columns={m.columns}
            rowKey={(i) => m.rows[i]!.id}
            rowTone={(i) => {
              const x = byName(m.rows[i]!.name);
              return x?.overBudget ? 'problem' : x ? MACHINE_TONE[x.state] : undefined;
            }}
            rows={m.rows.map((r) => {
              const x = byName(r.name);
              const tone: Tone = x ? MACHINE_TONE[x.state] : 'off';
              return [
                <Link key="l" to={href('machine')}>
                  {r.name}
                </Link>,
                r.system,
                r.pool,
                <span key="b" className="c10-budget">
                  {r.budget}
                  {x?.overBudget ? <Lamp tone="problem">{ui.overBudget}</Lamp> : null}
                </span>,
                <Lamp key="s" tone={tone}>
                  {r.state}
                </Lamp>,
              ];
            })}
          />
        )}
        <p className="c10-actions">
          <PageLinkItem item={m.primary} href={href} className="c10-btn" />
        </p>
      </Panel>
      <ul className="c10-side c10-cards" aria-label={m.section.title}>
        {m.poolCards.map((c) => {
          const x = data.machines.find((y) => y.id === c.machineId);
          const tone: Tone = x ? MACHINE_TONE[x.state] : 'off';
          return (
            <li
              key={c.machineId}
              className="c10-unit"
              data-tone={x?.overBudget ? 'problem' : tone}
            >
              <h3>{c.title}</h3>
              {x ? (
                <p className="c10-unit__lamps">
                  <Lamp tone={tone}>{ui.machineState[x.state]}</Lamp>
                  {x.overBudget ? <Lamp tone="problem">{ui.overBudget}</Lamp> : null}
                </p>
              ) : null}
              <Gauge meter={c.cpu} />
              <Gauge meter={c.memory} />
              <PageLinkItem item={c.link} href={href} className="c10-unit__link" />
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------- one machine

function BlockView({ b }: { b: Block }) {
  switch (b.kind) {
    case 'facts':
      return (
        <dl className="c10-facts">
          {b.rows.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      );
    case 'text':
      return (
        <p className="c10-text" data-muted={b.muted}>
          {b.text}
        </p>
      );
    case 'tiles':
      return (
        <ul className="c10-mini">
          {b.tiles.map((t) => (
            <li key={t.id} data-tone={t.tone}>
              <p className="c10-counter__label">{t.label}</p>
              <p className="c10-counter__value">
                <Seg value={t.value} size="m" />
                {t.unit ? <span className="c10-counter__unit">{t.unit}</span> : null}
              </p>
              {t.note ? <p className="c10-counter__note">{t.note}</p> : null}
            </li>
          ))}
        </ul>
      );
    case 'table': {
      const head = b.rows.slice(0, 6);
      const rest = b.rows.slice(6);
      const table = (rows: readonly (readonly string[])[], k: string) => (
        <Tbl
          caption={b.caption}
          columns={b.columns}
          rowKey={(i) => `${k}-${i}`}
          rows={rows.map((r) => [...r])}
        />
      );
      return (
        <>
          {table(head, 'h')}
          {rest.length > 0 ? (
            <details className="c10-fold">
              <summary>
                {b.caption} {rest.length}
              </summary>
              {table(rest, 'r')}
            </details>
          ) : null}
        </>
      );
    }
    case 'choice':
      return (
        <fieldset className="c10-choice">
          <legend>{b.label}</legend>
          {b.options.map((o) => (
            <label key={o.label}>
              <input type="radio" name={b.label} defaultChecked={o.selected} />
              <span>
                {o.label}
                {o.help ? <small>{o.help}</small> : null}
              </span>
            </label>
          ))}
        </fieldset>
      );
    case 'field':
      return (
        <label className="c10-field c10-field--inline">
          <span>{b.label}</span>
          <span className="c10-field__box">
            <input type="text" defaultValue={b.value} size={6} />
            {b.unit ? <em>{b.unit}</em> : null}
          </span>
          {b.help ? <small>{b.help}</small> : null}
        </label>
      );
    case 'switch':
      return (
        <label className="c10-check">
          <input type="checkbox" defaultChecked={b.on} />
          <span>
            {b.label}
            <small>{b.text}</small>
          </span>
        </label>
      );
    case 'check':
      return (
        <label className="c10-check">
          <input type="checkbox" defaultChecked={b.checked} />
          <span>
            {b.label}
            {b.help ? <small>{b.help}</small> : null}
          </span>
        </label>
      );
    case 'button':
      return (
        <button type="button" className="c10-btn" data-danger={b.danger}>
          {b.label}
        </button>
      );
  }
}

export function MachineScreen(p: P) {
  const { data, ui } = p;
  const m = data.machinePage;
  const x = data.machineDetail.machine;
  const tone: Tone = MACHINE_TONE[x.state];
  return (
    <div className="c10-machine" data-screen="machine">
      <aside className="c10-checklist" aria-label={ui.screens.machine}>
        <p className="c10-checklist__unit">
          <Lamp tone={x.overBudget ? 'problem' : tone} pulse={x.overBudget}>
            {x.overBudget ? ui.overBudget : ui.machineState[x.state]}
          </Lamp>
        </p>
        <Gauge
          meter={{ label: ui.columns.load, text: fmt.percent(x.load), percent: x.load }}
          budget={x.loadBudget}
          tone={x.overBudget ? 'problem' : undefined}
        />
        <ol>
          {m.sections.map((s, i) => (
            <li key={s.id}>
              <a href={`#c10-${s.id}`}>
                <span aria-hidden="true">{String(i + 1).padStart(2, '0')}</span> {s.title}
              </a>
            </li>
          ))}
        </ol>
      </aside>
      <div className="c10-sections">
        <p className="c10-stopline">
          <button type="button" className="c10-btn">
            {m.stop}
          </button>
          <span>{m.hint}</span>
        </p>
        {m.sections.map((s, i) => (
          <section
            key={s.id}
            id={`c10-${s.id}`}
            className="c10-panel"
            aria-labelledby={`c10-h-${s.id}`}
            data-section={s.id}
          >
            <header className="c10-panel__head">
              <h2 id={`c10-h-${s.id}`}>
                <span aria-hidden="true" className="c10-panel__no">
                  {String(i + 1).padStart(2, '0')}
                </span>
                {s.title}
              </h2>
            </header>
            <div className="c10-panel__body c10-blocks">
              {s.blocks.map((b, j) => (
                <BlockView key={`${s.id}-${j}`} b={b} />
              ))}
            </div>
          </section>
        ))}
        <p className="c10-savebar">
          <span>{m.saveBar.unsaved}</span>
          <button type="button" className="c10-btn" disabled>
            {m.saveBar.cancel}
          </button>
          <button type="button" className="c10-btn" data-primary disabled>
            {m.saveBar.save}
          </button>
        </p>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------- pool

export function PoolScreen(p: P) {
  const { data, ui, href } = p;
  const o = data.pool;
  const t = data.overview.timeline;
  const nowAt = t.nowMinute / t.windowMinutes;
  const run = series(t, ['running', 'done', 'failed', 'timer_ran_out']);
  const wait = series(t, ['waiting_runner', 'waiting_room', 'reserved', 'waiting']);
  const stuck = series(t, ['no_runner_fits']);
  const trend: Record<string, number[]> = {
    running: run,
    queued: wait,
    'no-runner': stuck,
  };
  return (
    <div className="c10-wall" data-screen="pool">
      <ul className="c10-counters c10-counters--four" aria-label={ui.sections.pool}>
        {o.tiles.map((x) => (
          <Counter
            key={x.id}
            tile={x}
            href={href}
            trend={trend[x.id] ?? null}
            nowAt={nowAt}
            max={Math.max(...(trend[x.id] ?? [1]))}
          />
        ))}
      </ul>
      <Panel
        id="c10-queue"
        head={o.queuePlan}
        cliLabel={ui.shell.cli}
        className="c10-plan"
      >
        <PageLinkItem item={o.queuePlan.link} href={href} />
        {o.queuePlan.rows.length === 0 ? (
          <p>{o.queuePlan.empty}</p>
        ) : (
          <Tbl
            caption={o.queuePlan.caption}
            columns={o.queuePlan.columns}
            rowKey={(i) => o.queuePlan.rows[i]!.id}
            rowTone={(i) => (o.queuePlan.rows[i]!.needsYou ? 'warn' : undefined)}
            rows={o.queuePlan.rows.map((r) => {
              const cd = countdown(r.start, data.asOf);
              return [
                <Seg key="n" value={String(r.position)} size="s" />,
                <span key="j" className="c10-job">
                  <code>{r.job}</code>
                  <small>
                    {r.repository} {r.runId}
                  </small>
                </span>,
                <span key="w" className="c10-why">
                  {r.needsYou ? (
                    <Lamp tone="warn" pulse>
                      {r.needsYou}
                    </Lamp>
                  ) : null}
                  {r.why}
                </span>,
                <span key="s" className="c10-when">
                  {cd ? <Seg value={cd} size="s" /> : <span aria-hidden="true">⊘</span>}
                  <small>{r.start}</small>
                </span>,
                r.place,
              ];
            })}
          />
        )}
      </Panel>
      <div className="c10-stack c10-stack--pool">
        <Panel id="c10-running" head={o.running} cliLabel={ui.shell.cli}>
          {o.running.rows.length === 0 ? (
            <p>{o.running.empty}</p>
          ) : (
            <Tbl
              caption={o.running.caption}
              columns={o.running.columns}
              rowKey={(i) => o.running.rows[i]!.id}
              rows={o.running.rows.map((r) => [
                <Link key="l" to={href('jobs')}>
                  {r.job}
                </Link>,
                r.place,
                <Lamp key="s" tone={r.tone} pulse={r.state === ui.jobState.running}>
                  {r.state}
                </Lamp>,
                <Seg key="t" value={r.timer} size="s" />,
              ])}
            />
          )}
        </Panel>
        <Panel id="c10-labels" head={o.routing} cliLabel={ui.shell.cli}>
          {o.routing.rows.length === 0 ? (
            <p>{o.routing.empty}</p>
          ) : (
            <Tbl
              caption={o.routing.caption}
              columns={o.routing.columns}
              rowKey={(i) => o.routing.rows[i]!.label}
              rows={o.routing.rows.map((r) => [
                <code key="c">{r.label}</code>,
                r.jobs,
                r.runners,
              ])}
            />
          )}
        </Panel>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------- jobs

export function JobsScreen(p: P) {
  const { data, ui } = p;
  const j = data.jobsList;
  const cli = ui.shell.cli;
  const tally = new Map<string, { tone: Tone; word: string; n: number }>();
  for (const r of j.rows) {
    const cur = tally.get(r.state) ?? { tone: r.tone, word: r.status, n: 0 };
    cur.n += 1;
    tally.set(r.state, cur);
  }
  return (
    <div className="c10-wall c10-wall--one" data-screen="jobs">
      <Panel id="c10-jobs" head={j.section} cliLabel={cli} className="c10-main">
        <div className="c10-strip" role="img" aria-label={j.countText}>
          {[...tally.entries()].map(([k, v]) => (
            <span
              key={k}
              data-tone={v.tone}
              style={{ '--n': v.n } as React.CSSProperties}
            />
          ))}
        </div>
        <ul className="c10-strip__legend">
          {[...tally.entries()].map(([k, v]) => (
            <li key={k}>
              <Lamp tone={v.tone}>
                {v.word} <b>{v.n}</b>
              </Lamp>
            </li>
          ))}
        </ul>
        <div className="c10-tools">
          <Chips label={j.stateChips.label} chips={j.stateChips.chips} cliLabel={cli} />
          <Switch label={j.view.label} options={j.view.options} />
          <label className="c10-field">
            <span>{j.search.label}</span>
            <input type="search" placeholder={j.search.placeholder} />
          </label>
        </div>
        <details className="c10-fold" open>
          <summary>
            {j.filters.toggle}: {j.filters.summary.join(' · ')}
          </summary>
          <div className="c10-filters">
            {j.filters.fields.map((f) => (
              <label key={f.id} className="c10-field">
                <span>{f.label}</span>
                <select defaultValue={f.value}>
                  {f.options.map((o) => (
                    <option key={o}>{o}</option>
                  ))}
                </select>
              </label>
            ))}
          </div>
        </details>
        <p className="c10-count">{j.countText}</p>
        {j.rows.length === 0 ? (
          <p>{ui.empty.jobs}</p>
        ) : (
          <Tbl
            caption={j.caption}
            columns={[...j.columns, { id: 'why', label: j.why }]}
            rowKey={(i) => j.rows[i]!.id}
            rowTone={(i) =>
              j.rows[i]!.tone === 'problem' || j.rows[i]!.tone === 'warn'
                ? j.rows[i]!.tone
                : undefined
            }
            rows={j.rows.map((r) => [
              <span key="n" className="c10-job">
                <code>{r.name}</code>
                <small>
                  {r.repository} {r.runId}
                </small>
              </span>,
              <Lamp key="s" tone={r.tone} pulse={r.state === 'running'}>
                {r.status}
              </Lamp>,
              r.machine,
              r.start,
              r.why ? (
                <details key="w" className="c10-why-fold">
                  <summary>{j.why}</summary>
                  <p>{r.why}</p>
                </details>
              ) : (
                '—'
              ),
            ])}
          />
        )}
        <p className="c10-count">{j.footer}</p>
        <p className="c10-actions">
          <button type="button" className="c10-btn">
            {j.export}
          </button>
        </p>
      </Panel>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------- pool setup

export function RepositoriesScreen(p: P) {
  const { data, ui, href } = p;
  const r = data.repoSetup;
  const cli = ui.shell.cli;
  const groupTone = { 'needs-you': 'warn', using: 'ok', 'not-using': 'off' } as const;
  return (
    <div className="c10-wall" data-screen="repositories">
      <ul className="c10-counters c10-counters--four" aria-label={r.tiles[0]?.label}>
        {r.tiles.map((x) => (
          <Counter key={x.id} tile={x} href={href} trend={null} nowAt={0} max={1} />
        ))}
      </ul>
      <p className="c10-note">
        <Lamp tone="warn">{r.note.text}</Lamp>
        <button type="button" className="c10-btn">
          {r.note.action}
        </button>
      </p>
      <div className="c10-repos">
        {r.groups.map((g) =>
          g.rows.length === 0 && g.id === 'needs-you' ? null : (
            <Panel
              key={g.id}
              id={`c10-${g.id}`}
              head={g.section}
              cliLabel={cli}
              tone={groupTone[g.id]}
              aside={
                g.action ? (
                  <button
                    type="button"
                    className="c10-btn"
                    disabled
                    title={g.action.locked ?? undefined}
                  >
                    {g.action.label}
                  </button>
                ) : null
              }
            >
              {g.rows.length === 0 ? (
                <p>{g.empty}</p>
              ) : (
                <ul className="c10-ticks">
                  {g.rows.map((row) => (
                    <li key={row.id} data-row>
                      <label className="c10-check">
                        <input type="checkbox" disabled={row.locked !== null} />
                        <span>
                          {row.name}
                          {row.aside ? (
                            <Lamp tone={g.id === 'needs-you' ? 'warn' : 'off'}>
                              {row.aside}
                            </Lamp>
                          ) : null}
                        </span>
                      </label>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          ),
        )}
      </div>
      <p className="c10-savebar">
        <span>{r.actionBar.selected}</span>
        <button type="button" className="c10-btn">
          {r.actionBar.add}
        </button>
        <button
          type="button"
          className="c10-btn"
          data-primary
          disabled
          title={r.actionBar.locked}
        >
          {r.actionBar.primary}
        </button>
      </p>
      <Panel id="c10-app" head={r.githubApp} cliLabel={cli}>
        <dl className="c10-facts">
          {r.githubApp.facts.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      </Panel>
      <Panel id="c10-switch" head={r.switchPane} cliLabel={cli}>
        <p>{r.switchPane.text}</p>
        <button type="button" className="c10-btn">
          {r.switchPane.button}
        </button>
      </Panel>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------- suggestions

const SURE_BARS: Record<string, number> = { sure: 3, likely: 2, 'a guess': 1 };

export function SuggestionsScreen(p: P) {
  const { data, ui } = p;
  const s = data.suggestions;
  const cli = ui.shell.cli;
  return (
    <div className="c10-wall c10-wall--one" data-screen="suggestions">
      <div className="c10-tools">
        <Switch label={s.views.label} options={s.views.options} />
        <Chips label={s.projects.label} chips={s.projects.chips} cliLabel={cli} />
      </div>
      <Panel id="c10-suggest" head={s.section} cliLabel={cli} className="c10-main">
        {s.rows.length === 0 ? (
          <p>{s.empty}</p>
        ) : (
          <Tbl
            caption={s.caption}
            columns={s.columns}
            rowKey={(i) => s.rows[i]!.id}
            rows={s.rows.map((r) => [
              <Seg key="n" value={String(r.rank)} size="m" />,
              <span key="c" className="c10-job">
                <strong>{r.title}</strong>
                <small>
                  {r.fixLabel} {r.fix}
                </small>
              </span>,
              <span key="u" className="c10-sure" data-n={SURE_BARS[r.sure] ?? 1}>
                <span aria-hidden="true">
                  {'▮'.repeat(SURE_BARS[r.sure] ?? 1)}
                  {'▯'.repeat(3 - (SURE_BARS[r.sure] ?? 1))}
                </span>
                {r.sure}
              </span>,
              <span key="m" className="c10-saves">
                <Lamp tone="time">{r.saves}</Lamp>
              </span>,
              r.who,
            ])}
          />
        )}
        <p className="c10-actions">
          <button type="button" className="c10-btn" data-primary>
            {s.primary}
          </button>
        </p>
      </Panel>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------- add a machine

const PROGRESS_TONE: Record<string, Tone> = {
  done: 'ok',
  active: 'info',
  later: 'off',
  failed: 'problem',
};

export function AddMachine(p: P) {
  const { data, ui, wizardHref, wizardState, href } = p;
  const w = data.wizard;
  const st: WizardState = w.states[wizardState];
  const w2 = ui.wizardWords;
  const asking = st.current <= 1 || st.current === 3;
  const running = st.id === 'running';
  const failed = st.id === 'failed';
  const finished = st.id === 'done';
  return (
    <div className="c10-wall c10-launch" data-screen="add-machine" data-state={st.id}>
      <nav className="c10-states" aria-label={w2.stateLabel}>
        <ul>
          {(Object.keys(w.states) as (keyof typeof w.states)[]).map((k) => (
            <li key={k}>
              <Link
                to={wizardHref(k)}
                aria-current={k === wizardState ? 'true' : undefined}
              >
                {w.states[k].label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <Panel
        id="c10-steps"
        head={{ title: w2.steps, count: null, cli: null, hint: null }}
        cliLabel={ui.shell.cli}
        className="c10-sequence"
      >
        <ol className="c10-sequence__list">
          {w.steps.map((s, i) => {
            const tone: Tone =
              i < st.current
                ? 'ok'
                : i === st.current
                  ? failed
                    ? 'problem'
                    : 'info'
                  : 'off';
            return (
              <li
                key={s.id}
                aria-current={i === st.current ? 'step' : undefined}
                data-tone={tone}
                data-locked={i > st.current}
              >
                <Seg value={String(i + 1)} size="m" />
                <Lamp tone={tone} pulse={running && i === st.current}>
                  {s.name}
                </Lamp>
                <small>{s.line}</small>
              </li>
            );
          })}
        </ol>
      </Panel>
      <section
        className="c10-readout"
        aria-labelledby="c10-state"
        data-tone={failed ? 'problem' : finished ? 'ok' : 'info'}
      >
        <h2 id="c10-state" className="kit-sr">
          {st.label}
        </h2>
        <p className="c10-readout__line">{st.line}</p>
        <p className="c10-actions">
          {finished ? (
            <Link className="c10-btn" data-primary to={href('machines')}>
              {st.primary}
            </Link>
          ) : (
            <button
              type="button"
              className="c10-btn"
              data-primary
              disabled={running}
              aria-busy={running}
            >
              {st.primary}
            </button>
          )}
          {st.stop ? (
            <button type="button" className="c10-btn">
              {st.stop}
            </button>
          ) : null}
        </p>
      </section>
      {asking ? (
        <Panel
          id="c10-config"
          head={{ title: w2.system, count: null, cli: null, hint: null }}
          cliLabel={ui.shell.cli}
        >
          <fieldset className="c10-choice c10-choice--row">
            <legend>{w2.system}</legend>
            {w.systems.map((s, i) => (
              <label key={s.id}>
                <input type="radio" name="c10-system" defaultChecked={i === 0} />
                <span>{s.label}</span>
              </label>
            ))}
          </fieldset>
          <fieldset className="c10-choice c10-choice--row">
            <legend>{w2.how}</legend>
            {w.methods.map((m, i) => (
              <label key={m.id}>
                <input type="radio" name="c10-how" defaultChecked={i === 0} />
                <span>{m.label}</span>
              </label>
            ))}
          </fieldset>
        </Panel>
      ) : null}
      {asking ? (
        <Panel
          id="c10-command"
          head={{ title: w2.command, count: null, cli: null, hint: null }}
          cliLabel={ui.shell.cli}
          className="c10-terminal"
          aside={
            <button type="button" className="c10-btn">
              {ui.actions.copy}
            </button>
          }
        >
          <pre>
            <span aria-hidden="true">❯ </span>
            {w.joinCommand.linux}
          </pre>
          <p className="c10-code">
            <span>{w2.oneTimeCode}</span>
            <Seg value={w.oneTimeCode} size="m" />
          </p>
          <p className="c10-panel__hint">{w.codeLine}</p>
        </Panel>
      ) : null}
      <Panel
        id="c10-live"
        head={{ title: w2.live, count: null, cli: null, hint: null }}
        cliLabel={ui.shell.cli}
        className="c10-telemetry"
      >
        <ol className="c10-progress">
          {st.progress.map((q) => {
            const tone = PROGRESS_TONE[q.status] ?? 'off';
            return (
              <li key={q.name} data-tone={tone}>
                <Lamp tone={tone} pulse={q.status === 'active'}>
                  {q.name}
                </Lamp>
                <span className="c10-progress__status">
                  <span aria-hidden="true">{TONE_GLYPH[tone]}</span> {q.status}
                </span>
              </li>
            );
          })}
        </ol>
        {st.id === 'first-run' ? (
          <p className="c10-panel__hint">{w2.nothingChanged}</p>
        ) : null}
      </Panel>
    </div>
  );
}

export const BODIES = {
  overview: Overview,
  machines: Machines,
  machine: MachineScreen,
  pool: PoolScreen,
  jobs: JobsScreen,
  repositories: RepositoriesScreen,
  suggestions: SuggestionsScreen,
  'add-machine': AddMachine,
} as const;

export { Cli };
