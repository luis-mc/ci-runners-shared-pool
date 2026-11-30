// The Pool screens as paper: Pool > Overview, Pool > Jobs, a run and a runner. The tape shows only here and on
// Overview; the shared parts sit on wide sheets.
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { fmt } from '../../data.ts';
import { PoolTree, StepBoard } from '../../parts/index.ts';
import { useLive, useMedia } from '../../parts/live.tsx';
import { defaultRun, jobViews, lanesFor, statusLine, stepModel } from '../../steps.ts';
import { Cols, Letterhead, Live, NeedsStamp, ProblemStamp, envOf } from './common.tsx';
import {
  Btn,
  Empty,
  GLYPH,
  Grid,
  Item,
  Items,
  KIND_OF_JOB,
  KIND_OF_TONE,
  MACHINE_GLYPH,
  MACHINE_KIND,
  Slip,
  Stamp,
  State,
  Tabs,
  Total,
  Wide,
  useLedger,
} from './paper.tsx';
import { Tape } from './Tape.tsx';

// ---------------------------------------------------------------------------------------------- pool > overview

export function PoolScreen() {
  const { props, pin, pinned } = useLedger();
  const { data, ui, href } = props;
  const o = data.pool;
  const wide = useMedia('(min-width: 1300px)');
  const [view, setView] = useState<'tree' | 'board'>('tree');
  const needs = o.queuePlan.rows.some((r) => r.needsYou);
  const pinQueue = (r: (typeof o.queuePlan.rows)[number]) =>
    pin(
      pinned?.id === r.id
        ? null
        : {
            id: r.id,
            title: r.job,
            lines: [
              [o.queuePlan.columns[2]?.label ?? '', r.why],
              [o.queuePlan.columns[3]?.label ?? '', r.start],
              [o.queuePlan.columns[4]?.label ?? '', r.place],
              [ui.columns.repository, `${r.repository} ${r.runId}`],
            ],
            open: { label: ui.actions.open, to: href('jobs') },
          },
    );
  const bad = o.machines.rows.some((r) => r.why);
  return (
    <Live>
      <Cols>
        <Letterhead />
        <Tape lines={3} />
      </Cols>
      <Wide
        id="lg-po-map"
        actions={
          <div role="group" aria-label={ui.steps.view.label} className="lg-tabs">
            <button
              type="button"
              className="lg-tab"
              aria-pressed={view === 'tree'}
              onClick={() => setView('tree')}
            >
              {ui.graph.title}
            </button>
            <button
              type="button"
              className="lg-tab"
              aria-pressed={view === 'board'}
              onClick={() => setView('board')}
            >
              {ui.steps.title}
            </button>
          </div>
        }
      >
        <p className="lg-headline">
          {o.tiles.map((t, i) => (
            <span key={t.id}>
              {i > 0 ? <span aria-hidden="true"> · </span> : null}
              {t.label} <b>{t.value}</b>
            </span>
          ))}
        </p>
        {view === 'tree' ? (
          <PoolTree env={envOf(props)} id="lg-tree" />
        ) : (
          <StepBoard env={envOf(props)} scope="overview" id="lg-board-pool" />
        )}
      </Wide>
      {wide ? (
        <Wide
          id="lg-po-queue"
          title={o.queuePlan.title}
          count={o.queuePlan.count}
          cli={o.queuePlan.cli}
        >
          {o.queuePlan.rows.length === 0 ? (
            <Empty>{o.queuePlan.empty}</Empty>
          ) : (
            <Grid
              caption={o.queuePlan.caption}
              columns={o.queuePlan.columns}
              rowKey={(i) => o.queuePlan.rows[i]!.id}
              selected={pinned?.id}
              rows={o.queuePlan.rows.map((r) => ({
                cells: [
                  r.position,
                  <button
                    key="j"
                    type="button"
                    className="lg-linkbtn"
                    onClick={() => pinQueue(r)}
                  >
                    {r.job}
                  </button>,
                  <span key="w">
                    {r.needsYou ? (
                      <Stamp kind="waiting" glyph="◷" small>
                        {r.needsYou}
                      </Stamp>
                    ) : null}{' '}
                    {r.why}
                  </span>,
                  r.start,
                  r.place,
                ],
              }))}
            />
          )}
          <Total value={o.queuePlan.rows.length} />
        </Wide>
      ) : null}
      <Cols>
        {wide ? null : (
          <Slip
            id="lg-po-queue-slip"
            title={o.queuePlan.title}
            count={o.queuePlan.count}
            cli={o.queuePlan.cli}
            stamp={needs ? <NeedsStamp /> : null}
          >
            {o.queuePlan.rows.length === 0 ? (
              <Empty>{o.queuePlan.empty}</Empty>
            ) : (
              <Items>
                {o.queuePlan.rows.map((r) => (
                  <Item
                    key={r.id}
                    name={`${r.position} ${r.job}`}
                    value={r.start}
                    pressed={pinned?.id === r.id}
                    onClick={() => pinQueue(r)}
                    detail={
                      <>
                        <span className="lg-line">
                          {r.needsYou ? (
                            <Stamp kind="waiting" glyph="◷" small>
                              {r.needsYou}
                            </Stamp>
                          ) : (
                            <span aria-hidden="true">◷</span>
                          )}{' '}
                          {r.why}
                        </span>
                        <span className="lg-line">{r.place}</span>
                      </>
                    }
                  />
                ))}
              </Items>
            )}
            <Total value={o.queuePlan.rows.length} />
          </Slip>
        )}
        <Slip
          id="lg-po-running"
          title={o.running.title}
          count={o.running.count}
          cli={o.running.cli}
        >
          {o.running.rows.length === 0 ? (
            <Empty>{o.running.empty}</Empty>
          ) : (
            <Items>
              {o.running.rows.map((r) => (
                <Item
                  key={r.id}
                  name={r.job}
                  to={href('jobs')}
                  value={
                    <State
                      kind={KIND_OF_TONE[r.tone]}
                      glyph={GLYPH[r.state === 'starting' ? 'starting' : 'running']!}
                    >
                      {r.state}
                    </State>
                  }
                  detail={
                    <>
                      <span className="lg-line">{r.place}</span>
                      <span className="lg-line">{r.timer}</span>
                    </>
                  }
                />
              ))}
            </Items>
          )}
        </Slip>
        <Slip
          id="lg-po-machines"
          title={o.machines.title}
          count={o.machines.count}
          cli={o.machines.cli}
          stamp={bad ? <ProblemStamp /> : null}
        >
          <Items>
            {o.machines.rows.map((r) => {
              const mk = data.machines.find((m) => m.id === r.id);
              return (
                <Item
                  key={r.id}
                  name={r.name}
                  to={href('machine')}
                  dim={mk?.state === 'offline'}
                  value={
                    mk ? (
                      <State
                        kind={MACHINE_KIND[mk.state]}
                        glyph={MACHINE_GLYPH[mk.state]}
                      >
                        {r.state}
                      </State>
                    ) : (
                      r.state
                    )
                  }
                  detail={
                    <>
                      <span className="lg-line">
                        {o.machines.columns[2]?.label} {r.slots}
                      </span>
                      {r.why ? <span className="lg-line">{r.why}</span> : null}
                    </>
                  }
                />
              );
            })}
          </Items>
        </Slip>
        <Slip
          id="lg-po-routing"
          title={o.routing.title}
          count={o.routing.count}
          cli={o.routing.cli}
        >
          {o.routing.rows.length === 0 ? (
            <Empty>{o.routing.empty}</Empty>
          ) : (
            <Items>
              {o.routing.rows.map((r) => (
                <Item
                  key={r.label}
                  name={<code>{r.label}</code>}
                  value={r.runners}
                  detail={r.jobs}
                />
              ))}
            </Items>
          )}
        </Slip>
      </Cols>
    </Live>
  );
}

// ---------------------------------------------------------------------------------------------- pool > jobs

const GROUP_OF: Record<string, readonly string[]> = {
  queued: ['queued', 'reserved'],
  running: ['running', 'starting'],
  done: ['succeeded', 'failed', 'timed_out', 'lost', 'cancelled'],
};

export function JobsScreen() {
  const { props, pin, pinned } = useLedger();
  const { data, ui, href, graph } = props;
  const j = data.jobsList;
  const [tab, setTab] = useState<string>('all');
  const [q, setQ] = useState('');
  const [sel, setSel] = useState<Record<string, string>>({});
  const model = useMemo(() => stepModel(graph, data), [graph, data]);
  const tabs = [...j.stateChips.chips, ...j.view.options.filter((o) => o.id === 'runs')];
  const fields = j.filters.fields.filter(
    (f) => f.id === 'repository' || f.id === 'machine',
  );
  const rows = useMemo(() => {
    const seen = new Set<string>();
    return j.rows.filter((r) => {
      if (tab in GROUP_OF && !GROUP_OF[tab]!.includes(r.state)) return false;
      if (
        q.trim() &&
        !`${r.name} ${r.repository} ${r.runId}`
          .toLowerCase()
          .includes(q.trim().toLowerCase())
      )
        return false;
      for (const f of fields) {
        const v = sel[f.id];
        if (
          v &&
          v !== f.options[0] &&
          (f.id === 'repository' ? r.repository : r.machine) !== v
        )
          return false;
      }
      if (tab === 'runs') {
        if (seen.has(r.runId)) return false;
        seen.add(r.runId);
      }
      return true;
    });
  }, [j.rows, tab, q, sel, fields]);
  const runLink = (id: string) => {
    const key = model.homes.get(id)?.run;
    return key ? `${href('run')}?run=${key}` : null;
  };
  const pinJob = (r: (typeof rows)[number]) =>
    pin(
      pinned?.id === r.id
        ? null
        : {
            id: r.id,
            title: r.name,
            lines: [
              [j.columns[1]?.label ?? '', r.status],
              [j.columns[2]?.label ?? '', r.machine],
              [j.columns[3]?.label ?? '', r.start],
              ...(r.why ? ([[j.why, r.why]] as const) : []),
              [ui.columns.repository, `${r.repository} ${r.runId}`],
            ],
            open: { label: ui.actions.open, to: runLink(r.id) ?? href('jobs') },
          },
    );
  return (
    <Live>
      <Cols>
        <Letterhead />
        <Tape lines={5} pause />
        <Slip
          id="lg-jb-filter"
          title={j.section.title}
          count={j.section.count}
          cli={j.section.cli}
        >
          <Tabs
            label={j.stateChips.label}
            tabs={tabs}
            value={tab}
            onPick={(id) => setTab(id)}
          />
          <p>
            <label className="lg-field">
              <span className="lg-sr">{j.search.label}</span>
              <input
                type="search"
                className="lg-input"
                placeholder={j.search.placeholder}
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
            </label>
          </p>
          <div className="lg-selects">
            {fields.map((f) => (
              <label key={f.id} className="lg-field lg-field--row">
                <span>{f.label}</span>
                <select
                  className="lg-input"
                  value={sel[f.id] ?? f.value}
                  onChange={(e) => setSel((s) => ({ ...s, [f.id]: e.target.value }))}
                >
                  {f.options.map((o) => (
                    <option key={o}>{o}</option>
                  ))}
                </select>
              </label>
            ))}
          </div>
        </Slip>
      </Cols>
      <Wide
        id="lg-jb-list"
        title={j.section.title}
        count={rows.length}
        cli={j.section.cli}
      >
        {rows.length === 0 ? (
          <Empty>{ui.empty.jobs}</Empty>
        ) : (
          <Grid
            caption={j.caption}
            columns={[...j.columns, { id: 'why', label: j.why }]}
            rowKey={(i) => rows[i]!.id}
            selected={pinned?.id}
            rows={rows.map((r) => {
              const kind = KIND_OF_JOB[r.state] ?? 'plain';
              const word =
                r.state === 'failed' || r.state === 'timed_out' || r.state === 'lost' ? (
                  <Stamp kind="problem" glyph="✗" small>
                    {r.status}
                  </Stamp>
                ) : (
                  <State kind={kind} glyph={GLYPH[r.state] ?? '●'}>
                    {r.status}
                  </State>
                );
              const to = runLink(r.id);
              return {
                cells: [
                  <span key="n" className="lg-jobname">
                    <button
                      type="button"
                      className="lg-linkbtn"
                      aria-pressed={pinned?.id === r.id}
                      onClick={() => pinJob(r)}
                    >
                      {r.name}
                    </button>
                    {to ? (
                      <Link className="lg-link lg-detail" to={to}>
                        {r.repository} {r.runId}
                      </Link>
                    ) : (
                      <span className="lg-detail">
                        {r.repository} {r.runId}
                      </span>
                    )}
                  </span>,
                  word,
                  r.machine,
                  r.start,
                  r.why ?? '',
                ],
              };
            })}
          />
        )}
        <Total label={j.section.title} value={rows.length} />
        <p className="lg-detail">{j.footer}</p>
        <p>
          <Btn>{j.export}</Btn>
        </p>
      </Wide>
    </Live>
  );
}

// ---------------------------------------------------------------------------------------------- run

/** The board's status line, printed as the second line of the letterhead. */
function RunHead({ runKey }: { runKey: string | undefined }) {
  const { props } = useLedger();
  const { data, ui, graph } = props;
  const { live, t } = useLive();
  const line = useMemo(() => {
    const model = stepModel(graph, data);
    const views = jobViews(graph, data, ui, live, Math.floor(t));
    const key = runKey ?? defaultRun(model, views)?.key ?? null;
    return statusLine(
      'run',
      key,
      lanesFor('run', key, views, graph, ui),
      model,
      graph,
      ui,
    );
  }, [graph, data, ui, live, t, runKey]);
  return <Letterhead line={line} />;
}

export function RunScreen() {
  const { props } = useLedger();
  const [q] = useSearchParams();
  const run = q.get('run') ?? undefined;
  return (
    <Live>
      <Cols>
        <RunHead runKey={run} />
        <Tape lines={3} runKey={run} />
      </Cols>
      <Wide id="lg-rn-board">
        <StepBoard env={envOf(props)} scope="run" subject={run} id="lg-board-run" />
      </Wide>
    </Live>
  );
}

// ---------------------------------------------------------------------------------------------- runner

export function RunnerScreen() {
  const { props } = useLedger();
  const { data, ui, graph } = props;
  const [q] = useSearchParams();
  const asked = q.get('runner') ?? undefined;
  const node =
    graph.nodes.find((n) => n.kind === 'runner' && n.id === asked) ??
    graph.nodes.find((n) => n.kind === 'runner' && n.id === data.runners[0]?.id);
  const runner = data.runners.find((r) => r.id === node?.id);
  const machine = data.machines.find((m) => m.id === runner?.machineId);
  const state = node && node.kind === 'runner' ? node.state : null;
  const c = ui.columns;
  return (
    <Live>
      <Cols>
        <Letterhead />
        <Slip id="lg-ru-facts" title={runner?.name ?? ui.screens.runner}>
          {runner ? (
            <Items>
              <Item name={c.machine} value={machine?.name} strong={false} />
              <Item name={c.backend} value={ui.backend[runner.backend]} strong={false} />
              <Item
                name={c.labels}
                value={
                  <span className="lg-tagrow">
                    {runner.labels.map((l) => (
                      <code key={l}>{l}</code>
                    ))}
                  </span>
                }
                strong={false}
              />
              <Item
                name={c.kind}
                value={ui.persistence[runner.persistence]}
                strong={false}
              />
              {state ? (
                <Item
                  name={c.state}
                  value={
                    <State
                      kind={
                        state === 'failed'
                          ? 'problem'
                          : state === 'offline'
                            ? 'off'
                            : 'plain'
                      }
                      glyph={state === 'failed' ? '✗' : state === 'offline' ? '○' : '●'}
                    >
                      {ui.graph.runnerState[state]}
                    </State>
                  }
                  strong={false}
                />
              ) : null}
              <Item name={c.age} value={fmt.duration(runner.ageSeconds)} strong={false} />
            </Items>
          ) : null}
        </Slip>
      </Cols>
      <Wide id="lg-ru-board">
        <StepBoard
          env={envOf(props)}
          scope="runner"
          subject={node?.id}
          id="lg-board-runner"
        />
      </Wide>
      <Wide id="lg-ru-machine">
        <StepBoard
          env={envOf(props)}
          scope="machine"
          subject={runner?.machineId}
          id="lg-board-machine"
        />
      </Wide>
    </Live>
  );
}
