// Concept 07 "Monitor": the eight screens as dashboards of framed meters.
import { Link } from 'react-router-dom';
import type { CSSProperties, ReactNode } from 'react';
import type {
  Block,
  Chip,
  Job,
  Machine,
  MachineState,
  Severity,
  Timeline,
  TimelineSpan,
  Tone,
  WizardState,
} from '../../data.ts';
import type { ConceptProps } from '../../screens.ts';
import {
  Frame,
  GLYPH,
  Go,
  Lamp,
  Meter,
  MeterRow,
  Pips,
  Spark,
  Tbl,
  Tiles,
  assignKeys,
  hot,
} from './parts.tsx';

export type P = Pick<ConceptProps, 'data' | 'ui' | 'href' | 'wizardHref' | 'wizardState'>;

const MACHINE_TONE: Record<MachineState, Tone> = {
  online: 'ok',
  busy: 'info',
  drained: 'warn',
  offline: 'problem',
};
const SEVERITY_TONE: Record<Severity, Tone> = {
  problem: 'problem',
  'needs-you': 'warn',
  note: 'info',
};

const ofText = (a: number | string, b: number | string, of: string) => `${a} ${of} ${b}`;

/** A button (or a link made a button) with its hotkey letter marked. */
function Act({
  label,
  used,
  primary,
  danger,
  disabled,
  title,
  busy,
  onClick,
}: {
  label: string;
  used: Map<string, string>;
  primary?: boolean;
  danger?: boolean;
  disabled?: boolean;
  title?: string | undefined;
  busy?: boolean;
  onClick?: () => void;
}) {
  const h = hot(label, used);
  return (
    <button
      type="button"
      className="c07-btn"
      data-primary={primary ? 'true' : undefined}
      data-danger={danger ? 'true' : undefined}
      data-hk={h.key ?? undefined}
      aria-label={label}
      aria-busy={busy ? 'true' : undefined}
      disabled={disabled}
      title={title}
      onClick={onClick}
    >
      {h.node}
    </button>
  );
}

function ActLink({
  to,
  label,
  used,
  primary,
}: {
  to: string;
  label: string;
  used: Map<string, string>;
  primary?: boolean;
}) {
  const h = hot(label, used);
  return (
    <Link
      className="c07-btn"
      to={to}
      data-primary={primary ? 'true' : undefined}
      data-hk={h.key ?? undefined}
      aria-label={label}
      data-nav
    >
      {h.node}
    </Link>
  );
}

function ChipRow({
  label,
  chips,
  tones,
}: {
  label: string;
  chips: readonly Chip[];
  tones?: Readonly<Record<string, Tone>>;
}) {
  return (
    <div role="group" aria-label={label} className="c07-chips">
      {chips.map((c) => (
        <button
          key={c.id}
          type="button"
          className="c07-chip"
          aria-pressed={c.current}
          data-tone={tones?.[c.id]}
        >
          <span aria-hidden="true">{tones?.[c.id] ? GLYPH[tones[c.id]!] : '▪'}</span>{' '}
          {c.label}
          {c.count === null ? null : <b className="c07-chip__n">{c.count}</b>}
          {c.cli ? <code className="c07-chip__cli">$ {c.cli}</code> : null}
        </button>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------------------------- chart

const pct = (minute: number, t: Timeline) =>
  `${Math.max(0, Math.min(100, (minute / t.windowMinutes) * 100)).toFixed(2)}%`;

function Span({ s, t }: { s: TimelineSpan; t: Timeline }) {
  const end = s.end ?? (s.kind === 'running' ? t.nowMinute : t.windowMinutes);
  return (
    <span
      className="c07-span"
      data-kind={s.kind}
      data-state={s.state}
      title={`${s.glyph} ${s.label}`}
      style={
        {
          '--from': pct(s.start, t),
          '--len': pct(Math.max(end - s.start, 2), t),
        } as CSSProperties
      }
    >
      <span aria-hidden="true">{s.glyph}</span>
      <span className="c07-span__t"> {s.label}</span>
    </span>
  );
}

function Chart({ t }: { t: Timeline }) {
  return (
    <Frame id="c07-chart" head={t.section} value={t.nowLabel} className="c07-chartframe">
      <div className="c07-chart" role="img" aria-label={t.label}>
        {t.machines.map((m) => (
          <div key={m.machineId} className="c07-chart__machine">
            <h3 className="c07-chart__name">
              <span>{m.name}</span> <Spark m={m} t={t} />
            </h3>
            <div className="c07-chart__axis" aria-hidden="true">
              {t.ticks.map((x) => (
                <span
                  key={x.minute}
                  style={{ '--at': pct(x.minute, t) } as CSSProperties}
                >
                  {x.label}
                </span>
              ))}
            </div>
            {[...m.slots, m.waiting].map((slot) => (
              <div
                key={slot.id}
                className="c07-chart__row"
                data-waiting={slot.id === m.waiting.id ? 'true' : undefined}
              >
                <span className="c07-chart__label">{slot.label}</span>
                <span className="c07-chart__track">
                  <i
                    className="c07-chart__now"
                    style={{ '--at': pct(t.nowMinute, t) } as CSSProperties}
                  />
                  {slot.spans.map((s) => (
                    <Span key={s.id} s={s} t={t} />
                  ))}
                </span>
              </div>
            ))}
          </div>
        ))}
      </div>
      <p className="c07-legend">
        <span className="c07-dim">{t.legendTitle}</span>
        {t.legend.map((l) => (
          <span key={l.state} className="c07-legend__i" data-state={l.state}>
            <span aria-hidden="true">{l.glyph}</span> {l.word}
          </span>
        ))}
      </p>
      <p className="c07-dim">{t.hint}</p>
      <details className="c07-more">
        <summary>{t.showAsTable}</summary>
        <Tbl
          caption={t.label}
          columns={t.columns}
          rowKey={(i) => t.rows[i]!.id}
          rows={t.rows.map((r) => [r.slot, r.job, r.state, r.start, r.end])}
        />
      </details>
    </Frame>
  );
}

// ---------------------------------------------------------------------------------------------- overview

function MachinePanel({
  m,
  p,
  title,
  cpu,
  memory,
  running,
  link,
}: {
  m: Machine;
  p: P;
  title: string;
  cpu: { label: string; text: string; percent: number | null };
  memory: { label: string; text: string; percent: number | null };
  running: string | null;
  link: { label: string; screen: ConceptProps['screens'][number]['id'] | null } | null;
}) {
  const { ui, href } = p;
  const rest = title.startsWith(m.name) ? title.slice(m.name.length).trim() : '';
  return (
    <li className="c07-mach" data-state={m.state} data-over={m.overBudget || undefined}>
      <h3 className="c07-mach__title">
        <span className="c07-mach__name">{m.name}</span>
        {rest ? <small>{rest}</small> : null}
      </h3>
      <p className="c07-mach__lamps">
        <Lamp tone={MACHINE_TONE[m.state]}>{ui.machineState[m.state]}</Lamp>
        {m.overBudget ? <Lamp tone="problem">{ui.overBudget}</Lamp> : null}
      </p>
      <MeterRow
        label={cpu.label}
        percent={cpu.percent}
        marker={m.state === 'offline' ? null : m.loadBudget}
        text={cpu.text}
      />
      <MeterRow label={memory.label} percent={memory.percent} text={memory.text} />
      <div className="c07-mrow">
        <span className="c07-mrow__label">{ui.facts.slots}</span>
        <Pips n={m.slotsUsed} max={m.slotsTotal} />
        <span className="c07-mrow__text">
          {ofText(m.slotsUsed, m.slotsTotal, ui.shell.of)}
        </span>
      </div>
      {running ? <p className="c07-mach__jobs">▶ {running}</p> : null}
      {link ? (
        <p>
          <Go item={link} href={href} notBuilt={ui.shell.notBuilt} />
        </p>
      ) : null}
    </li>
  );
}

function Overview(p: P) {
  const { data, ui, href } = p;
  const o = data.overview;
  const sum = data.summary;
  const nb = ui.shell.notBuilt;
  const maxQ = 12;
  const extra: Record<string, ReactNode> = {
    running: (
      <MeterRow
        label={ui.tiles.slotsBusy}
        percent={(sum.slotsBusy / sum.slotsTotal) * 100}
        text={ofText(sum.slotsBusy, sum.slotsTotal, ui.shell.of)}
      />
    ),
    queued: <Pips n={Number(o.countTiles[2]!.value)} max={maxQ} />,
    'no-runner': <Pips n={Number(o.countTiles[3]!.value)} max={maxQ} />,
  };
  return (
    <div className="c07-ov">
      <Tiles
        className="c07-ov__tiles"
        tiles={[...o.countTiles, ...o.savingsTiles]}
        href={href}
        notBuilt={nb}
        extra={extra}
      />
      <Frame
        id="c07-need"
        n={1}
        title={ui.sections.needsYou}
        count={data.needsYou.length}
        tone="warn"
        className="c07-ov__need"
        value={<Lamp tone="warn">{ui.shell.needsYou}</Lamp>}
      >
        {data.needsYou.length === 0 ? (
          <p>{ui.empty.needsYou}</p>
        ) : (
          <ul className="c07-list">
            {data.needsYou.map((n) => (
              <li key={n.id} className="c07-item" data-tone="warn">
                <span aria-hidden="true" className="c07-item__g">
                  ◷
                </span>
                <span className="c07-item__t">{n.text}</span>
                <Go
                  item={{ label: n.action, screen: n.screen }}
                  href={href}
                  notBuilt={nb}
                />
              </li>
            ))}
          </ul>
        )}
      </Frame>
      <Frame
        id="c07-doctor"
        n={2}
        title={ui.sections.doctor}
        count={data.findings.length}
        className="c07-ov__doctor"
      >
        {data.findings.length === 0 ? (
          <p>{ui.empty.findings}</p>
        ) : (
          <ul className="c07-list">
            {data.findings.map((f) => (
              <li key={f.id} className="c07-item" data-tone={SEVERITY_TONE[f.severity]}>
                <span aria-hidden="true" className="c07-item__g">
                  {GLYPH[SEVERITY_TONE[f.severity]]}
                </span>
                <span className="c07-item__t">
                  <b>{f.title}</b> <span className="c07-dim">{f.fix}</span>
                </span>
                <Lamp tone={SEVERITY_TONE[f.severity]}>{ui.severity[f.severity]}</Lamp>
              </li>
            ))}
          </ul>
        )}
      </Frame>
      <Frame
        id="c07-machines"
        n={3}
        head={o.machines}
        className="c07-ov__machines"
        value={ofText(sum.machinesOnline, sum.machinesTotal, ui.shell.of)}
      >
        {o.machines.cards.length === 0 ? (
          <p>
            {o.machines.empty} <Go item={o.machines.addLink} href={href} notBuilt={nb} />
          </p>
        ) : (
          <ul className="c07-machgrid">
            {o.machines.cards.map((c) => {
              const m = data.machines.find((x) => x.id === c.machineId)!;
              return (
                <MachinePanel
                  key={c.machineId}
                  m={m}
                  p={p}
                  title={c.title}
                  cpu={c.cpu}
                  memory={c.memory}
                  running={c.running || null}
                  link={c.link}
                />
              );
            })}
          </ul>
        )}
      </Frame>
      <div className="c07-ov__side">
        <Frame id="c07-best" n={4} head={o.bestNext}>
          <p className="c07-big">{o.bestNext.line}</p>
          <p className="c07-dim">{o.bestNext.saves}</p>
          <Go item={o.bestNext.link} href={href} notBuilt={nb} />
        </Frame>
        <Frame id="c07-next" n={5} head={o.nextToStart}>
          {o.nextToStart.rows.length === 0 ? (
            <p>{o.nextToStart.empty}</p>
          ) : (
            <ul className="c07-list">
              {o.nextToStart.rows.map((r) => (
                <li key={r.id} className="c07-item" data-tone={r.tone}>
                  <span aria-hidden="true" className="c07-item__g">
                    {GLYPH[r.tone]}
                  </span>
                  <span className="c07-item__t">
                    <code>{r.job}</code> <span className="c07-dim">{r.when}</span>
                  </span>
                  <Lamp tone={r.tone}>{r.status}</Lamp>
                </li>
              ))}
            </ul>
          )}
          <Go item={o.nextToStart.link} href={href} notBuilt={nb} />
        </Frame>
        <Frame id="c07-routing" n={6} head={o.routing}>
          {o.routing.labels.length === 0 ? (
            <p>{o.routing.empty}</p>
          ) : (
            <ul className="c07-tags">
              {o.routing.labels.map((l) => (
                <li key={l}>
                  <code>{l}</code>
                </li>
              ))}
            </ul>
          )}
          <Go item={o.routing.link} href={href} notBuilt={nb} />
        </Frame>
      </div>
      <Chart t={o.timeline} />
    </div>
  );
}

// ---------------------------------------------------------------------------------------------- machines

function Machines(p: P) {
  const { data, ui, href } = p;
  const m = data.machinesList;
  const used = assignKeys([m.primary.label]);
  const nb = ui.shell.notBuilt;
  const byId = (id: string) => data.machines.find((x) => x.id === id)!;
  return (
    <div className="c07-stack">
      <Frame
        id="c07-m-list"
        n={1}
        head={m.section}
        value={ofText(
          data.summary.machinesOnline,
          data.summary.machinesTotal,
          ui.shell.of,
        )}
      >
        <div className="c07-tools">
          <label className="c07-search">
            <span className="c07-dim">{m.search}</span>
            <input type="search" />
          </label>
          <ChipRow
            label={m.chips.label}
            chips={m.chips.chips}
            tones={{ active: 'ok', draining: 'warn', drained: 'off' }}
          />
        </div>
        <p className="c07-dim">{m.countText}</p>
        {m.rows.length === 0 ? (
          <p>{m.empty}</p>
        ) : (
          <Tbl
            caption={m.caption}
            columns={m.columns}
            rowKey={(i) => m.rows[i]!.id}
            rowTone={(i) => (byId(m.rows[i]!.id).overBudget ? 'problem' : undefined)}
            rows={m.rows.map((r) => {
              const mm = byId(r.id);
              return [
                <Link key="l" to={href('machine')} data-nav>
                  {r.name}
                </Link>,
                r.system,
                r.pool,
                <span key="b" className="c07-cellstack">
                  <span>{r.budget}</span>
                  <Meter
                    percent={mm.state === 'offline' ? 0 : mm.load}
                    marker={mm.loadBudget}
                    name={ui.facts.load}
                    text={`${mm.load}%`}
                  />
                </span>,
                <span key="s" className="c07-cellstack">
                  <Lamp tone={MACHINE_TONE[mm.state]}>{r.state}</Lamp>
                  {mm.overBudget ? <Lamp tone="problem">{ui.overBudget}</Lamp> : null}
                </span>,
              ];
            })}
          />
        )}
      </Frame>
      <ul className="c07-poolcards">
        {m.poolCards.map((c, i) => (
          <li key={c.machineId}>
            <Frame id={`c07-pc-${c.machineId}`} n={i + 2} title={c.title}>
              <MeterRow label={c.cpu.label} percent={c.cpu.percent} text={c.cpu.text} />
              <MeterRow
                label={c.memory.label}
                percent={c.memory.percent}
                text={c.memory.text}
              />
              <Go item={c.link} href={href} notBuilt={nb} />
            </Frame>
          </li>
        ))}
      </ul>
      <p className="c07-actions">
        <ActLink to={href('add-machine')} label={m.primary.label} used={used} primary />
      </p>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------- one machine

function BlockView({ b, used }: { b: Block; used: Map<string, string> }) {
  switch (b.kind) {
    case 'facts':
      return (
        <dl className="c07-facts">
          {b.rows.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      );
    case 'text':
      return <p className={b.muted ? 'c07-dim' : undefined}>{b.text}</p>;
    case 'tiles':
      return (
        <ul className="c07-minitiles">
          {b.tiles.map((t) => {
            const n = Number.parseFloat(t.value);
            return (
              <li key={t.id} data-tone={t.tone}>
                <span className="c07-dim">{t.label}</span>
                <span className="c07-tile__value">
                  {t.value}
                  {t.unit ? <small>{t.unit}</small> : null}
                </span>
                <Meter
                  good
                  percent={Number.isFinite(n) ? n : null}
                  name={t.label}
                  text={t.value}
                />
                {t.note ? <span className="c07-dim">{t.note}</span> : null}
              </li>
            );
          })}
        </ul>
      );
    case 'table':
      return (
        <details className="c07-more">
          <summary>{b.caption}</summary>
          <Tbl
            caption={b.caption}
            columns={b.columns}
            rowKey={(i) => `${b.caption}-${i}`}
            rows={b.rows.map((r) => [...r])}
          />
        </details>
      );
    case 'choice':
      return (
        <fieldset className="c07-choice">
          <legend>{b.label}</legend>
          {b.options.map((o) => (
            <label key={o.label}>
              <input type="radio" name={b.label} defaultChecked={o.selected} />
              <span>
                {o.label}
                {o.help ? <small className="c07-dim"> {o.help}</small> : null}
              </span>
            </label>
          ))}
        </fieldset>
      );
    case 'field':
      return (
        <label className="c07-field">
          <span>{b.label}</span>
          <span className="c07-field__box">
            <input type="text" defaultValue={b.value} size={6} />
            {b.unit ? <span className="c07-dim">{b.unit}</span> : null}
          </span>
          {b.help ? <small className="c07-dim">{b.help}</small> : null}
        </label>
      );
    case 'switch':
      return (
        <label className="c07-toggle">
          <input type="checkbox" defaultChecked={b.on} />
          <span>
            {b.label} <span className="c07-dim">{b.text}</span>
          </span>
        </label>
      );
    case 'check':
      return (
        <label className="c07-toggle">
          <input type="checkbox" defaultChecked={b.checked} />
          <span>
            {b.label}
            {b.help ? <small className="c07-dim"> {b.help}</small> : null}
          </span>
        </label>
      );
    case 'button':
      return (
        <p>
          <Act label={b.label} used={used} danger={b.danger} />
        </p>
      );
  }
}

function MachineScreen(p: P) {
  const { data, ui } = p;
  const mp = data.machinePage;
  const md = data.machineDetail;
  const m = data.machines.find((x) => x.id === mp.machineId) ?? md.machine;
  const used = assignKeys([
    ...mp.sections.flatMap((s) =>
      s.blocks.flatMap((b) => (b.kind === 'button' ? [b.label] : [])),
    ),
    mp.stop,
    mp.saveBar.cancel,
    mp.saveBar.save,
  ]);
  const diskUsed = Math.round(((md.diskGb - md.diskFreeGb) / md.diskGb) * 100);
  return (
    <div className="c07-stack">
      <Frame
        id="c07-m-live"
        title={ui.sections.load}
        tone={m.overBudget ? 'problem' : MACHINE_TONE[m.state]}
        value={<Lamp tone={MACHINE_TONE[m.state]}>{ui.machineState[m.state]}</Lamp>}
        className="c07-gauges"
      >
        <div className="c07-gauges__grid">
          <MeterRow
            label={ui.facts.load}
            percent={m.load}
            marker={m.loadBudget}
            text={`${m.load}% · ${ui.facts.loadBudget} ${m.loadBudget}%`}
            tone={m.overBudget ? 'problem' : undefined}
          />
          <div className="c07-mrow">
            <span className="c07-mrow__label">{ui.facts.slots}</span>
            <Pips n={m.slotsUsed} max={m.slotsTotal} />
            <span className="c07-mrow__text">
              {ofText(m.slotsUsed, m.slotsTotal, ui.shell.of)}
            </span>
          </div>
          <MeterRow
            label={ui.facts.disk}
            percent={diskUsed}
            text={`${ui.facts.diskFree} ${md.diskFreeGb} GB`}
          />
          {m.overBudget ? <Lamp tone="problem">{ui.overBudget}</Lamp> : null}
        </div>
      </Frame>
      <nav className="c07-jump" aria-label={ui.shell.youAreHere}>
        {mp.sections.map((s, i) => (
          <a key={s.id} href={`#c07-ms-${s.id}`} data-nav>
            <sup aria-hidden="true">{i + 1}</sup>
            {s.title}
          </a>
        ))}
      </nav>
      <div className="c07-masonry">
        {mp.sections.map((s, i) => (
          <Frame
            key={s.id}
            id={`c07-ms-${s.id}`}
            n={i + 1}
            title={s.title}
            tone={s.id === 'remove' ? 'problem' : undefined}
          >
            {s.id === 'service' ? <p className="c07-dim">{mp.hint}</p> : null}
            {s.blocks.map((b, j) => (
              <BlockView key={`${s.id}-${j}`} b={b} used={used} />
            ))}
            {s.id === 'service' ? (
              <p>
                <Act label={mp.stop} used={used} />
              </p>
            ) : null}
          </Frame>
        ))}
      </div>
      <div className="c07-savebar">
        <Lamp tone="warn">{mp.saveBar.unsaved}</Lamp>
        <Act label={mp.saveBar.cancel} used={used} disabled />
        <Act label={mp.saveBar.save} used={used} primary disabled />
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------- pool

function PoolScreen(p: P) {
  const { data, ui, href } = p;
  const o = data.pool;
  const sum = data.summary;
  const nb = ui.shell.notBuilt;
  const waiting = o.tiles[2]!.value;
  const extra: Record<string, ReactNode> = {
    running: (
      <MeterRow
        label={ui.tiles.slotsBusy}
        percent={(sum.slotsBusy / sum.slotsTotal) * 100}
        text={ofText(sum.slotsBusy, sum.slotsTotal, ui.shell.of)}
      />
    ),
    queued: <Pips n={Number(waiting)} max={12} />,
    'no-runner': <Pips n={Number(o.tiles[3]!.value)} max={12} />,
  };
  const jobOf = (id: string): Job | undefined => data.jobs.find((j) => j.id === id);
  return (
    <div className="c07-pool">
      <Tiles
        className="c07-pool__tiles"
        tiles={o.tiles}
        href={href}
        notBuilt={nb}
        extra={extra}
      />
      <Frame
        id="c07-queue"
        n={1}
        head={o.queuePlan}
        tone="warn"
        className="c07-pool__queue"
        value={<Go item={o.queuePlan.link} href={href} notBuilt={nb} />}
      >
        {o.queuePlan.rows.length === 0 ? (
          <p>{o.queuePlan.empty}</p>
        ) : (
          <Tbl
            caption={o.queuePlan.caption}
            columns={o.queuePlan.columns}
            rowKey={(i) => o.queuePlan.rows[i]!.id}
            rowTone={(i) => (o.queuePlan.rows[i]!.needsYou ? 'warn' : undefined)}
            rows={o.queuePlan.rows.map((r) => [
              r.position,
              <span key="j" className="c07-cellstack">
                <code>{r.job}</code>
                <span className="c07-dim">
                  {r.repository} {r.runId}
                </span>
              </span>,
              <span key="w" className="c07-cellstack">
                <span>{r.why}</span>
                {r.needsYou ? <Lamp tone="warn">{r.needsYou}</Lamp> : null}
              </span>,
              r.start,
              r.place,
            ])}
          />
        )}
      </Frame>
      <Frame id="c07-running" n={2} head={o.running} className="c07-pool__running">
        {o.running.rows.length === 0 ? (
          <p>{o.running.empty}</p>
        ) : (
          <Tbl
            caption={o.running.caption}
            columns={o.running.columns}
            rowKey={(i) => o.running.rows[i]!.id}
            rows={o.running.rows.map((r) => {
              const j = jobOf(r.id);
              return [
                <Link key="l" to={href('jobs')} data-nav>
                  {r.job}
                </Link>,
                r.place,
                <span key="s" className="c07-cellstack">
                  <Lamp tone={r.tone}>{r.state}</Lamp>
                  {j && j.progress !== null ? (
                    <Meter
                      good
                      percent={j.progress}
                      name={r.job}
                      text={`${j.progress}%`}
                    />
                  ) : null}
                </span>,
                r.timer,
              ];
            })}
          />
        )}
      </Frame>
      <Frame id="c07-routing" n={3} head={o.routing} className="c07-pool__routing">
        {o.routing.rows.length === 0 ? (
          <p>{o.routing.empty}</p>
        ) : (
          <Tbl
            caption={o.routing.caption}
            columns={o.routing.columns}
            rowKey={(i) => o.routing.rows[i]!.label}
            rowTone={(i) =>
              o.routing.rows[i]!.runners === 'none yet' ? 'problem' : undefined
            }
            rows={o.routing.rows.map((r) => [
              <code key="c">{r.label}</code>,
              r.jobs,
              r.runners === 'none yet' ? (
                <Lamp key="n" tone="problem">
                  {r.runners}
                </Lamp>
              ) : (
                r.runners
              ),
            ])}
          />
        )}
      </Frame>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------- jobs

function JobsScreen(p: P) {
  const { data, ui } = p;
  const j = data.jobsList;
  const used = assignKeys([j.export]);
  const stateChips = j.stateChips.chips.filter((c) => c.id !== 'all');
  const total = stateChips.reduce((a, c) => a + (c.count ?? 0), 0) || 1;
  const segTone: Record<string, Tone> = { queued: 'warn', running: 'info', done: 'ok' };
  return (
    <div className="c07-stack">
      <Frame id="c07-jobs" n={1} head={j.section} value={j.countText}>
        <div className="c07-stackbar" role="img" aria-label={j.stateChips.label}>
          {stateChips.map((c) => (
            <span
              key={c.id}
              data-tone={segTone[c.id]}
              style={{ '--w': (c.count ?? 0) / total } as CSSProperties}
            >
              {c.count}
            </span>
          ))}
        </div>
        <ChipRow
          label={j.stateChips.label}
          chips={j.stateChips.chips}
          tones={{ queued: 'warn', running: 'info', done: 'ok' }}
        />
        <div className="c07-tools">
          <div role="group" aria-label={j.view.label} className="c07-seg">
            {j.view.options.map((o) => (
              <button key={o.id} type="button" aria-pressed={o.current}>
                {o.label}
              </button>
            ))}
          </div>
          <label className="c07-search">
            <span className="c07-dim">{j.search.label}</span>
            <input type="search" placeholder={j.search.placeholder} />
          </label>
        </div>
        <details className="c07-more" open>
          <summary>
            {j.filters.toggle}: {j.filters.summary.join(' · ')}
          </summary>
          <div className="c07-filters">
            {j.filters.fields.map((f) => (
              <label key={f.id} className="c07-field">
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
        {j.rows.length === 0 ? (
          <p>{ui.empty.jobs}</p>
        ) : (
          <Tbl
            caption={j.caption}
            columns={[...j.columns, { id: 'why', label: j.why }]}
            rowKey={(i) => j.rows[i]!.id}
            rowTone={(i) => (j.rows[i]!.tone === 'problem' ? 'problem' : undefined)}
            rows={j.rows.map((r) => [
              <span key="n" className="c07-cellstack">
                <code>{r.name}</code>
                <span className="c07-dim">
                  {r.repository} {r.runId}
                </span>
              </span>,
              <Lamp key="s" tone={r.tone}>
                {r.status}
              </Lamp>,
              r.machine,
              r.start,
              r.why ? (
                <details key="w" className="c07-why">
                  <summary>{j.why}</summary>
                  <span>{r.why}</span>
                </details>
              ) : (
                '—'
              ),
            ])}
          />
        )}
        <p className="c07-dim">{j.footer}</p>
      </Frame>
      <p className="c07-actions">
        <Act label={j.export} used={used} />
      </p>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------- pool setup

function RepositoriesScreen(p: P) {
  const { data, ui, href } = p;
  const r = data.repoSetup;
  const used = assignKeys([
    r.note.action,
    ...r.groups.flatMap((g) => (g.action ? [g.action.label] : [])),
    r.actionBar.add,
    r.actionBar.primary,
    r.switchPane.button,
  ]);
  const nb = ui.shell.notBuilt;
  const maxJobs = Math.max(1, ...data.repositories.map((x) => x.jobsToday));
  const groupTone: Record<string, Tone> = {
    'needs-you': 'warn',
    using: 'ok',
    'not-using': 'off',
  };
  const tileExtra: Record<string, ReactNode> = {};
  return (
    <div className="c07-repos">
      <Tiles
        className="c07-repos__tiles"
        tiles={r.tiles}
        href={href}
        notBuilt={nb}
        extra={tileExtra}
      />
      <p className="c07-note">
        <Lamp tone="info">{r.note.text}</Lamp>
        <Act label={r.note.action} used={used} />
      </p>
      <div className="c07-repos__groups">
        {r.groups.map((g, gi) =>
          g.rows.length === 0 && g.id === 'needs-you' ? null : (
            <Frame
              key={g.id}
              id={`c07-g-${g.id}`}
              n={gi + 1}
              head={g.section}
              tone={groupTone[g.id]}
              value={
                g.action ? (
                  <Act
                    label={g.action.label}
                    used={used}
                    disabled
                    title={g.action.locked ?? undefined}
                  />
                ) : undefined
              }
            >
              {g.rows.length === 0 ? (
                <p>{g.empty}</p>
              ) : (
                <ul className="c07-list">
                  {g.rows.map((row) => {
                    const repo = data.repositories.find((x) => x.fullName === row.name);
                    return (
                      <li key={row.id} className="c07-repo" data-tone={groupTone[g.id]}>
                        <label className="c07-toggle">
                          <input
                            type="checkbox"
                            disabled={row.locked !== null}
                            title={row.locked ?? undefined}
                          />
                          <span>
                            <b>{row.name}</b>
                          </span>
                        </label>
                        {row.aside ? (
                          <Lamp tone={g.id === 'not-using' ? 'off' : 'problem'}>
                            {row.aside}
                          </Lamp>
                        ) : null}
                        {repo ? (
                          <MeterRow
                            good
                            label={ui.columns.jobsToday}
                            percent={(repo.jobsToday / maxJobs) * 100}
                            text={String(repo.jobsToday)}
                          />
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              )}
            </Frame>
          ),
        )}
      </div>
      <div className="c07-savebar">
        <span>{r.actionBar.selected}</span>
        <Act label={r.actionBar.add} used={used} />
        <Act
          label={r.actionBar.primary}
          used={used}
          primary
          disabled
          title={r.actionBar.locked}
        />
      </div>
      <Frame id="c07-app" n={4} head={r.githubApp} className="c07-repos__app">
        <dl className="c07-facts">
          {r.githubApp.facts.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      </Frame>
      <Frame id="c07-switch" n={5} head={r.switchPane} className="c07-repos__switch">
        <p>{r.switchPane.text}</p>
        <p>
          <Act label={r.switchPane.button} used={used} />
        </p>
      </Frame>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------- suggestions

function SuggestionsScreen(p: P) {
  const { data } = p;
  const s = data.suggestions;
  const used = assignKeys([s.primary]);
  const top = Math.max(1, ...s.rows.map((r) => r.minutes));
  const level: Record<string, number> = { sure: 3, likely: 2, 'a guess': 1 };
  return (
    <div className="c07-stack">
      <div className="c07-tools">
        <div role="group" aria-label={s.views.label} className="c07-seg">
          {s.views.options.map((o) => (
            <button key={o.id} type="button" aria-pressed={o.current}>
              {o.label}
            </button>
          ))}
        </div>
        <ChipRow label={s.projects.label} chips={s.projects.chips} />
      </div>
      <Frame id="c07-sug" n={1} head={s.section}>
        {s.rows.length === 0 ? (
          <p>{s.empty}</p>
        ) : (
          <Tbl
            caption={s.caption}
            columns={s.columns}
            rowKey={(i) => s.rows[i]!.id}
            rows={s.rows.map((r) => [
              r.rank,
              <span key="c" className="c07-cellstack">
                <b>{r.title}</b>
                <span className="c07-dim">
                  {r.fixLabel} {r.fix}
                </span>
              </span>,
              <span key="u" className="c07-cellstack">
                <Pips n={level[r.sure] ?? 1} max={3} />
                <span>{r.sure}</span>
              </span>,
              <span key="v" className="c07-cellstack">
                <Meter
                  good
                  percent={(r.minutes / top) * 100}
                  name={r.title}
                  text={r.saves}
                />
                <span>{r.saves}</span>
              </span>,
              r.who,
            ])}
          />
        )}
      </Frame>
      <p className="c07-actions">
        <Act label={s.primary} used={used} primary />
      </p>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------- add a machine

function AddMachine(p: P) {
  const { data, ui, wizardHref, wizardState } = p;
  const w = data.wizard;
  const st: WizardState = w.states[wizardState];
  const ww = ui.wizardWords;
  const used = assignKeys([ui.actions.copy, st.primary, ...(st.stop ? [st.stop] : [])]);
  const keys = Object.keys(w.states) as (keyof typeof w.states)[];
  const running = st.id === 'running';
  const showCmd = st.current <= 1 || st.current === 3;
  const stTone: Record<WizardState['progress'][number]['status'], Tone> = {
    done: 'ok',
    active: 'info',
    later: 'off',
    failed: 'problem',
  };
  const stPct = { done: 100, active: 50, later: 0, failed: 100 } as const;
  return (
    <div className="c07-wiz" data-state={st.id}>
      <nav aria-label={ww.stateLabel} className="c07-seg c07-seg--links">
        {keys.map((k) => (
          <Link
            key={k}
            to={wizardHref(k)}
            aria-current={k === wizardState ? 'true' : undefined}
            data-nav
          >
            {w.states[k].label}
          </Link>
        ))}
      </nav>
      <Frame id="c07-steps" n={1} title={ww.steps} className="c07-wiz__steps">
        <ol className="c07-rail">
          {w.steps.map((s, i) => {
            const tone: Tone =
              i < st.current
                ? 'ok'
                : i === st.current
                  ? st.id === 'failed'
                    ? 'problem'
                    : 'info'
                  : 'off';
            return (
              <li
                key={s.id}
                aria-current={i === st.current ? 'step' : undefined}
                data-tone={tone}
                data-later={i > st.current || undefined}
              >
                <span className="c07-rail__n" aria-hidden="true">
                  {i < st.current ? '✓' : i + 1}
                </span>
                <b>{s.name}</b>
                <span className="c07-dim">{s.line}</span>
              </li>
            );
          })}
        </ol>
      </Frame>
      {showCmd ? (
        <Frame id="c07-cmd" n={2} title={ww.command} className="c07-wiz__cmd">
          <div className="c07-tools">
            <fieldset className="c07-choice c07-choice--row" disabled={running}>
              <legend>{ww.system}</legend>
              {w.systems.map((s, i) => (
                <label key={s.id}>
                  <input type="radio" name="c07-system" defaultChecked={i === 0} />
                  <span>{s.label}</span>
                </label>
              ))}
            </fieldset>
            <fieldset className="c07-choice c07-choice--row" disabled={running}>
              <legend>{ww.how}</legend>
              {w.methods.map((m, i) => (
                <label key={m.id}>
                  <input type="radio" name="c07-how" defaultChecked={i === 0} />
                  <span>{m.label}</span>
                </label>
              ))}
            </fieldset>
          </div>
          <pre className="c07-term">
            <span aria-hidden="true">$ </span>
            {w.joinCommand.linux}
          </pre>
          <p>
            {ww.oneTimeCode}: <code className="c07-code">{w.oneTimeCode}</code>{' '}
            <span className="c07-dim">{w.codeLine}</span>
          </p>
          <p>
            <Act label={ui.actions.copy} used={used} />
          </p>
        </Frame>
      ) : null}
      <Frame
        id="c07-live"
        n={3}
        title={ww.live}
        className="c07-wiz__live"
        tone={st.id === 'failed' ? 'problem' : st.id === 'done' ? 'ok' : 'info'}
        value={
          <Lamp tone={st.id === 'failed' ? 'problem' : st.id === 'done' ? 'ok' : 'info'}>
            {st.label}
          </Lamp>
        }
      >
        <p className="c07-big">{st.line}</p>
        <ol className="c07-progress">
          {st.progress.map((q) => (
            <li key={q.name} data-tone={stTone[q.status]} data-status={q.status}>
              <Lamp tone={stTone[q.status]}>{q.name}</Lamp>
              <Meter percent={stPct[q.status]} name={q.name} text={q.status} />
              <span className="c07-dim">{q.status}</span>
            </li>
          ))}
        </ol>
        <p className="c07-actions">
          <Act
            label={st.primary}
            used={used}
            primary
            disabled={running}
            busy={running}
            title={running ? ui.busy.joining : undefined}
          />
          {st.stop ? <Act label={st.stop} used={used} danger /> : null}
        </p>
      </Frame>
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
