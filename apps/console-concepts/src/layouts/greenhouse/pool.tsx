// Greenhouse Pool screens (the greenhouse itself): pool, jobs, run and runner. Plants and seeds live here.
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { duration } from '../../data.ts';
import { REDUCED_AT, graphAt } from '../../graph.ts';
import { PartsLive, PoolTree, StepBoard } from '../../parts/index.ts';
import { defaultRun, defaultRunner, jobViews, stepModel } from '../../steps.ts';
import { MachineTag, TILE_GLYPH, toneGlyph, type P } from './common.tsx';
import { useDetail } from './detail.tsx';
import {
  Empty,
  JOB_GLYPH,
  JOB_ROLE,
  Plant,
  PlantHead,
  Tag,
  Tray,
  plantOfJob,
  roleOfTone,
} from './parts.tsx';

// ---------------------------------------------------------------------------------------------- pool > overview

export function PoolScreen(p: P) {
  const { data, ui } = p;
  const o = data.pool;
  const [view, setView] = useState<'tree' | 'board'>('tree');
  const detail = useDetail();
  const jobOf = (id: string) => data.jobs.find((j) => j.id === id);
  return (
    <div className="gh-pool">
      <ul className="gh-tags gh-tags--count" aria-label={data.pages.pool.title}>
        {o.tiles.map((t) => (
          <Tag
            key={t.id}
            as="li"
            role={roleOfTone(t.tone)}
            glyph={TILE_GLYPH[t.id] ?? toneGlyph(t.tone)}
          >
            {t.label} {t.value}
          </Tag>
        ))}
      </ul>
      <PartsLive env={p}>
        <section className="gh-tray gh-tray--part" aria-label={ui.graph.title}>
          <div
            role="radiogroup"
            aria-label={ui.steps.view.label}
            className="gh-segment gh-segment--small"
          >
            <button
              type="button"
              role="radio"
              aria-checked={view === 'tree'}
              className="gh-segment__item"
              onClick={() => setView('tree')}
            >
              {ui.graph.title}
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={view === 'board'}
              className="gh-segment__item"
              onClick={() => setView('board')}
            >
              {ui.steps.title}
            </button>
          </div>
          {view === 'tree' ? (
            <PoolTree env={p} id="gh-tree" />
          ) : (
            <StepBoard env={p} scope="overview" id="gh-board-pool" />
          )}
        </section>
      </PartsLive>
      <Tray
        id="gh-queue"
        title={o.queuePlan.title}
        count={o.queuePlan.count}
        cli={o.queuePlan.cli}
        actions={
          o.queuePlan.link.screen ? (
            <Link className="gh-link" to={p.href(o.queuePlan.link.screen)}>
              {o.queuePlan.link.label}
            </Link>
          ) : (
            <span className="gh-link" aria-disabled="true" title={ui.shell.notBuilt}>
              {o.queuePlan.link.label}
            </span>
          )
        }
      >
        {o.queuePlan.rows.length === 0 ? (
          <Empty>{o.queuePlan.empty}</Empty>
        ) : (
          <ol className="gh-cells" aria-label={o.queuePlan.caption}>
            {o.queuePlan.rows.map((r) => {
              const job = jobOf(r.id);
              const reserved = job?.state === 'reserved';
              const cols = o.queuePlan.columns;
              const select = () =>
                detail.show({
                  title: r.job,
                  tag: {
                    role: r.needsYou ? 'waiting' : 'waiting',
                    glyph: '◷',
                    word:
                      r.needsYou ??
                      (reserved ? ui.jobState.reserved : ui.jobState.queued),
                  },
                  rows: [
                    [ui.columns.repository, `${r.repository} ${r.runId}`],
                    [cols[2]?.label ?? '', r.why],
                    [cols[3]?.label ?? '', r.start],
                    [cols[4]?.label ?? '', r.place],
                  ],
                });
              return (
                <li
                  key={r.id}
                  className="gh-cell"
                  data-needs={r.needsYou ? 'true' : undefined}
                >
                  <button type="button" className="gh-cell__btn" onClick={select}>
                    <span className="gh-cell__job">
                      <span className="gh-sr">{cols[1]?.label}</span>
                      <span className="gh-cell__n">{r.position}</span>
                      <span className="gh-seed" aria-hidden="true">
                        {reserved ? '◉' : '•'}
                      </span>
                      <span className="gh-strong">{r.job}</span>
                      {r.needsYou ? (
                        <Tag role="waiting" glyph="◷">
                          {r.needsYou}
                        </Tag>
                      ) : null}
                    </span>
                    <span className="gh-cell__line">
                      <span className="gh-sr">{cols[2]?.label}</span>
                      <span aria-hidden="true">◷ </span>
                      {r.why}
                    </span>
                    <span className="gh-cell__line">
                      <span className="gh-sr">{cols[3]?.label}</span>
                      {r.start}
                    </span>
                    <span className="gh-cell__line gh-quiet">
                      <span className="gh-sr">{cols[4]?.label}</span>
                      {r.place}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        )}
      </Tray>
      <div className="gh-pair">
        <Tray
          id="gh-running"
          title={o.running.title}
          count={o.running.count}
          cli={o.running.cli}
        >
          {o.running.rows.length === 0 ? (
            <Empty>{o.running.empty}</Empty>
          ) : (
            <ul className="gh-runlist" aria-label={o.running.caption}>
              {o.running.rows.map((r) => {
                const job = jobOf(r.id);
                return (
                  <li key={r.id}>
                    {job ? <PlantHead state={job.state} progress={job.progress} /> : null}
                    <Link className="gh-strong" to={p.href('jobs')}>
                      {r.job}
                    </Link>
                    <Tag
                      role={job ? JOB_ROLE[job.state] : roleOfTone(r.tone)}
                      glyph={job ? JOB_GLYPH[job.state] : toneGlyph(r.tone)}
                    >
                      {r.state}
                    </Tag>
                    <span className="gh-quiet">{r.place}</span>
                    <span className="gh-runlist__time">{r.timer}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </Tray>
        <Tray
          id="gh-labels"
          title={o.routing.title}
          count={o.routing.count}
          cli={o.routing.cli}
        >
          {o.routing.rows.length === 0 ? (
            <Empty>{o.routing.empty}</Empty>
          ) : (
            <ul className="gh-labels" aria-label={o.routing.caption}>
              {o.routing.rows.map((r) => (
                <li key={r.label}>
                  <Tag>{r.label}</Tag>
                  <span className="gh-labels__line">
                    <span className="gh-quiet">{ui.graph.carriedBy}</span> {r.runners}
                  </span>
                  <span className="gh-labels__line">
                    <span className="gh-quiet">{ui.graph.wantedBy}</span> {r.jobs}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Tray>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------- pool > jobs

export function Jobs(p: P) {
  const { data, ui } = p;
  const j = data.jobsList;
  const detail = useDetail();
  const model = stepModel(data.graph, data);
  const [q, setQ] = useState('');
  const rows = j.rows.filter((r) =>
    `${r.name} ${r.repository}`.toLowerCase().includes(q.trim().toLowerCase()),
  );
  return (
    <div className="gh-jobs">
      <div className="gh-tools">
        <ul className="gh-tags" aria-label={j.stateChips.label}>
          {j.stateChips.chips.map((c) => (
            <Tag
              key={c.id}
              as="li"
              role={c.current ? 'ok' : 'plain'}
              glyph={c.current ? '✓' : undefined}
            >
              {c.label}
              {c.count !== null ? ` ${c.count}` : ''}
            </Tag>
          ))}
        </ul>
        <div
          role="radiogroup"
          aria-label={j.view.label}
          className="gh-segment gh-segment--small"
        >
          {j.view.options.map((o) => (
            <button
              key={o.id}
              type="button"
              role="radio"
              aria-checked={o.current}
              className="gh-segment__item"
            >
              {o.label}
            </button>
          ))}
        </div>
      </div>
      <div className="gh-tools gh-filters">
        <label className="gh-field">
          <span className="gh-sr">{j.search.label}</span>
          <input
            className="gh-input"
            type="search"
            placeholder={j.search.placeholder}
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </label>
        {j.filters.fields.map((f) => (
          <label key={f.id} className="gh-field gh-field--select">
            <span className="gh-small gh-quiet">{f.label}</span>
            <select className="gh-input" defaultValue={f.value}>
              {f.options.map((o) => (
                <option key={o}>{o}</option>
              ))}
            </select>
          </label>
        ))}
      </div>
      <section className="gh-tray gh-tray--table" aria-label={j.section.title}>
        {rows.length === 0 ? (
          <Empty>{ui.empty.jobs}</Empty>
        ) : (
          <table className="gh-table gh-table--jobs">
            <caption className="gh-sr">{j.caption}</caption>
            <thead>
              <tr>
                {j.columns.map((c) => (
                  <th key={c.id} scope="col">
                    {c.label}
                  </th>
                ))}
                <th scope="col">{j.why}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const job = data.jobs.find((x) => x.id === r.id);
                const runKey = model.homes.get(r.id)?.run;
                const select = () =>
                  detail.show({
                    title: r.name,
                    tag: {
                      role: JOB_ROLE[r.state],
                      glyph: JOB_GLYPH[r.state],
                      word: r.status,
                    },
                    rows: [
                      [ui.columns.repository, `${r.repository} ${r.runId}`],
                      [j.columns[2]?.label ?? '', r.machine],
                      [j.columns[3]?.label ?? '', r.start],
                      ...(r.why ? ([[j.why, r.why]] as const) : []),
                    ],
                    href: runKey ? `${p.href('run')}?run=${runKey}` : undefined,
                  });
                return (
                  <tr key={r.id}>
                    <td data-label={j.columns[0]?.label}>
                      <button type="button" className="gh-rowbtn" onClick={select}>
                        {r.name}
                      </button>
                      <span className="gh-small gh-quiet">
                        {' '}
                        {r.repository} {r.runId}
                      </span>
                    </td>
                    <td data-label={j.columns[1]?.label}>
                      <PlantHead state={r.state} progress={job?.progress ?? null} />
                      <Tag role={JOB_ROLE[r.state]} glyph={JOB_GLYPH[r.state]}>
                        {r.status}
                      </Tag>
                      {r.state === 'running' && job?.progress != null ? (
                        <span
                          className="gh-progress"
                          style={{ '--p': `${job.progress}%` } as React.CSSProperties}
                        >
                          <span className="gh-sr">{job.progress}%</span>
                        </span>
                      ) : null}
                    </td>
                    <td data-label={j.columns[2]?.label}>{r.machine}</td>
                    <td data-label={j.columns[3]?.label}>{r.start}</td>
                    <td data-label={j.why}>{r.why ?? ''}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>
      <p className="gh-small gh-quiet">{j.footer}</p>
      <p>
        <button type="button" className="gh-btn">
          {j.export}
        </button>
      </p>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------- run

/** The run to show: `?run=` picks it; without it the busiest run shows, as the board itself does. */
function useRun(p: P) {
  const [q] = useSearchParams();
  const model = stepModel(p.graph, p.data);
  const views = jobViews(p.graph, p.data, p.ui, graphAt(p.graph, REDUCED_AT), REDUCED_AT);
  const key = q.get('run') ?? defaultRun(model, views)?.key ?? null;
  return { key, run: key ? model.runBy.get(key) : undefined };
}

export function RunScreen(p: P) {
  const { ui } = p;
  const { key, run } = useRun(p);
  return (
    <div className="gh-run">
      <header className="gh-head">
        <h1 className="gh-title">
          {ui.screens.run}
          {run ? ` ${run.number}` : ''}
        </h1>
        {run ? (
          <ul className="gh-tags" aria-label={ui.steps.columns.run}>
            <Tag as="li">{run.repo}</Tag>
            <Tag as="li">{run.workflow}</Tag>
            <Tag as="li">{run.branch}</Tag>
          </ul>
        ) : null}
        <Link className="gh-link gh-head__open" to={p.href('jobs')}>
          {p.nav.trail[0]?.label ?? ui.screens.jobs}
        </Link>
      </header>
      <div className="gh-tray gh-tray--part">
        <StepBoard env={p} scope="run" subject={key ?? undefined} id="gh-board-run" />
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------- runner

export function RunnerScreen(p: P) {
  const { data, ui } = p;
  const [q] = useSearchParams();
  const model = stepModel(p.graph, data);
  const id = q.get('runner') ?? defaultRunner(model, p.graph)?.id ?? null;
  const runner = data.runners.find((r) => r.id === id);
  const machine = data.machines.find((m) => m.id === runner?.machineId);
  const job = runner?.jobId ? data.jobs.find((x) => x.id === runner.jobId) : undefined;
  const views = jobViews(p.graph, data, ui, graphAt(p.graph, REDUCED_AT), REDUCED_AT);
  const view = job ? views.find((v) => v.id === job.id) : undefined;
  if (!runner || !machine) return <Empty>{ui.empty.runners}</Empty>;
  const kind = job ? plantOfJob(job.state) : runner.online ? 'idle' : 'offline';
  const tag = job
    ? {
        role: JOB_ROLE[job.state],
        glyph: JOB_GLYPH[job.state],
        word: ui.jobState[job.state],
      }
    : runner.online
      ? { role: 'off' as const, glyph: '·', word: ui.idle }
      : { role: 'off' as const, glyph: '○', word: ui.graph.runnerState.offline };
  const lines: readonly (readonly [string, React.ReactNode])[] = [
    [
      ui.columns.machine,
      <Link key="m" to={p.href('machine')}>
        {machine.name}
      </Link>,
    ],
    [ui.columns.backend, ui.backend[runner.backend]],
    [ui.columns.kind, ui.persistence[runner.persistence]],
    [ui.columns.age, duration(runner.ageSeconds)],
    [
      ui.columns.labels,
      <span key="l" className="gh-tags">
        {runner.labels.map((l) => (
          <Tag key={l}>{l}</Tag>
        ))}
      </span>,
    ],
  ];
  return (
    <div className="gh-runner">
      <section className="gh-tray gh-runnerhead" aria-label={runner.name}>
        <div className="gh-bigpot">
          <div
            className="gh-bigpot__pot"
            data-sway={job?.state === 'running' ? 'true' : undefined}
          >
            <Plant
              kind={kind}
              progress={job?.progress ?? null}
              big
              dim={!runner.online}
            />
          </div>
          <Tag role={tag.role} glyph={tag.glyph}>
            {tag.word}
          </Tag>
        </div>
        <div className="gh-runnerhead__facts">
          <h1 className="gh-title">{runner.name}</h1>
          <dl className="gh-lines">
            {lines.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
            {job ? (
              <div>
                <dt>{ui.columns.currentJob}</dt>
                <dd>
                  <span className="gh-strong">{job.name}</span> · {job.repository}
                  <br />
                  <span className="gh-quiet">
                    {view?.update ?? ''}
                    {job.progress !== null ? ` · ${job.progress}%` : ''}
                  </span>
                </dd>
              </div>
            ) : null}
          </dl>
        </div>
      </section>
      <PartsLive env={p}>
        <div className="gh-tray gh-tray--part">
          <StepBoard env={p} scope="runner" subject={runner.id} id="gh-board-runner" />
        </div>
        <div className="gh-tray gh-tray--part gh-tray--here">
          <p className="gh-here">
            <Tag role="plain" glyph="▸">
              {ui.graph.pane.youAreHere}
            </Tag>{' '}
            <span className="gh-strong">{runner.name}</span>{' '}
            <MachineTag m={machine} p={p} />
          </p>
          <StepBoard
            env={p}
            scope="machine"
            subject={machine.id}
            id="gh-board-machine"
            headingLevel={3}
          />
        </div>
      </PartsLive>
    </div>
  );
}
