// Zen screens, part one: overview, machines, machine, pool, jobs. Words come from `data` and `ui` only.
import { useMemo, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import type { Block, JobState, Machine, Timeline, TimelineSpan } from '../../data.ts';
import type { LayoutProps } from '../../screens.ts';
import { PartsLive, PoolTree, StepBoard } from '../../parts/index.ts';
import { stepModel } from '../../steps.ts';
import {
  BreakOut,
  Echo,
  Facts,
  Fold,
  Folded,
  GLYPH,
  Go,
  LineMeter,
  List,
  PageHead,
  PageIndex,
  Pairs,
  PairsLine,
  SeeAllButton,
  SeeAllContext,
  budgetTint,
  tintOfTone,
  useChoice,
  useSeeAll,
  type Tint,
} from './kit.tsx';

type P = LayoutProps;

const machineOf = (data: P['data'], id: string): Machine | undefined =>
  data.machines.find((m) => m.id === id);

/** The glyph, colour and word of a machine in a list that filters for attention. */
function machineMark(
  m: Machine,
  ui: P['ui'],
): { glyph: string; tint: Tint; word: string } {
  if (m.overBudget) return { glyph: GLYPH.problem, tint: 'problem', word: ui.overBudget };
  if (m.state === 'offline')
    return { glyph: GLYPH.offline, tint: 'waiting', word: ui.machineState.offline };
  if (m.state === 'drained')
    return { glyph: GLYPH.drained, tint: undefined, word: ui.machineState.drained };
  if (m.state === 'busy')
    return { glyph: GLYPH.running, tint: undefined, word: ui.machineState.busy };
  return { glyph: GLYPH.done, tint: undefined, word: ui.machineState.online };
}

const needsAttention = (m: Machine) =>
  m.overBudget || m.state === 'offline' || m.state === 'drained';

// ---------------------------------------------------------------------------------------------- the chart

const pct = (minute: number, t: Timeline) =>
  `${Math.max(0, Math.min(100, (minute / t.windowMinutes) * 100)).toFixed(2)}%`;

function chartTint(state: string): Tint {
  if (state === 'failed' || state === 'timer_ran_out') return 'problem';
  if (state === 'no_runner_fits') return 'waiting';
  return undefined;
}

function Span({ s, t }: { s: TimelineSpan; t: Timeline }) {
  const end = s.end ?? (s.kind === 'running' ? t.nowMinute : t.windowMinutes);
  return (
    <span
      className="zspan"
      data-kind={s.kind}
      data-tint={chartTint(s.state)}
      title={s.label}
      style={
        {
          '--from': pct(s.start, t),
          '--len': pct(Math.max(end - s.start, 2), t),
        } as React.CSSProperties
      }
    >
      <span aria-hidden="true">{s.glyph}</span> {s.label}
    </span>
  );
}

function Chart({ t, seeAll }: { t: Timeline; seeAll: string }) {
  const [table, setTable] = useChoice<'chart' | 'table'>('zen.chart', 'chart', [
    'chart',
    'table',
  ]);
  return (
    <>
      <BreakOut>
        <div className="zchart" role="img" aria-label={t.label}>
          <div className="zchart__axis">
            {t.ticks.map((x) => (
              <span
                key={x.minute}
                style={{ '--at': pct(x.minute, t) } as React.CSSProperties}
              >
                {x.label}
              </span>
            ))}
            <span
              className="zchart__now"
              style={{ '--at': pct(t.nowMinute, t) } as React.CSSProperties}
            >
              {t.nowLabel}
            </span>
          </div>
          {t.machines.map((m) => (
            <div key={m.machineId} className="zchart__machine">
              <h3>{m.name}</h3>
              {[...m.slots, m.waiting].map((slot) => (
                <div key={slot.id} className="zchart__row">
                  <span className="zchart__label">{slot.label}</span>
                  <span className="zchart__track">
                    {slot.spans.map((s) => (
                      <Span key={s.id} s={s} t={t} />
                    ))}
                  </span>
                </div>
              ))}
            </div>
          ))}
        </div>
      </BreakOut>
      <p className="zlegend">
        {t.legendTitle}:{' '}
        {t.legend.map((l) => (
          <span key={l.state}>
            <span aria-hidden="true">{l.glyph}</span> {l.word}{' '}
          </span>
        ))}
      </p>
      <p className="zlegend">{t.hint}</p>
      <p>
        <button
          type="button"
          className="ztext"
          aria-pressed={table === 'table'}
          onClick={() => setTable(table === 'table' ? 'chart' : 'table')}
        >
          {t.showAsTable}
        </button>
      </p>
      {table === 'table' ? (
        <List
          caption={t.label}
          seeAll={seeAll}
          columns={[
            { id: 'slot', label: t.columns[0]!.label, cell: (r) => r.slot },
            { id: 'job', label: t.columns[1]!.label, cell: (r) => r.job },
            { id: 'state', label: t.columns[2]!.label, cell: (r) => r.state },
            { id: 'start', label: t.columns[3]!.label, cell: (r) => r.start },
            { id: 'end', label: t.columns[4]!.label, cell: (r) => r.end },
          ]}
          rows={t.rows}
          rowKey={(r) => r.id}
        />
      ) : null}
    </>
  );
}

// ---------------------------------------------------------------------------------------------- overview

export function Overview(p: P) {
  const { data, ui, href, nav } = p;
  const o = data.overview;
  const [all, toggle] = useSeeAll('overview');
  const [fullMachines, setFullMachines] = useState(false);
  const hasWork = data.jobs.some((j) =>
    ['queued', 'reserved', 'starting', 'running'].includes(j.state),
  );
  const needs = data.needsYou;
  const findings = data.findings;
  const worst = findings.some((f) => f.severity === 'problem');
  const attention = data.machines.filter(needsAttention);
  const shownMachines = all || fullMachines ? data.machines : attention;
  const machineOpen = attention.length > 0;
  const cards = new Map(o.machines.cards.map((c) => [c.machineId, c]));
  const calm = needs.length === 0 && findings.length === 0;
  return (
    <SeeAllContext.Provider value={all}>
      <PageHead
        title={data.pages.overview.title}
        lead={calm ? ui.empty.needsYou : data.pages.overview.lead}
        lede={calm}
        actions={<SeeAllButton on={all} toggle={toggle} word={ui.actions.seeAll} />}
      />
      {calm ? null : (
        <Fold
          id="zen-needs"
          glyph={GLYPH.waiting}
          tint="waiting"
          title={ui.sections.needsYou}
          count={needs.length}
          open
          hair="waiting"
        >
          <ol className="zneeds">
            {needs.map((n, i) => (
              <li key={n.id}>
                <span className="zneeds__n" aria-hidden="true">
                  {i + 1}
                </span>
                <p className="zneeds__t">{n.text}</p>
                <Link className="zgo" to={href(n.screen)}>
                  {n.action} <span aria-hidden="true">›</span>
                </Link>
              </li>
            ))}
          </ol>
          {findings.length > 0 ? (
            <Fold
              id="zen-doctor"
              level={3}
              glyph={worst ? GLYPH.problem : GLYPH.note}
              tint={worst ? 'problem' : undefined}
              title={ui.sections.doctor}
              count={findings.length}
            >
              <ul className="zfind">
                {findings.map((f) => (
                  <li key={f.id}>
                    <span
                      aria-hidden="true"
                      data-tint={
                        f.severity === 'problem'
                          ? 'problem'
                          : f.severity === 'needs-you'
                            ? 'waiting'
                            : undefined
                      }
                    >
                      {f.severity === 'problem'
                        ? GLYPH.problem
                        : f.severity === 'needs-you'
                          ? GLYPH.waiting
                          : GLYPH.note}
                    </span>{' '}
                    <b>{ui.severity[f.severity]}</b> {f.title}
                    <br />
                    <span className="zdim">{f.text}</span>
                  </li>
                ))}
              </ul>
            </Fold>
          ) : null}
        </Fold>
      )}
      <div className="zpairs-block">
        <Pairs tiles={o.countTiles} href={href} />
        <Pairs tiles={o.savingsTiles} href={href} />
      </div>
      <Fold
        id="zen-board"
        glyph={hasWork ? GLYPH.waiting : GLYPH.empty}
        title={ui.steps.title}
        open={hasWork}
      >
        <BreakOut>
          <StepBoard env={p} scope="overview" bare id="zen-board-overview" />
        </BreakOut>
      </Fold>
      <Fold
        id="zen-machines"
        glyph={
          data.machines.some((m) => m.overBudget)
            ? GLYPH.problem
            : machineOpen
              ? GLYPH.offline
              : GLYPH.done
        }
        tint={data.machines.some((m) => m.overBudget) ? 'problem' : undefined}
        title={o.machines.title}
        count={data.machines.length}
        open={machineOpen}
        hair={data.machines.some((m) => m.overBudget) ? 'problem' : undefined}
      >
        {o.machines.cards.length === 0 ? (
          <p>
            {o.machines.empty} <Go item={o.machines.addLink} href={href} />
          </p>
        ) : (
          <>
            <ul className="zrows">
              {shownMachines.map((m) => {
                const mk = machineMark(m, ui);
                const c = cards.get(m.id);
                return (
                  <li key={m.id}>
                    <p className="zrow">
                      <span aria-hidden="true" data-tint={mk.tint}>
                        {mk.glyph}
                      </span>{' '}
                      <Link to={href('machine')}>{m.name}</Link>{' '}
                      <span className={mk.tint ? '' : 'zdim'} data-tint={mk.tint}>
                        {mk.word}
                      </span>
                    </p>
                    {m.overBudget && c ? (
                      <p className="zrow zrow--meters">
                        <LineMeter
                          meter={c.cpu}
                          tone={budgetTint(c.cpu.percent, m.loadBudget)}
                        />
                        <LineMeter
                          meter={c.memory}
                          tone={budgetTint(c.memory.percent, m.loadBudget)}
                        />
                      </p>
                    ) : null}
                  </li>
                );
              })}
            </ul>
            <Folded
              n={data.machines.length - shownMachines.length}
              seeAll={ui.actions.seeAll}
              onSeeAll={() => setFullMachines(true)}
            />
            <p className="zacts">
              <Go item={o.machines.addLink} href={href} />
            </p>
          </>
        )}
        <Echo cli={o.machines.cli} copy={ui.actions.copy} />
      </Fold>
      <Fold id="zen-best" glyph={GLYPH.note} title={o.bestNext.title} open>
        <p className="zlede">{o.bestNext.line}</p>
        <p className="zdim">{o.bestNext.saves}</p>
        <p className="zacts">
          <Go item={o.bestNext.link} href={href} />
        </p>
      </Fold>
      <Fold
        id="zen-next"
        glyph={o.nextToStart.rows.length > 0 ? GLYPH.waiting : GLYPH.empty}
        title={o.nextToStart.title}
        count={o.nextToStart.rows.length || undefined}
      >
        {o.nextToStart.rows.length === 0 ? (
          <p>{o.nextToStart.empty}</p>
        ) : (
          <ul className="zrows">
            {o.nextToStart.rows.map((r) => (
              <li key={r.id}>
                <p className="zrow">
                  <span aria-hidden="true">{GLYPH.waiting}</span> <b>{r.job}</b>{' '}
                  <span className="zdim">
                    {r.status} · {r.when}
                  </span>
                </p>
              </li>
            ))}
          </ul>
        )}
        <p className="zacts">
          <Go item={o.nextToStart.link} href={href} />
        </p>
      </Fold>
      <Fold
        id="zen-routing"
        title={o.routing.title}
        count={o.routing.labels.length || undefined}
      >
        {o.routing.labels.length === 0 ? (
          <p>{o.routing.empty}</p>
        ) : (
          <ul className="zwords">
            {o.routing.labels.map((l) => (
              <li key={l}>
                <code>{l}</code>
              </li>
            ))}
          </ul>
        )}
        <p className="zacts">
          <Go item={o.routing.link} href={href} />
        </p>
      </Fold>
      <Fold id="zen-time" title={o.timeline.section.title}>
        <Chart t={o.timeline} seeAll={ui.actions.seeAll} />
      </Fold>
      <span hidden>{nav.area.id}</span>
    </SeeAllContext.Provider>
  );
}

// ---------------------------------------------------------------------------------------------- setup > machines

export function Machines(p: P) {
  const { data, ui, href } = p;
  const m = data.machinesList;
  const [q, setQ] = useState('');
  const [chip, setChip] = useState('all');
  const colLabel = (id: string) => m.columns.find((c) => c.id === id)?.label ?? '';
  const raw = (id: string) => machineOf(data, id);
  const matches = (id: string) => {
    const s = raw(id)?.state;
    if (chip === 'active') return s === 'online' || s === 'busy';
    if (chip === 'drained') return s === 'drained';
    if (chip === 'draining') return false;
    return true;
  };
  const rows = m.rows.filter(
    (r) => matches(r.id) && r.name.toLowerCase().includes(q.trim().toLowerCase()),
  );
  const chips = [
    { id: 'all', label: ui.filters.all, count: m.rows.length },
    ...m.chips.chips,
  ];
  return (
    <>
      <PageHead
        title={data.pages.machines.title}
        lead={data.pages.machines.lead}
        actions={
          m.primary.screen ? (
            <Link className="zbtn zbtn--primary" to={href(m.primary.screen)}>
              {m.primary.label}
            </Link>
          ) : null
        }
      />
      <div className="zsearch">
        <span aria-hidden="true">/</span>
        <input
          type="search"
          value={q}
          aria-label={m.search}
          placeholder={m.search}
          onChange={(e) => setQ(e.target.value)}
        />
      </div>
      <ul className="zchips" aria-label={m.chips.label}>
        {chips.map((c) => (
          <li key={c.id}>
            <button
              type="button"
              aria-pressed={chip === c.id}
              onClick={() => setChip(c.id)}
            >
              {chip === c.id ? <span aria-hidden="true">› </span> : null}
              {c.label} {c.count}
            </button>
          </li>
        ))}
      </ul>
      <h2 className="zplain">
        {m.section.title} <span className="zdim">{rows.length}</span>
      </h2>
      {rows.length === 0 ? (
        <>
          <p className="zlede">{m.empty}</p>
          {m.primary.screen ? (
            <Link className="zbtn zbtn--primary" to={href(m.primary.screen)}>
              {m.primary.label}
            </Link>
          ) : null}
        </>
      ) : (
        <ul className="zblocks">
          {rows.map((r) => {
            const mk = raw(r.id) ? machineMark(raw(r.id)!, ui) : null;
            const state = raw(r.id)?.state;
            const glyph =
              state === 'offline'
                ? GLYPH.offline
                : state === 'drained'
                  ? GLYPH.drained
                  : state === 'busy'
                    ? GLYPH.running
                    : GLYPH.done;
            return (
              <li key={r.id} className="zblock">
                <p className="zblock__1">
                  <Link to={href('machine')}>
                    <b>{r.name}</b>
                  </Link>
                  <span className="zdim">{r.system}</span>
                  <span className="zblock__state">
                    <span aria-hidden="true">{glyph}</span> {r.state}
                  </span>
                </p>
                <p className="zblock__2">
                  <span className="zdim">{colLabel('pool')}</span>
                  <LineMeter meter={r.poolCpu} />
                  <LineMeter meter={r.poolMemory} />
                </p>
                <p className="zblock__3">
                  <span>
                    <span className="zdim">{colLabel('budget')}</span> {r.budget}
                  </span>
                  <Go item={r.action} href={href} query="?open=pool-size" />
                </p>
                <span hidden>{mk?.word}</span>
              </li>
            );
          })}
        </ul>
      )}
      <div className="zcount">
        <Echo cli={data.pages.machines.cli} copy={ui.actions.copy} />
        <span className="zdim">{m.countText}</span>
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------------------------- setup > one machine

function BlockView({
  b,
  k,
  dirty,
  ui,
  extra,
}: {
  b: Block;
  k: string;
  dirty: () => void;
  ui: P['ui'];
  extra?: ReactNode;
}) {
  switch (b.kind) {
    case 'facts':
      return <Facts rows={b.rows} />;
    case 'text':
      return <p className={b.muted ? 'zdim' : undefined}>{b.text}</p>;
    case 'tiles':
      return (
        <PairsLine
          items={b.tiles.map(
            (t) => [t.label, `${t.value}${t.unit ? ` ${t.unit}` : ''}`] as const,
          )}
        />
      );
    case 'table':
      return (
        <List
          caption={b.caption}
          seeAll={ui.actions.seeAll}
          columns={b.columns.map((c, i) => ({
            id: c.id,
            label: c.label,
            cell: (r: readonly string[]) => r[i],
          }))}
          rows={b.rows}
          rowKey={(r) => r.join('|')}
        />
      );
    case 'choice':
      return (
        <fieldset className="zset">
          <legend>{b.label}</legend>
          {b.options.map((o) => (
            <label key={o.label} className="zopt">
              <input
                type="radio"
                name={`${k}-${b.label}`}
                defaultChecked={o.selected}
                onChange={dirty}
              />
              <span>
                {o.label}
                {o.help ? <small className="zdim"> {o.help}</small> : null}
              </span>
            </label>
          ))}
        </fieldset>
      );
    case 'field':
      return (
        <div className="zfield">
          <label>
            <span>{b.label}</span>
            <span className="zfield__in">
              <input
                type="text"
                inputMode="decimal"
                defaultValue={b.value}
                size={5}
                onChange={dirty}
              />
              {b.unit ? <span>{b.unit}</span> : null}
            </span>
          </label>
          {b.help ? <small className="zdim">{b.help}</small> : null}
          {extra}
        </div>
      );
    case 'switch':
      return (
        <fieldset className="zset zset--line">
          <legend>{b.label}</legend>
          <label className="zopt">
            <input
              type="radio"
              name={`${k}-${b.label}`}
              defaultChecked={b.on}
              onChange={dirty}
            />
            <span>{ui.poolOn}</span>
          </label>
          <span aria-hidden="true">·</span>
          <label className="zopt">
            <input
              type="radio"
              name={`${k}-${b.label}`}
              defaultChecked={!b.on}
              onChange={dirty}
            />
            <span>{ui.poolOff}</span>
          </label>
          <small className="zdim">{b.text}</small>
        </fieldset>
      );
    case 'check':
      return (
        <label className="zopt zopt--check">
          <input type="checkbox" defaultChecked={b.checked} onChange={dirty} />
          <span>
            {b.label}
            {b.help ? <small className="zdim"> {b.help}</small> : null}
          </span>
        </label>
      );
    case 'button':
      return (
        <p>
          <button type="button" className="zbtn" data-danger={b.danger}>
            {b.label}
          </button>
        </p>
      );
  }
}

export function MachineScreen(p: P) {
  const { data, ui } = p;
  const mp = data.machinePage;
  const [q] = useSearchParams();
  const arrive = q.get('open') ?? 'facts';
  const [isDirty, setDirty] = useState(false);
  const [gen, setGen] = useState(0);
  const row = data.machinesList.rows.find((r) => r.id === mp.machineId);
  const items = mp.sections.map((s, i) => ({
    id: `zen-m-${s.id}`,
    title: `${i + 1} ${s.title}`,
    glyph: GLYPH.empty,
  }));
  return (
    <>
      <PageHead
        title={data.pages.machine.title}
        lead={mp.hint}
        actions={
          <button type="button" className="zbtn">
            {mp.stop}
          </button>
        }
      />
      <PageIndex items={items} label={data.nav.areas[1]?.label ?? ''} />
      {mp.sections.map((s, i) => {
        const table = s.blocks.find((b) => b.kind === 'table');
        const remove = s.id === 'remove';
        return (
          <Fold
            key={`${s.id}-${gen}`}
            id={`zen-m-${s.id}`}
            title={`${i + 1} ${s.title}`}
            count={table && table.kind === 'table' ? table.rows.length : undefined}
            open={arrive === s.id}
            hair={remove ? 'problem' : undefined}
            remember={`machine.${mp.machineId}`}
          >
            <div className="zstack">
              {s.blocks.map((b, j) => (
                <BlockView
                  key={`${s.id}-${j}`}
                  b={b}
                  k={`${s.id}-${j}`}
                  ui={ui}
                  dirty={() => setDirty(true)}
                  extra={
                    s.id === 'pool-size' && b.kind === 'field' && row ? (
                      j === s.blocks.length - 2 ? (
                        <LineMeter meter={row.poolMemory} label={false} />
                      ) : (
                        <LineMeter meter={row.poolCpu} label={false} />
                      )
                    ) : undefined
                  }
                />
              ))}
            </div>
          </Fold>
        );
      })}
      {isDirty ? (
        <div className="zbar" role="region" aria-label={mp.saveBar.unsaved}>
          <span className="zbar__dot" aria-hidden="true">
            ●
          </span>
          <span className="zbar__t">{mp.saveBar.unsaved}</span>
          <button
            type="button"
            className="ztext"
            onClick={() => {
              setDirty(false);
              setGen((g) => g + 1);
            }}
          >
            {mp.saveBar.cancel}
          </button>
          <button
            type="button"
            className="zbtn zbtn--primary"
            onClick={() => setDirty(false)}
          >
            {mp.saveBar.save}
          </button>
        </div>
      ) : null}
    </>
  );
}

// ---------------------------------------------------------------------------------------------- pool

export function PoolScreen(p: P) {
  const { data, ui, href } = p;
  const o = data.pool;
  const [all, toggle] = useSeeAll('pool');
  const [view, setView] = useChoice<'tree' | 'board'>('zen.poolview', 'tree', [
    'tree',
    'board',
  ]);
  const [fullMachines, setFullMachines] = useState(false);
  const [fullLabels, setFullLabels] = useState(false);
  const live = o.machines.rows.map((r) => ({ r, m: machineOf(data, r.id) }));
  const attention = live.filter(({ m }) => (m ? needsAttention(m) : false));
  const shownMachines = all || fullMachines ? live : attention;
  const loose = o.routing.rows.filter((r) => /none/i.test(r.runners));
  const shownLabels = all || fullLabels ? o.routing.rows : loose;
  const queueNeeds = o.queuePlan.rows.some((r) => r.needsYou);
  const anyOver = data.machines.some((m) => m.overBudget);
  return (
    <SeeAllContext.Provider value={all}>
      <PageHead
        title={data.pages.pool.title}
        lead={data.pages.pool.lead}
        actions={<SeeAllButton on={all} toggle={toggle} word={ui.actions.seeAll} />}
      />
      <Pairs tiles={o.tiles} href={href} />
      <PartsLive env={p}>
        <section className="zmap" aria-labelledby="zen-map-h">
          <h2 id="zen-map-h" className="zplain zplain--line">
            {ui.graph.title}
          </h2>
          <div className="zviews" role="group" aria-label={ui.graph.view.label}>
            <span className="zdim">{ui.graph.view.label}</span>
            <button
              type="button"
              aria-pressed={view === 'tree'}
              onClick={() => setView('tree')}
            >
              {view === 'tree' ? <span aria-hidden="true">› </span> : null}
              {ui.graph.view.tree}
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              aria-pressed={view === 'board'}
              onClick={() => setView('board')}
            >
              {view === 'board' ? <span aria-hidden="true">› </span> : null}
              {ui.steps.view.board}
            </button>
          </div>
          <BreakOut>
            {view === 'tree' ? (
              <PoolTree env={p} id="zen-tree" />
            ) : (
              <StepBoard env={p} scope="overview" id="zen-board-pool" />
            )}
          </BreakOut>
        </section>
        <Fold
          id="zen-queue"
          glyph={GLYPH.waiting}
          tint={queueNeeds ? 'waiting' : undefined}
          title={o.queuePlan.title}
          count={o.queuePlan.rows.length || undefined}
          open={queueNeeds}
          hair={queueNeeds ? 'waiting' : undefined}
        >
          {o.queuePlan.rows.length === 0 ? (
            <p>{o.queuePlan.empty}</p>
          ) : (
            <List
              caption={o.queuePlan.caption}
              seeAll={ui.actions.seeAll}
              limit={Infinity}
              columns={[
                {
                  id: 'n',
                  label: o.queuePlan.columns[0]!.label,
                  cell: (r) => r.position,
                },
                {
                  id: 'job',
                  label: o.queuePlan.columns[1]!.label,
                  cell: (r) => (
                    <>
                      <b>{r.job}</b>{' '}
                      <span className="zdim">
                        {r.repository} {r.runId}
                      </span>
                    </>
                  ),
                },
                { id: 'why', label: o.queuePlan.columns[2]!.label, cell: (r) => r.why },
                {
                  id: 'start',
                  label: o.queuePlan.columns[3]!.label,
                  cell: (r) =>
                    r.needsYou ? (
                      <span data-tint="waiting">
                        <span aria-hidden="true">{GLYPH.waiting}</span> {r.needsYou}
                      </span>
                    ) : (
                      r.start
                    ),
                },
                {
                  id: 'place',
                  label: o.queuePlan.columns[4]!.label,
                  cell: (r) => r.place,
                },
              ]}
              rows={o.queuePlan.rows}
              rowKey={(r) => r.id}
              rowTint={(r) => (r.needsYou ? 'waiting' : undefined)}
            />
          )}
          <p className="zacts">
            <Go item={o.queuePlan.link} href={href} />
          </p>
          <Echo cli={o.queuePlan.cli} copy={ui.actions.copy} />
        </Fold>
        <Fold
          id="zen-running"
          glyph={GLYPH.running}
          title={o.running.title}
          count={o.running.rows.length || undefined}
        >
          {o.running.rows.length === 0 ? (
            <p>{o.running.empty}</p>
          ) : (
            <List
              caption={o.running.caption}
              seeAll={ui.actions.seeAll}
              columns={[
                {
                  id: 'job',
                  label: o.running.columns[0]!.label,
                  cell: (r) => <Link to={href('jobs')}>{r.job}</Link>,
                },
                { id: 'place', label: o.running.columns[1]!.label, cell: (r) => r.place },
                {
                  id: 'state',
                  label: o.running.columns[2]!.label,
                  cell: (r) => (
                    <>
                      <span aria-hidden="true">
                        {r.state === ui.jobState.starting
                          ? GLYPH.starting
                          : GLYPH.running}
                      </span>{' '}
                      {r.state}
                    </>
                  ),
                },
                { id: 'timer', label: o.running.columns[3]!.label, cell: (r) => r.timer },
              ]}
              rows={o.running.rows}
              rowKey={(r) => r.id}
            />
          )}
          <Echo cli={o.running.cli} copy={ui.actions.copy} />
        </Fold>
        <Fold
          id="zen-live-machines"
          glyph={
            anyOver ? GLYPH.problem : attention.length > 0 ? GLYPH.offline : GLYPH.done
          }
          tint={anyOver ? 'problem' : undefined}
          title={o.machines.title}
          count={live.length}
          open={attention.length > 0}
          hair={anyOver ? 'problem' : undefined}
        >
          <ul className="zrows">
            {shownMachines.map(({ r, m }) => {
              const mk = m ? machineMark(m, ui) : null;
              return (
                <li key={r.id}>
                  <p className="zrow zrow--cols">
                    <span>
                      <span aria-hidden="true" data-tint={mk?.tint}>
                        {mk?.glyph}
                      </span>{' '}
                      <Link to={href('machine')}>{r.name}</Link>
                    </span>
                    <span>
                      {r.state} <span className="zdim">{r.slots}</span>
                    </span>
                    {m && needsAttention(m) && r.why ? (
                      <span className="zdim zrow__why">{r.why}</span>
                    ) : null}
                  </p>
                </li>
              );
            })}
          </ul>
          <Folded
            n={live.length - shownMachines.length}
            seeAll={ui.actions.seeAll}
            onSeeAll={() => setFullMachines(true)}
          />
          <Echo cli={o.machines.cli} copy={ui.actions.copy} />
        </Fold>
        <Fold
          id="zen-labels"
          glyph={loose.length > 0 ? GLYPH.waiting : GLYPH.empty}
          tint={loose.length > 0 ? 'waiting' : undefined}
          title={o.routing.title}
          count={o.routing.rows.length || undefined}
          open={loose.length > 0}
          hair={loose.length > 0 ? 'waiting' : undefined}
        >
          {o.routing.rows.length === 0 ? (
            <p>{o.routing.empty}</p>
          ) : (
            <>
              <ul className="zrows">
                {shownLabels.map((r) => (
                  <li key={r.label}>
                    <p className="zrow zrow--cols">
                      <code>{r.label}</code>
                      <span>{r.jobs}</span>
                      <span
                        className={/none/i.test(r.runners) ? '' : 'zdim'}
                        data-tint={/none/i.test(r.runners) ? 'waiting' : undefined}
                      >
                        {r.runners}
                      </span>
                    </p>
                  </li>
                ))}
              </ul>
              <Folded
                n={o.routing.rows.length - shownLabels.length}
                seeAll={ui.actions.seeAll}
                onSeeAll={() => setFullLabels(true)}
              />
            </>
          )}
          <Echo cli={o.routing.cli} copy={ui.actions.copy} />
        </Fold>
      </PartsLive>
    </SeeAllContext.Provider>
  );
}

// ---------------------------------------------------------------------------------------------- pool > jobs

const GROUPS: { id: string; states: readonly JobState[]; glyph: string }[] = [
  { id: 'queued', states: ['queued', 'reserved'], glyph: GLYPH.waiting },
  { id: 'running', states: ['running'], glyph: GLYPH.running },
  { id: 'starting', states: ['starting'], glyph: GLYPH.starting },
  { id: 'failed', states: ['failed'], glyph: GLYPH.problem },
  { id: 'timed_out', states: ['timed_out'], glyph: GLYPH.problem },
  { id: 'lost', states: ['lost'], glyph: GLYPH.lost },
  { id: 'cancelled', states: ['cancelled'], glyph: GLYPH.cancelled },
  { id: 'succeeded', states: ['succeeded'], glyph: GLYPH.done },
];

const CHIP_STATES: Record<string, readonly JobState[] | null> = {
  all: null,
  queued: ['queued', 'reserved'],
  running: ['running', 'starting'],
  done: ['succeeded', 'failed', 'timed_out', 'lost', 'cancelled'],
};

export function Jobs(p: P) {
  const { data, ui, href } = p;
  const j = data.jobsList;
  const [all, toggle] = useSeeAll('jobs');
  const [chip, setChip] = useState('all');
  const [q, setQ] = useState('');
  const model = useMemo(() => stepModel(data.graph, data), [data]);
  const byId = new Map(data.jobs.map((x) => [x.id, x]));
  const flat = chip !== 'all' || q.trim() !== '';
  const allowed = CHIP_STATES[chip] ?? null;
  const rows = j.rows.filter(
    (r) =>
      (!allowed || allowed.includes(r.state)) &&
      `${r.name} ${r.repository} ${r.runId}`
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
  );
  const runView = j.view.options.find((o) => o.id === 'runs');
  const colLabel = (id: string) => j.columns.find((c) => c.id === id)?.label ?? '';
  const needs = (id: string) => byId.get(id)?.waitReason === 'no_runner_with_labels';
  const rowGlyph = (s: JobState) => GROUPS.find((g) => g.states.includes(s))?.glyph ?? '';
  const jobRow = (r: (typeof rows)[number]) => {
    const home = model.homes.get(r.id);
    const nm = needs(r.id);
    const bad = r.state === 'failed' || r.state === 'timed_out' || r.state === 'lost';
    return (
      <>
        <b>{r.name}</b>
        <span className="zdim">
          {home ? (
            <Link to={`${href('run')}?run=${home.run}`}>
              {r.repository} {r.runId}
            </Link>
          ) : (
            `${r.repository} ${r.runId}`
          )}
        </span>
        <span>
          {nm ? <span data-tint="waiting">{ui.severity['needs-you']}</span> : r.start}
        </span>
        <span className="zdim">{r.machine}</span>
        {r.why ? (
          <span className="zrowwhy zdim" data-tint={bad ? 'problem' : undefined}>
            {r.why}
          </span>
        ) : null}
      </>
    );
  };
  const jobList = (list: typeof rows, id: string) => (
    <JobList
      key={id}
      rows={list}
      jobRow={jobRow}
      rowGlyph={rowGlyph}
      needs={needs}
      seeAll={ui.actions.seeAll}
    />
  );
  return (
    <SeeAllContext.Provider value={all}>
      <PageHead
        title={data.pages.jobs.title}
        lead={data.pages.jobs.lead}
        actions={<SeeAllButton on={all} toggle={toggle} word={ui.actions.seeAll} />}
      />
      <ul className="zchips" aria-label={j.stateChips.label}>
        {j.stateChips.chips.map((c) => (
          <li key={c.id}>
            <button
              type="button"
              aria-pressed={chip === c.id}
              onClick={() => setChip(c.id)}
            >
              {chip === c.id ? <span aria-hidden="true">› </span> : null}
              {c.label} {c.count}
            </button>
          </li>
        ))}
        {runView && runView.id ? (
          <li>
            <Link to={href('run')}>{runView.label}</Link>
          </li>
        ) : null}
      </ul>
      <div className="zsearch">
        <span aria-hidden="true">/</span>
        <input
          type="search"
          value={q}
          aria-label={j.search.label}
          placeholder={j.search.placeholder}
          onChange={(e) => setQ(e.target.value)}
        />
      </div>
      <Fold
        id="zen-filters"
        title={j.filters.toggle}
        count={<span className="zsum">{j.filters.summary.join(' · ')}</span>}
      >
        <div className="zfilters">
          {j.filters.fields.map((f) => (
            <label key={f.id}>
              <span className="zdim">{f.label}</span>
              <select defaultValue={f.value}>
                {f.options.map((o) => (
                  <option key={o}>{o}</option>
                ))}
              </select>
            </label>
          ))}
        </div>
      </Fold>
      {rows.length === 0 ? (
        <p className="zlede">{ui.empty.jobs}</p>
      ) : flat ? (
        jobList(rows, 'flat')
      ) : (
        GROUPS.map((g) => {
          const list = rows.filter((r) => g.states.includes(r.state));
          if (list.length === 0) return null;
          const bad = ['failed', 'timed_out', 'lost'].includes(g.id);
          const needsYou = list.some((r) => needs(r.id));
          const open = g.id === 'queued' || bad;
          return (
            <Fold
              key={g.id}
              id={`zen-jobs-${g.id}`}
              glyph={g.glyph}
              tint={bad ? 'problem' : needsYou ? 'waiting' : undefined}
              title={<span className="zlower">{ui.jobState[g.states[0]!]}</span>}
              count={list.length}
              open={open}
              hair={bad ? 'problem' : needsYou ? 'waiting' : undefined}
            >
              {jobList(list, g.id)}
            </Fold>
          );
        })
      )}
      <div className="zcount">
        <Echo cli={data.pages.jobs.cli} copy={ui.actions.copy} />
        <span className="zdim">{j.footer}</span>
        <button type="button" className="ztext">
          {j.export}
        </button>
      </div>
      <span hidden>{colLabel('job')}</span>
    </SeeAllContext.Provider>
  );
}

function JobList({
  rows,
  jobRow,
  rowGlyph,
  needs,
  seeAll,
}: {
  rows: readonly P['data']['jobsList']['rows'][number][];
  jobRow: (r: P['data']['jobsList']['rows'][number]) => ReactNode;
  rowGlyph: (s: JobState) => string;
  needs: (id: string) => boolean;
  seeAll: string;
}) {
  const [more, setMore] = useState(false);
  const shown = more ? rows : rows.slice(0, 8);
  return (
    <>
      <ul className="zjobs">
        {shown.map((r) => (
          <li key={r.id} data-tint={needs(r.id) ? 'waiting' : undefined} className="zjob">
            <span className="zjob__g" aria-hidden="true">
              {rowGlyph(r.state)}
            </span>
            <div className="zjob__c">{jobRow(r)}</div>
          </li>
        ))}
      </ul>
      {shown.length < rows.length ? (
        <p className="zmore">
          <button type="button" className="ztext" onClick={() => setMore(true)}>
            {seeAll} <span aria-hidden="true">›</span>
          </button>
        </p>
      ) : null}
    </>
  );
}

export { tintOfTone };
