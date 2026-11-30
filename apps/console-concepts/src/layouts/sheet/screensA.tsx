// Overview, Setup > Machines, one machine, Pool > Overview, drawn as worksheets.
import { useState, type ReactElement } from 'react';
import { StepBoard, PoolTree } from '../../parts/index.ts';
import type { Block, MachineSection, TimelineSpan } from '../../data.ts';
import type { Host } from './index.tsx';
import {
  Cell,
  Row,
  allocate,
  blocks,
  ofPair,
  parts,
  slotCells,
  tableRows,
  type Col,
  type RowProps,
  type Tone,
} from './grid.tsx';
import {
  Btn,
  BtnLink,
  L,
  MeterText,
  PL,
  Sheet,
  band,
  bandCell,
  bandHead,
  blank,
  endSlot,
  goesTo,
  headRows,
  linkCell,
  side,
  titleSpan,
  totals,
  type SP,
} from './kit.tsx';

type R = ReactElement<RowProps>;

/** The glyph and tone of a machine: busy ●, taking jobs ✓, not taking jobs ◷, offline ○, over budget ✗. */
export function machineMark(
  p: SP,
  id: string,
  stateText: string,
): { glyph: string; tone: Tone } {
  const m = p.data.machines.find((x) => x.id === id);
  if (stateText.includes(p.ui.overBudget)) return { glyph: '✗', tone: 'problem' };
  switch (m?.state) {
    case 'offline':
      return { glyph: '○', tone: 'off' };
    case 'drained':
      return { glyph: '◷', tone: 'waiting' };
    case 'online':
      return { glyph: '✓', tone: 'ok' };
    default:
      return { glyph: '●', tone: 'ok' };
  }
}

function StateText({ p, id, text }: { p: SP; id: string; text: string }) {
  const k = machineMark(p, id, text);
  return (
    <span data-tone={k.tone}>
      <span aria-hidden="true">{k.glyph}</span> {text}
    </span>
  );
}

function SlotsText({ p, id, text }: { p: SP; id: string; text: string }) {
  const pair = ofPair(text);
  const off = p.data.machines.find((x) => x.id === id)?.state === 'offline';
  if (!pair) return <>{text}</>;
  return (
    <>
      <span className="sh-blocks" aria-hidden="true">
        {off ? '·'.repeat(pair[1]) : slotCells(pair[0], pair[1])}
      </span>{' '}
      {text}
    </>
  );
}

const fillOf = (tone: Tone): 'problem' | 'waiting' | undefined =>
  tone === 'problem' ? 'problem' : undefined;

// ---------------------------------------------------------------------------------------------- overview

const pct = (minute: number, window: number) =>
  `${Math.max(0, Math.min(100, (minute / window) * 100)).toFixed(2)}%`;

function Span({ s, window, now }: { s: TimelineSpan; window: number; now: number }) {
  const end = s.end ?? (s.kind === 'running' ? now : window);
  return (
    <span
      className="sh-span"
      data-kind={s.kind}
      data-state={s.state}
      title={`${s.glyph} ${s.label}`}
      style={
        {
          '--from': pct(s.start, window),
          '--len': pct(Math.max(end - s.start, 3), window),
        } as React.CSSProperties
      }
    >
      <span aria-hidden="true">{s.glyph}</span>
    </span>
  );
}

function useOverview(p: SP) {
  const { n, data, ui } = p;
  const o = data.overview;
  const [asTable, setAsTable] = useState(false);
  const rows: R[] = [...headRows(p), blank('b0')];

  // 1. needs you
  rows.push(
    band(
      p,
      'needs',
      { title: ui.sections.needsYou, count: data.needsYou.length },
      { tint: 'waiting', glyph: '◷', noCli: true },
    ),
  );
  if (data.needsYou.length === 0)
    rows.push(
      <Row key="needs-none">
        <Cell c={0} s={n} tone="ok">
          ✓ {ui.empty.needsYou}
        </Cell>
      </Row>,
    );
  for (const it of data.needsYou) {
    const wide = n === 2 ? n : n - 2;
    rows.push(
      <Row key={`n-${it.id}`}>
        <Cell c={0} s={wide} text={it.text}>
          <span className="sh-measure">{it.text}</span>
        </Cell>
        {n > 2
          ? linkCell(
              p,
              { label: ui.actions.open, screen: it.screen },
              n - 2,
              2,
              `o-${it.id}`,
            )
          : null}
      </Row>,
    );
    if (n === 2)
      rows.push(
        <Row key={`n2-${it.id}`}>
          {linkCell(
            p,
            { label: ui.actions.open, screen: it.screen },
            0,
            2,
            `o-${it.id}`,
            'r',
          )}
        </Row>,
      );
  }
  rows.push(blank('b1'));

  // 2. totals
  rows.push(
    ...totals(p, 'tot', [...o.countTiles, ...o.savingsTiles], {
      per: n === 2 ? 2 : n <= 8 ? 3 : 6,
    }),
  );
  rows.push(blank('b2'));

  // 3. machines
  rows.push(band(p, 'machines', bandHead(o.machines)));
  if (o.machines.cards.length === 0) {
    rows.push(
      <Row key="m-empty">
        <Cell c={0} s={n - Math.min(2, n - 1)}>
          {o.machines.empty}
        </Cell>
        {linkCell(p, o.machines.addLink, n - 2, 2, 'm-add')}
      </Row>,
    );
  } else {
    const cols: Col<(typeof o.machines.cards)[number]>[] = [
      {
        id: 'machine',
        label: ui.columns.machine,
        w: 2,
        rank: 1,
        grow: true,
        cell: (c) => (
          <>{p.data.machines.find((m) => m.id === c.machineId)?.name ?? c.title}</>
        ),
      },
      {
        id: 'state',
        label: ui.columns.state,
        w: 2,
        rank: 2,
        state: true,
        cell: (c) => {
          const txt =
            data.machinesList.rows.find((r) => r.id === c.machineId)?.state ??
            c.status ??
            '';
          return <StateText p={p} id={c.machineId} text={txt} />;
        },
      },
      {
        id: 'cpu',
        label: ui.columns.cpu,
        w: 3,
        rank: 3,
        cell: (c) => <MeterText m={c.cpu} />,
        text: (c) => `${c.cpu.label}: ${c.cpu.text}`,
      },
      {
        id: 'mem',
        label: ui.columns.memory,
        w: 3,
        rank: 4,
        cell: (c) => <MeterText m={c.memory} />,
        text: (c) => `${c.memory.label}: ${c.memory.text}`,
      },
      {
        id: 'slots',
        label: ui.columns.slots,
        w: 1,
        rank: 5,
        cell: (c) => (
          <SlotsText
            p={p}
            id={c.machineId}
            text={data.pool.machines.rows.find((r) => r.id === c.machineId)?.slots ?? ''}
          />
        ),
      },
      {
        id: 'open',
        label: '',
        w: 1,
        rank: 6,
        right: true,
        cell: (c) => (
          <span className="sh-inert" aria-disabled="true" title={c.link.label}>
            {ui.actions.open}
          </span>
        ),
        text: (c) => c.link.label,
      },
    ];
    rows.push(
      ...tableRows({
        n,
        cols,
        rows: o.machines.cards,
        keyOf: (c) => c.machineId,
        prefix: 'mt',
        limits: [5, 3],
        rowClass: (c) =>
          p.data.machines.find((m) => m.id === c.machineId)?.state === 'offline'
            ? 'sh-off'
            : undefined,
      }),
    );
  }
  rows.push(blank('b3'));

  // 4. the Step board
  rows.push(
    <Row key="board" className="sh-partrow">
      <Cell c={0} s={n} skip className="sh-part">
        <StepBoard env={p} scope="overview" id="sh-board-overview" />
      </Cell>
    </Row>,
    blank('b4'),
  );

  // 5. next to start, best next change
  const nx = o.nextToStart;
  const bn = o.bestNext;
  const sideBySide = n >= 12;
  const lw = sideBySide ? n - 5 : n;
  const rs = n - 4;
  const nextCells: ReactElement[][] = [
    [
      bandCell(
        p,
        bandHead(nx),
        { span: lw, noCli: true, right: <PL p={p} item={nx.link} /> },
        'nb',
      ),
    ],
  ];
  if (nx.rows.length === 0)
    nextCells.push([
      <Cell key="ne" c={0} s={lw}>
        {nx.empty}
      </Cell>,
    ]);
  nx.rows.forEach((r, i) => {
    if (n === 2)
      nextCells.push(
        [
          <Cell key={`a${r.id}`} c={0} s={2} strong text={`${i + 1} ${r.job}`}>
            {i + 1} {r.job}
          </Cell>,
        ],
        [
          <Cell
            key={`b${r.id}`}
            c={0}
            s={1}
            tone={r.tone === 'warn' ? 'waiting' : r.tone === 'problem' ? 'problem' : 'ok'}
          >
            {r.status}
          </Cell>,
          <Cell key={`c${r.id}`} c={1} s={1} align="r">
            {r.when}
          </Cell>,
        ],
      );
    else {
      const sp = allocate([1, 4, 4, 2], lw);
      const at = [0, sp[0]!, sp[0]! + sp[1]!, sp[0]! + sp[1]! + sp[2]!];
      nextCells.push([
        <Cell key={`a${r.id}`} c={at[0]!} s={sp[0]!} align="r">
          {i + 1}
        </Cell>,
        <Cell key={`b${r.id}`} c={at[1]!} s={sp[1]!} strong>
          {r.job}
        </Cell>,
        <Cell
          key={`c${r.id}`}
          c={at[2]!}
          s={sp[2]!}
          tone={r.tone === 'warn' ? 'waiting' : 'ok'}
        >
          <span aria-hidden="true">◷ </span>
          {r.status}
        </Cell>,
        <Cell key={`d${r.id}`} c={at[3]!} s={sp[3]!} align="r">
          {r.when}
        </Cell>,
      ]);
    }
  });
  const bestCells: ReactElement[][] = [
    [
      bandCell(
        p,
        bandHead(bn),
        { from: sideBySide ? rs : 0, span: sideBySide ? 4 : n, noCli: true },
        'bb',
      ),
    ],
    [
      <Cell key="bl" c={sideBySide ? rs : 0} s={sideBySide ? 4 : n} className="sh-lead">
        {bn.line}
      </Cell>,
    ],
    [
      <Cell key="bs" c={sideBySide ? rs : 0} s={sideBySide ? 4 : n} tone="ok" strong>
        {bn.saves}
      </Cell>,
    ],
    [linkCell(p, bn.link, sideBySide ? rs : 0, sideBySide ? 4 : n, 'bk')],
  ];
  if (sideBySide) rows.push(...side(nextCells, bestCells, 'nb'));
  else
    for (const group of [...nextCells, ...bestCells])
      rows.push(<Row key={`nb-${rows.length}`}>{group}</Row>);
  rows.push(blank('b5'));

  // 6. routing labels
  const loose = new Set(
    p.graph.nodes
      .filter((x) => x.kind === 'label' && x.carriedBy === 0)
      .map((x) => x.name),
  );
  rows.push(
    band(p, 'routing', bandHead(o.routing), {
      right: <PL p={p} item={o.routing.link} />,
    }),
  );
  if (o.routing.labels.length === 0)
    rows.push(
      <Row key="rt-none">
        <Cell c={0} s={n}>
          {o.routing.empty}
        </Cell>
      </Row>,
    );
  else {
    const each = n === 2 ? 1 : 2;
    const per = Math.max(1, Math.floor(n / each));
    for (let i = 0; i < o.routing.labels.length; i += per)
      rows.push(
        <Row key={`rt-${i}`}>
          {o.routing.labels.slice(i, i + per).map((l, j) => (
            <Cell
              key={l}
              c={j * each}
              s={each}
              tone={loose.has(l) ? 'waiting' : undefined}
              text={loose.has(l) ? `${l}: ${ui.graph.looseLabel}` : l}
            >
              {loose.has(l) ? '◷ ' : ''}
              {l}
            </Cell>
          ))}
        </Row>,
      );
  }
  rows.push(blank('b6'));

  // 7. jobs over time
  const t = o.timeline;
  rows.push(
    band(p, 'time', bandHead(t.section), {
      noCli: true,
      right: (
        <>
          <span className="sh-legend">
            {t.legend.map((l) => (
              <span key={l.state} data-state={l.state}>
                {l.glyph} {l.word}
              </span>
            ))}
          </span>
          <Btn pressed={asTable} onClick={() => setAsTable((v) => !v)}>
            {t.showAsTable}
          </Btn>
        </>
      ),
    }),
  );
  if (asTable) {
    const wts = [2, 3, 2, 1, 1];
    const cols: Col<(typeof t.rows)[number]>[] = t.columns.map((c, i) => ({
      id: c.id,
      label: c.label,
      w: wts[i] ?? 1,
      rank: i + 1,
      right: i >= 3,
      cell: (r) => <>{[r.slot, r.job, r.state, r.start, r.end][i]}</>,
    }));
    rows.push(
      ...tableRows({
        n,
        cols,
        rows: t.rows,
        keyOf: (r) => r.id,
        prefix: 'tl',
        limits: [5, 3],
      }),
    );
  } else {
    const label = n === 2 ? 2 : 2;
    rows.push(
      <Row key="ticks">
        {n > 2 ? <Cell c={0} s={label} skip /> : null}
        <Cell
          c={n === 2 ? 0 : label}
          s={n === 2 ? 2 : n - label}
          skip
          className="sh-ticks"
        >
          <div className="sh-track" aria-hidden="true">
            {t.ticks.map((x) => (
              <span
                key={x.minute}
                className="sh-tick"
                style={
                  { '--from': pct(x.minute, t.windowMinutes) } as React.CSSProperties
                }
              >
                {x.label}
              </span>
            ))}
            <span
              className="sh-tick sh-tick--now"
              style={
                { '--from': pct(t.nowMinute, t.windowMinutes) } as React.CSSProperties
              }
            >
              {t.nowLabel}
            </span>
          </div>
        </Cell>
      </Row>,
    );
    for (const m of t.machines)
      for (const slot of [...m.slots, m.waiting]) {
        const name = `${m.name} ${slot.label}`;
        const track = (
          <div className="sh-track">
            {slot.spans.map((s) => (
              <Span key={s.id} s={s} window={t.windowMinutes} now={t.nowMinute} />
            ))}
          </div>
        );
        if (n === 2)
          rows.push(
            <Row key={`tr-${m.machineId}-${slot.id}-l`}>
              <Cell c={0} s={2} strong>
                {name}
              </Cell>
            </Row>,
            <Row key={`tr-${m.machineId}-${slot.id}`}>
              <Cell c={0} s={2} skip className="sh-trackcell">
                {track}
              </Cell>
            </Row>,
          );
        else
          rows.push(
            <Row key={`tr-${m.machineId}-${slot.id}`}>
              <Cell c={0} s={label} strong>
                {name}
              </Cell>
              <Cell c={label} s={n - label} skip className="sh-trackcell">
                {track}
              </Cell>
            </Row>,
          );
      }
  }
  return { rows } satisfies { rows: R[] };
}

export function OverviewScreen({ p }: { p: SP; host: Host }) {
  return <Sheet out={useOverview(p)} />;
}

// ---------------------------------------------------------------------------------------------- setup > machines

const CHIP_GLYPH: Record<string, string> = {
  online: '●',
  finishing: '◷',
  'not-taking': '◷',
};

function useMachines(p: SP) {
  const { n, data, ui } = p;
  const m = data.machinesList;
  const [search, setSearch] = useState('');
  const [on, setOn] = useState<readonly string[]>([]);
  const shown = m.rows.filter((r) => r.name.toLowerCase().includes(search.toLowerCase()));
  const rows: R[] = [
    ...headRows(p),
    blank('b0'),
    band(p, 'band', bandHead(m.section), { count: m.countText }),
  ];
  const chips = m.chips.chips.map((c) => (
    <Btn
      key={c.id}
      pressed={on.includes(c.id)}
      onClick={() =>
        setOn((v) => (v.includes(c.id) ? v.filter((x) => x !== c.id) : [...v, c.id]))
      }
    >
      {CHIP_GLYPH[c.id] ? `${CHIP_GLYPH[c.id]} ` : ''}
      {c.label}
      {c.count === null ? '' : ` ${c.count}`}
    </Btn>
  ));
  const searchBox = (
    <label className="sh-lab">
      <span>{m.search}</span>
      <input
        type="search"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        tabIndex={-1}
      />
    </label>
  );
  if (n === 2) {
    rows.push(
      <Row key="f1">
        <Cell c={0} s={2} edit>
          {searchBox}
        </Cell>
      </Row>,
    );
    chips.forEach((c, i) =>
      rows.push(
        <Row key={`f-c${i}`}>
          <Cell c={0} s={2} className="sh-chipcell">
            {c}
          </Cell>
        </Row>,
      ),
    );
  } else {
    const w = Math.min(n, 4);
    const sp = parts(n - w, chips.length, w);
    rows.push(
      <Row key="f1">
        <Cell c={0} s={w} edit>
          {searchBox}
        </Cell>
        {n >= 8
          ? chips.map((c, i) => (
              <Cell key={i} c={sp[i]![0]} s={sp[i]![1]} className="sh-chipcell">
                {c}
              </Cell>
            ))
          : null}
      </Row>,
    );
    if (n < 8)
      rows.push(
        <Row key="f2">
          {parts(n, chips.length).map(([c, s], i) => (
            <Cell key={i} c={c} s={s} className="sh-chipcell">
              {chips[i]}
            </Cell>
          ))}
        </Row>,
      );
  }
  rows.push(
    <Row key="count">
      <Cell c={0} s={n} muted>
        {m.countText}
      </Cell>
    </Row>,
  );
  if (shown.length === 0)
    rows.push(
      <Row key="empty">
        <Cell c={0} s={n}>
          {m.empty}
        </Cell>
      </Row>,
    );
  else {
    const cols: Col<(typeof m.rows)[number]>[] = [
      {
        id: 'machine',
        label: ui.columns.machine,
        w: 2,
        rank: 1,
        grow: true,
        cell: (r) => (
          <L p={p} to="machine">
            {r.name}
          </L>
        ),
        text: (r) => r.name,
      },
      {
        id: 'system',
        label: ui.columns.system,
        w: 2,
        rank: 6,
        grow: true,
        cell: (r) => <>{r.system}</>,
      },
      {
        id: 'pool',
        label: ui.columns.pool,
        w: 2,
        rank: 3,
        cell: (r) => (
          <>
            <span className="sh-line">
              <MeterText m={r.poolCpu} width={6} />
            </span>
            <span className="sh-line">
              <MeterText m={r.poolMemory} width={6} />
            </span>
          </>
        ),
        text: (r) =>
          `${r.poolCpu.label}: ${r.poolCpu.text}. ${r.poolMemory.label}: ${r.poolMemory.text}`,
      },
      {
        id: 'budget',
        label: ui.columns.loadBudget,
        w: 2,
        rank: 5,
        cell: (r) => <>{r.budget}</>,
      },
      {
        id: 'state',
        label: ui.columns.state,
        w: 2,
        rank: 2,
        state: true,
        cell: (r) => <StateText p={p} id={r.id} text={r.state} />,
        text: (r) => r.state,
      },
      {
        id: 'action',
        label:
          ui.columns.state === ''
            ? ''
            : ui.actions.open === ''
              ? ''
              : (data.machinesList.columns.at(-1)?.label ?? ''),
        w: 2,
        rank: 4,
        cell: (r) => <PL p={p} item={r.action} />,
        text: (r) => r.action.label,
      },
    ];
    rows.push(
      ...tableRows({
        n,
        cols,
        rows: shown,
        keyOf: (r) => r.id,
        prefix: 'mr',
        limits: [5, 4],
        rowClass: (r) =>
          p.data.machines.find((x) => x.id === r.id)?.state === 'offline'
            ? 'sh-off'
            : undefined,
        fill: (r, c) =>
          c.state ? fillOf(machineMark(p, r.id, r.state).tone) : undefined,
      }),
    );
  }
  const add = (
    <Cell
      key="add"
      c={endSlot(n)[0]}
      s={endSlot(n)[1]}
      go={m.primary.screen ? goesTo(p, m.primary.screen) : undefined}
      text={m.primary.label}
    >
      <BtnLink p={p} item={m.primary} primary />
    </Cell>
  );
  if (n === 2) {
    return {
      rows,
      dock: (
        <div className="sh-dockrow" data-kind="primary">
          <BtnLink p={p} item={m.primary} primary />
        </div>
      ),
    };
  }
  rows.push(<Row key="primary">{add}</Row>);
  return { rows };
}

export function MachinesScreen({ p }: { p: SP; host: Host }) {
  return <Sheet out={useMachines(p)} />;
}

// ---------------------------------------------------------------------------------------------- one machine

type Vals = Record<string, string | number | boolean>;
const NUMERIC = /^[\d][\d\s.,]*(\s?[A-Za-z%]{1,4})?$/;

function useMachine(p: SP, host: Host) {
  const { n, data, ui } = p;
  const pg = data.machinePage;
  const machine = data.machines.find((m) => m.id === pg.machineId);
  const stateText =
    data.machinesList.rows.find((r) => r.id === pg.machineId)?.state ?? '';
  const [vals, setVals] = useState<Vals>({});
  const [base, setBase] = useState<Vals>({});
  const [all, setAll] = useState(false);
  const get = (k: string, init: string | number | boolean) => vals[k] ?? init;
  const was = (k: string, init: string | number | boolean) => base[k] ?? init;
  const changedKeys: string[] = [];
  const rows: R[] = [...headRows(p, { lead: null })];
  const mk = machineMark(p, pg.machineId, stateText);
  const [sc, ss] = endSlot(n, 3);
  rows.push(
    <Row key="state">
      <Cell
        c={0}
        s={n === 2 ? 2 : n - ss}
        tone={mk.tone}
        fill={fillOf(mk.tone)}
        strong
        text={`${machine?.name ?? ''}: ${stateText}`}
      >
        <span aria-hidden="true">{mk.glyph}</span> {stateText}
      </Cell>
      {n > 2 ? (
        <Cell c={sc} s={ss} text={pg.stop}>
          <Btn>{pg.stop}</Btn>
        </Cell>
      ) : null}
    </Row>,
    <Row key="hint">
      <Cell c={0} s={n} muted>
        <span className="sh-measure">{pg.hint}</span>
      </Cell>
    </Row>,
  );
  if (n === 2)
    rows.push(
      <Row key="stop">
        <Cell c={0} s={2}>
          <Btn>{pg.stop}</Btn>
        </Cell>
      </Row>,
    );
  // the index row
  const goto = (id: string) => {
    const el = document.getElementById(`sh-sec-${id}`);
    const r = Number(el?.closest<HTMLElement>('.sh-row')?.dataset.r ?? 0);
    if (r) host.jump(r, 0);
  };
  const idx = (cells: [number, number][], from: number, to: number) =>
    cells.map(([c, s], i) => {
      const sec = pg.sections[from + i];
      if (!sec || from + i >= to) return null;
      return (
        <Cell key={sec.id} c={c} s={s} text={sec.title}>
          <button
            type="button"
            className="sh-link"
            tabIndex={-1}
            onClick={() => goto(sec.id)}
          >
            {sec.title}
          </button>
        </Cell>
      );
    });
  const total = pg.sections.length;
  if (12 - n < 1) rows.push(<Row key="idx">{idx(parts(n, total), 0, total)}</Row>);
  else if (n >= 6) {
    const first = Math.ceil(total / 2);
    rows.push(
      <Row key="idx1">{idx(parts(n, first), 0, first)}</Row>,
      <Row key="idx2">{idx(parts(n, total - first), first, total)}</Row>,
    );
  } else {
    for (let i = 0; i < total; i += 2) {
      const k = Math.min(2, total - i);
      rows.push(
        <Row key={`idx${i}`}>{idx(k === 2 ? parts(2, 2) : [[0, 2]], i, total)}</Row>,
      );
    }
  }
  rows.push(blank('b0'));

  const labelW = n >= 8 ? 3 : n === 6 ? 2 : 1;
  const section = (s: MachineSection, si: number) => {
    const sr: R[] = [];
    sr.push(
      band(
        p,
        `s-${s.id}`,
        { title: s.title },
        {
          id: `sh-sec-${s.id}`,
          noCli: true,
          right:
            s.id === 'uptime' &&
            s.blocks.some((b) => b.kind === 'table' && b.rows.length > 10) ? (
              <Btn pressed={all} onClick={() => setAll((v) => !v)}>
                {ui.actions.seeAll}
              </Btn>
            ) : undefined,
        },
      ),
    );
    s.blocks.forEach((b: Block, bi) => {
      const k = `${s.id}-${bi}`;
      const key = `${si}.${bi}`;
      switch (b.kind) {
        case 'facts': {
          const per = n >= 16 ? 3 : n >= 12 ? 2 : 1;
          const w = n === 2 ? 2 : Math.floor(n / per);
          for (let i = 0; i < b.rows.length; i += per)
            sr.push(
              <Row key={`${k}-${i}`}>
                {b.rows.slice(i, i + per).flatMap(([lab, val], j) => {
                  const lw = n === 2 ? 1 : n >= 12 ? Math.round(w / 3) : n >= 8 ? 2 : 2;
                  const at = j * w;
                  return [
                    <Cell key={`${lab}-l`} c={at} s={lw} muted strong>
                      {lab}
                    </Cell>,
                    <Cell
                      key={`${lab}-v`}
                      c={at + lw}
                      s={(n === 2 ? 2 : w) - lw}
                      align={
                        NUMERIC.test(val) && val.length < 12 && n > 2 ? 'r' : undefined
                      }
                    >
                      {val}
                    </Cell>,
                  ];
                })}
              </Row>,
            );
          break;
        }
        case 'text':
          sr.push(
            <Row key={k}>
              <Cell c={0} s={n} muted={b.muted}>
                <span className="sh-measure">{b.text}</span>
              </Cell>
            </Row>,
          );
          break;
        case 'tiles':
          sr.push(...totals(p, k, b.tiles, { small: true, links: false }));
          break;
        case 'table': {
          const shown = s.id === 'uptime' && !all ? b.rows.slice(0, 10) : b.rows;
          const wts = b.columns.map((_, i) => (i === 0 ? 2 : 1));
          const cols: Col<readonly string[]>[] = b.columns.map((c, i) => ({
            id: c.id,
            label: c.label,
            w: wts[i] ?? 1,
            rank: i + 1,
            grow: i === 0,
            right: i > 0 && shown.every((r) => NUMERIC.test(r[i] ?? '')),
            cell: (r) => <>{r[i]}</>,
          }));
          sr.push(
            ...tableRows({
              n,
              cols,
              rows: shown,
              keyOf: (r) => r.join('|'),
              prefix: k,
              limits: [4, 3],
            }),
          );
          break;
        }
        case 'field': {
          const v = String(get(key, b.value));
          const dirty = v !== String(was(key, b.value));
          if (dirty) changedKeys.push(key);
          const input = (
            <input
              className="sh-input"
              type="text"
              inputMode="decimal"
              value={v}
              aria-label={b.label}
              tabIndex={-1}
              onChange={(e) => setVals((x) => ({ ...x, [key]: e.target.value }))}
              onKeyDown={(e) => {
                const cell = e.currentTarget.closest<HTMLElement>('[data-cell]');
                if (e.key === 'Enter') {
                  e.preventDefault();
                  cell?.focus();
                } else if (e.key === 'Escape') {
                  e.preventDefault();
                  e.stopPropagation();
                  setVals((x) => ({ ...x, [key]: was(key, b.value) }));
                  cell?.focus();
                }
              }}
            />
          );
          const labelC = (
            <Cell key="l" c={0} s={n >= 8 ? 3 : n === 6 ? 2 : 1} muted strong>
              {b.label}
            </Cell>
          );
          const lw = n >= 8 ? 3 : n === 6 ? 2 : 1;
          const vw = n === 2 ? 1 : 2;
          sr.push(
            <Row key={k}>
              {labelC}
              <Cell
                c={lw}
                s={vw}
                edit
                changed={dirty}
                align="r"
                strong={dirty}
                text={`${b.label}: ${v}${b.unit ?? ''}`}
              >
                {input}
                {n === 2 && b.unit ? ` ${b.unit}` : null}
              </Cell>
              {n > 2 && b.unit ? (
                <Cell c={lw + vw} s={1} muted>
                  {b.unit}
                </Cell>
              ) : null}
              {n >= 8 && b.help ? (
                <Cell c={lw + vw + 1} s={n - lw - vw - 1} muted>
                  {b.help}
                </Cell>
              ) : null}
            </Row>,
          );
          if (n < 8 && b.help)
            sr.push(
              <Row key={`${k}-h`}>
                <Cell c={0} s={n} muted>
                  {b.help}
                </Cell>
              </Row>,
            );
          break;
        }
        case 'choice': {
          const init = Math.max(
            0,
            b.options.findIndex((o) => o.selected),
          );
          const sel = Number(get(key, init));
          const dirty = sel !== Number(was(key, init));
          if (dirty) changedKeys.push(key);
          const lw = n >= 8 ? 3 : n >= 6 ? 2 : 2;
          const opts = b.options.map((o, i) => (
            <button
              key={o.label}
              type="button"
              role="radio"
              aria-checked={i === sel}
              className="sh-opt"
              data-on={i === sel ? 'true' : undefined}
              tabIndex={-1}
              onClick={() => setVals((x) => ({ ...x, [key]: i }))}
            >
              {i === sel ? '(•)' : '( )'} {o.label}
            </button>
          ));
          if (n >= 8) {
            const sp = parts(n - lw, b.options.length, lw);
            sr.push(
              <Row key={k}>
                <Cell c={0} s={lw} muted strong>
                  {b.label}
                </Cell>
                {opts.map((o, i) => (
                  <Cell
                    key={i}
                    c={sp[i]![0]}
                    s={sp[i]![1]}
                    changed={dirty && i === sel}
                    text={`${b.options[i]!.label}${b.options[i]!.help ? `. ${b.options[i]!.help}` : ''}`}
                  >
                    {o}
                  </Cell>
                ))}
              </Row>,
            );
          } else {
            sr.push(
              <Row key={`${k}-l`}>
                <Cell c={0} s={n} muted strong>
                  {b.label}
                </Cell>
              </Row>,
              ...opts.map((o, i) => (
                <Row key={`${k}-${i}`}>
                  <Cell
                    c={0}
                    s={n}
                    text={`${b.options[i]!.label}${b.options[i]!.help ? `. ${b.options[i]!.help}` : ''}`}
                  >
                    {o}
                  </Cell>
                </Row>
              )),
            );
          }
          break;
        }
        case 'switch':
        case 'check': {
          const init = b.kind === 'switch' ? b.on : b.checked;
          const val = Boolean(get(key, init));
          const dirty = val !== Boolean(was(key, init));
          if (dirty) changedKeys.push(key);
          const help = b.kind === 'switch' ? b.text : b.help;
          const lw = n >= 8 ? 3 : n === 6 ? 2 : 1;
          sr.push(
            <Row key={k}>
              <Cell c={0} s={lw} muted strong>
                {b.label}
              </Cell>
              <Cell c={lw} s={n === 2 ? 1 : 2} edit changed={dirty} strong={dirty}>
                <button
                  type="button"
                  role={b.kind === 'switch' ? 'switch' : 'checkbox'}
                  aria-checked={val}
                  className="sh-opt"
                  tabIndex={-1}
                  onClick={() => setVals((x) => ({ ...x, [key]: !val }))}
                >
                  {val ? '[x]' : '[ ]'} {val ? ui.poolOn : ui.poolOff}
                </button>
              </Cell>
              {n >= 8 && help ? (
                <Cell c={lw + 2} s={n - lw - 2} muted>
                  {help}
                </Cell>
              ) : null}
            </Row>,
          );
          if (n < 8 && help)
            sr.push(
              <Row key={`${k}-h`}>
                <Cell c={0} s={n} muted>
                  {help}
                </Cell>
              </Row>,
            );
          break;
        }
        case 'button': {
          const [c, w] = endSlot(n, 3);
          sr.push(
            <Row key={k}>
              <Cell c={c} s={w} text={b.label}>
                <Btn danger={b.danger}>
                  {b.danger ? '✗ ' : ''}
                  {b.label}
                </Btn>
              </Cell>
            </Row>,
          );
          break;
        }
      }
    });
    sr.push(blank(`sb-${s.id}`));
    return sr;
  };
  pg.sections.forEach((s, i) => rows.push(...section(s, i)));
  const dirty = changedKeys.length > 0;
  return {
    rows,
    dock: dirty ? (
      <div className="sh-dockrow" data-kind="save">
        <span className="sh-dockrow__t">{pg.saveBar.unsaved}</span>
        <Btn onClick={() => setVals({ ...base })}>{pg.saveBar.cancel}</Btn>
        <Btn primary onClick={() => setBase({ ...vals })}>
          {pg.saveBar.save}
        </Btn>
      </div>
    ) : undefined,
  };
}

export function MachineScreen({ p, host }: { p: SP; host: Host }) {
  return <Sheet out={useMachine(p, host)} />;
}

// ---------------------------------------------------------------------------------------------- pool > overview

function usePool(p: SP) {
  const { n, data, ui } = p;
  const o = data.pool;
  const [view, setView] = useState<'board' | 'tree'>('board');
  const [runOpen, setRunOpen] = useState<boolean | null>(null);
  const open = runOpen ?? view === 'tree';
  const rows: R[] = [
    ...headRows(p),
    blank('b0'),
    ...totals(p, 'tot', o.tiles),
    blank('b1'),
  ];

  rows.push(band(p, 'machines', bandHead(o.machines)));
  if (o.machines.rows.length === 0)
    rows.push(
      <Row key="m-empty">
        <Cell c={0} s={n}>
          {o.machines.empty}
        </Cell>
      </Row>,
    );
  else {
    const cols: Col<(typeof o.machines.rows)[number]>[] = [
      {
        id: 'machine',
        label: ui.columns.machine,
        w: 2,
        rank: 1,
        cell: (r) => <>{r.name}</>,
      },
      {
        id: 'state',
        label: ui.columns.state,
        w: 2,
        rank: 2,
        state: true,
        cell: (r) => <StateText p={p} id={r.id} text={r.state} />,
        text: (r) => r.state,
      },
      {
        id: 'slots',
        label: ui.columns.slots,
        w: 2,
        rank: 3,
        cell: (r) => <SlotsText p={p} id={r.id} text={r.slots} />,
        text: (r) => r.slots,
      },
      {
        id: 'now',
        label: o.machines.columns[3]?.label ?? '',
        w: 3,
        rank: 4,
        grow: true,
        cell: (r) => <>{r.now}</>,
      },
      {
        id: 'why',
        label: o.machines.columns[4]?.label ?? '',
        w: 3,
        rank: 5,
        grow: true,
        cell: (r) =>
          r.why ? (
            <span data-tone={machineMark(p, r.id, r.state).tone}>
              {machineMark(p, r.id, r.state).glyph} {r.why}
            </span>
          ) : (
            <></>
          ),
        text: (r) => r.why ?? '',
      },
    ];
    rows.push(
      ...tableRows({
        n,
        cols,
        rows: o.machines.rows,
        keyOf: (r) => r.id,
        prefix: 'pm',
        limits: [5, 3],
        rowClass: (r) =>
          p.data.machines.find((x) => x.id === r.id)?.state === 'offline'
            ? 'sh-off'
            : undefined,
        fill: (r, c) =>
          c.state ? fillOf(machineMark(p, r.id, r.state).tone) : undefined,
      }),
    );
  }
  rows.push(blank('b2'));

  // the view switch and the part
  rows.push(
    <Row key="views" band>
      <Cell
        c={0}
        s={n}
        className="sh-bandcell"
        fill="bg2"
        text={`${ui.steps.title} / ${ui.graph.title}`}
      >
        <span
          className="sh-band__t sh-switch"
          role="group"
          aria-label={ui.steps.view.label}
        >
          <Btn pressed={view === 'board'} onClick={() => setView('board')}>
            {ui.steps.title}
          </Btn>
          <Btn pressed={view === 'tree'} onClick={() => setView('tree')}>
            {ui.graph.title}
          </Btn>
        </span>
      </Cell>
    </Row>,
    <Row key="part" className="sh-partrow">
      <Cell c={0} s={n} skip className="sh-part">
        {view === 'board' ? (
          <StepBoard env={p} scope="overview" bare id="sh-board-pool" />
        ) : (
          <PoolTree env={p} id="sh-tree" />
        )}
      </Cell>
    </Row>,
    blank('b3'),
  );

  // queue plan
  const q = o.queuePlan;
  rows.push(band(p, 'queue', bandHead(q), { right: <PL p={p} item={q.link} /> }));
  if (q.rows.length === 0)
    rows.push(
      <Row key="q-empty">
        <Cell c={0} s={n}>
          {q.empty}
        </Cell>
      </Row>,
    );
  else {
    const cols: Col<(typeof q.rows)[number]>[] = [
      {
        id: 'n',
        label: q.columns[0]?.label ?? '',
        w: 1,
        rank: 3,
        right: true,
        phoneSkip: true,
        cell: (r) => <>{r.position}</>,
      },
      {
        id: 'job',
        label: q.columns[1]?.label ?? '',
        w: 3,
        rank: 1,
        grow: true,
        cell: (r) => (
          <>
            {r.job}
            <span className="sh-sub">
              {r.repository} {r.runId}
            </span>
          </>
        ),
        text: (r) => `${r.job} ${r.repository} ${r.runId}`,
      },
      {
        id: 'why',
        label: q.columns[2]?.label ?? '',
        w: 4,
        rank: 2,
        grow: true,
        cell: (r) => (
          <>
            {r.needsYou ? <span data-tone="waiting">◷ {r.needsYou} · </span> : '◷ '}
            {r.why}
          </>
        ),
        text: (r) => `${r.needsYou ? `${r.needsYou} · ` : ''}${r.why}`,
      },
      {
        id: 'start',
        label: q.columns[3]?.label ?? '',
        w: 1,
        rank: 4,
        right: true,
        cell: (r) => <>{r.start}</>,
      },
      {
        id: 'place',
        label: q.columns[4]?.label ?? '',
        w: 3,
        rank: 5,
        cell: (r) => <>{r.place}</>,
      },
    ];
    rows.push(
      ...tableRows({
        n,
        cols,
        rows: q.rows,
        keyOf: (r) => r.id,
        prefix: 'qp',
        limits: [5, 4],
        mark: (r) => r.needsYou !== null,
      }),
    );
  }
  rows.push(blank('b4'));

  // running: a folded group
  const r = o.running;
  rows.push(
    band(p, 'running', bandHead(r), {
      noCli: true,
      fold: open ? 'open' : 'closed',
      onFold: () => setRunOpen(!open),
    }),
  );
  if (open) {
    if (r.rows.length === 0)
      rows.push(
        <Row key="r-empty">
          <Cell c={0} s={n}>
            {r.empty}
          </Cell>
        </Row>,
      );
    else {
      const cols: Col<(typeof r.rows)[number]>[] = [
        {
          id: 'job',
          label: r.columns[0]?.label ?? '',
          w: 4,
          rank: 1,
          grow: true,
          cell: (x) => (
            <L p={p} to="jobs">
              {x.job}
            </L>
          ),
          text: (x) => x.job,
        },
        {
          id: 'place',
          label: r.columns[1]?.label ?? '',
          w: 3,
          rank: 3,
          cell: (x) => <>{x.place}</>,
        },
        {
          id: 'state',
          label: r.columns[2]?.label ?? '',
          w: 3,
          rank: 2,
          state: true,
          cell: (x) => <span data-tone="ok">● {x.state}</span>,
          text: (x) => x.state,
        },
        {
          id: 'timer',
          label: r.columns[3]?.label ?? '',
          w: 2,
          rank: 4,
          right: true,
          cell: (x) => <>{x.timer}</>,
        },
      ];
      rows.push(
        ...tableRows({ n, cols, rows: r.rows, keyOf: (x) => x.id, prefix: 'rn' }),
      );
    }
  }
  rows.push(blank('b5'));

  // routing labels in use
  const rt = o.routing;
  const loose = new Set(
    p.graph.nodes
      .filter((x) => x.kind === 'label' && x.carriedBy === 0)
      .map((x) => x.name),
  );
  rows.push(band(p, 'routing', bandHead(rt)));
  if (rt.rows.length === 0)
    rows.push(
      <Row key="rt-empty">
        <Cell c={0} s={n}>
          {rt.empty}
        </Cell>
      </Row>,
    );
  else {
    const cols: Col<(typeof rt.rows)[number]>[] = [
      {
        id: 'label',
        label: rt.columns[0]?.label ?? '',
        w: 3,
        rank: 1,
        cell: (x) => (
          <span data-tone={loose.has(x.label) ? 'waiting' : undefined}>
            {loose.has(x.label) ? '◷ ' : ''}
            {x.label}
          </span>
        ),
        text: (x) =>
          loose.has(x.label) ? `${x.label}: ${ui.graph.looseLabel}` : x.label,
      },
      {
        id: 'jobs',
        label: rt.columns[1]?.label ?? '',
        w: 3,
        rank: 2,
        cell: (x) => <>{x.jobs}</>,
      },
      {
        id: 'runners',
        label: rt.columns[2]?.label ?? '',
        w: 6,
        rank: 3,
        grow: true,
        cell: (x) => <>{x.runners}</>,
      },
    ];
    rows.push(
      ...tableRows({ n, cols, rows: rt.rows, keyOf: (x) => x.label, prefix: 'rl' }),
    );
  }
  return { rows };
}

export function PoolScreen({ p }: { p: SP; host: Host }) {
  return <Sheet out={usePool(p)} />;
}

void blocks;
void titleSpan;
