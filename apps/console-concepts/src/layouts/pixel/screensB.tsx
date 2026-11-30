// Pool > Overview, Pool > Jobs, Setup > Pool setup and Analytics > Suggestions of the Pixel layout
// (design/pixel.md, sections 3.4 to 3.7).
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import type { JobState } from '../../data.ts';
import { PoolTree, StepBoard } from '../../parts/index.ts';
import { useLive, useMedia } from '../../parts/live.tsx';
import type { LayoutProps } from '../../screens.ts';
import { stepModel } from '../../steps.ts';
import {
  Bot,
  DataTable,
  Frame,
  PageLinkItem,
  Panel,
  Pinned,
  PixelText,
  Plate,
  Sprite,
  StateCell,
  Tick,
  jobLook,
  toneLook,
} from './kit.tsx';
import { ScoreRow, YardRow } from './screensA.tsx';

// ---------------------------------------------------------------------------------------------- pool > overview

/** The Step board and the Pool tree behind one switch, with the pause mark of the shared clock in the head. */
function PoolViews({ p }: { p: LayoutProps }) {
  const { ui } = p;
  const live = useLive();
  const [view, setView] = useState<'board' | 'tree'>('board');
  const s = ui.steps;
  return (
    <>
      <Frame edge={live.paused ? 'info' : undefined}>
        <div className="px-viewbar">
          <div role="group" aria-label={s.view.label} className="px-chips">
            <Plate small pressed={view === 'board'} onClick={() => setView('board')}>
              {s.title}
            </Plate>
            <Plate small pressed={view === 'tree'} onClick={() => setView('tree')}>
              {ui.graph.title}
            </Plate>
          </div>
          {live.paused ? (
            <span className="px-pausemark" data-role="info" role="status">
              <span aria-hidden="true">‖ </span>
              {ui.graph.live.paused}
              {live.held > 0 ? ` · ${live.held} ${ui.graph.live.held}` : ''}
            </span>
          ) : null}
        </div>
        {view === 'board' ? (
          <StepBoard env={p} scope="overview" id="px-board-pool" headingLevel={2} />
        ) : (
          <PoolTree env={p} id="px-tree" />
        )}
      </Frame>
      <RunningNow p={p} open={view === 'tree'} key={view} />
    </>
  );
}

function RunningNow({ p, open }: { p: LayoutProps; open: boolean }) {
  const r = p.data.pool.running;
  const [o, setO] = useState(open);
  return (
    <Panel
      id="px-running"
      title={r.title}
      count={r.count}
      cli={r.cli}
      fold={{ open: o, toggle: () => setO((x) => !x) }}
    >
      {r.rows.length === 0 ? (
        <p className="px-empty">{r.empty}</p>
      ) : (
        <DataTable
          caption={r.caption}
          columns={r.columns}
          rows={r.rows.map((x) => ({
            key: x.id,
            cells: [
              <Link key="l" to={p.href('jobs')}>
                {x.job}
              </Link>,
              x.place,
              <StateCell key="s" look={toneLook(x.tone)} word={x.state} />,
              x.timer,
            ],
          }))}
        />
      )}
    </Panel>
  );
}

export function PoolScreen(p: LayoutProps) {
  const { data, ui, href } = p;
  const o = data.pool;
  const byId = new Map(data.machines.map((m) => [m.id, m]));
  return (
    <>
      <ScoreRow tiles={o.tiles} href={href} />
      <Panel
        id="px-pool-machines"
        title={o.machines.title}
        count={o.machines.count}
        cli={o.machines.cli}
      >
        {o.machines.rows.length === 0 ? (
          <p className="px-empty">
            <Bot pose="idle" size={32} /> {o.machines.empty}
          </p>
        ) : (
          <ul className="px-yard">
            {o.machines.rows.map((r) => {
              const m = byId.get(r.id);
              if (!m) return null;
              return (
                <YardRow
                  key={r.id}
                  p={p}
                  machine={m}
                  live
                  name={<strong>{r.name}</strong>}
                  slots={`${ui.columns.slots}: ${r.slots}`}
                  why={r.why}
                  meters={<span className="px-muted">{r.now}</span>}
                />
              );
            })}
          </ul>
        )}
      </Panel>
      <PoolViews p={p} />
      <Panel
        id="px-queue"
        title={o.queuePlan.title}
        count={o.queuePlan.count}
        cli={o.queuePlan.cli}
        actions={<PageLinkItem item={o.queuePlan.link} href={href} />}
      >
        {o.queuePlan.rows.length === 0 ? (
          <p className="px-empty">
            <Bot pose="done" size={32} /> {o.queuePlan.empty}
          </p>
        ) : (
          <DataTable
            caption={o.queuePlan.caption}
            columns={o.queuePlan.columns}
            rows={o.queuePlan.rows.map((r) => ({
              key: r.id,
              cells: [
                <span key="n" className="px-next__place">
                  <Sprite name="crate" size={24} />
                  <PixelText text={String(r.position)} scale={2} />
                </span>,
                <span key="j">
                  <code>{r.job}</code>
                  <br />
                  <small className="px-muted">
                    {r.repository} {r.runId}
                  </small>
                </span>,
                <span key="w" className="px-why">
                  {r.needsYou ? (
                    <span className="px-needs-chip" data-role="waiting">
                      <Bot pose="wait" size={16} />
                      <span aria-hidden="true">◷ </span>
                      {r.needsYou}
                      {' · '}
                    </span>
                  ) : (
                    <>
                      <span aria-hidden="true" className="px-glyph" data-role="waiting">
                        ◷{' '}
                      </span>
                    </>
                  )}
                  {r.why}
                </span>,
                r.start,
                r.place,
              ],
            }))}
          />
        )}
      </Panel>
      <Panel
        id="px-labels"
        title={o.routing.title}
        count={o.routing.count}
        cli={o.routing.cli}
      >
        {o.routing.rows.length === 0 ? (
          <p className="px-empty">{o.routing.empty}</p>
        ) : (
          <DataTable
            caption={o.routing.caption}
            columns={o.routing.columns}
            rows={o.routing.rows.map((r) => {
              const loose = !data.runners.some((x) => x.labels.includes(r.label));
              return {
                key: r.label,
                cells: [
                  <span
                    key="l"
                    data-role={loose ? 'waiting' : undefined}
                    className="px-namecell"
                  >
                    {loose ? (
                      <span aria-hidden="true">◷</span>
                    ) : (
                      <Sprite name="tag" size={16} />
                    )}
                    <code>{r.label}</code>
                  </span>,
                  r.jobs,
                  loose ? `${ui.graph.looseLabel}` : r.runners,
                ],
              };
            })}
          />
        )}
      </Panel>
    </>
  );
}

// ---------------------------------------------------------------------------------------------- pool > jobs

const GROUP: Record<string, readonly JobState[]> = {
  queued: ['queued', 'reserved'],
  running: ['starting', 'running'],
  done: ['succeeded', 'failed', 'timed_out', 'lost', 'cancelled'],
};

export function Jobs(p: LayoutProps) {
  const { data, href } = p;
  const j = data.jobsList;
  const [chip, setChip] = useState(
    j.stateChips.chips.find((c) => c.current)?.id ?? 'all',
  );
  const [view, setView] = useState(j.view.options.find((o) => o.current)?.id ?? '');
  const [q, setQ] = useState('');
  const [filters, setFilters] = useState(false);
  const [why, setWhy] = useState<Record<string, boolean>>({});
  const model = useMemo(() => stepModel(data.graph, data), [data]);
  const rows = j.rows.filter((r) => {
    const group = GROUP[chip];
    return (
      (!group || group.includes(r.state)) &&
      `${r.name} ${r.repository} ${r.runId}`
        .toLowerCase()
        .includes(q.trim().toLowerCase())
    );
  });
  return (
    <Panel
      id="px-jobs"
      title={j.section.title}
      count={j.section.count}
      cli={j.section.cli}
    >
      <div className="px-tools">
        <div role="group" aria-label={j.stateChips.label} className="px-chips">
          {j.stateChips.chips.map((c) => {
            const look =
              c.id === 'queued'
                ? '◷ '
                : c.id === 'running'
                  ? '● '
                  : c.id === 'done'
                    ? '✓ '
                    : '';
            return (
              <Plate
                key={c.id}
                small
                pressed={chip === c.id}
                onClick={() => setChip(c.id)}
              >
                <span aria-hidden="true">{look}</span>
                {c.label}
                {c.count === null ? '' : ` ${c.count}`}
              </Plate>
            );
          })}
        </div>
        <div role="group" aria-label={j.view.label} className="px-chips">
          {j.view.options.map((o) => (
            <Plate key={o.id} small pressed={view === o.id} onClick={() => setView(o.id)}>
              {o.label}
            </Plate>
          ))}
        </div>
      </div>
      <div className="px-tools">
        <label className="px-input px-cut">
          <span className="px-sr">{j.search.label}</span>
          <span aria-hidden="true">/ </span>
          <input
            type="search"
            placeholder={j.search.placeholder}
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </label>
        <Plate
          small
          expanded={filters}
          controls="px-filters"
          onClick={() => setFilters((o) => !o)}
        >
          {j.filters.toggle} <span aria-hidden="true">{filters ? '▴' : '▾'}</span>
        </Plate>
        {filters ? null : (
          <span className="px-muted">{j.filters.summary.join(' · ')}</span>
        )}
      </div>
      {filters ? (
        <div id="px-filters" className="px-filters">
          {j.filters.fields.map((f) => (
            <label key={f.id} className="px-field">
              <span>{f.label}</span>
              <span className="px-input px-cut">
                <select defaultValue={f.value}>
                  {f.options.map((o) => (
                    <option key={o}>{o}</option>
                  ))}
                </select>
              </span>
            </label>
          ))}
        </div>
      ) : null}
      <p className="px-muted">{j.countText}</p>
      {rows.length === 0 ? (
        <p className="px-empty">
          <Bot pose="idle" size={32} /> {p.ui.empty.jobs}
        </p>
      ) : (
        <DataTable
          className="px-table--jobs"
          caption={j.caption}
          columns={[...j.columns, { id: 'why', label: j.why }]}
          rows={rows.map((r) => {
            const look = jobLook(r.state);
            const run = model.homes.get(r.id)?.run;
            const open = !!why[r.id];
            return {
              key: r.id,
              cells: [
                <span key="j" className="px-jobcell">
                  <Link
                    to={run ? `${href('run')}?run=${run}` : href('run')}
                    title={p.ui.steps.openRun}
                  >
                    <strong>{r.name}</strong>
                  </Link>
                  <small className="px-muted">
                    {r.repository} · {r.runId}
                  </small>
                </span>,
                <StateCell
                  key="s"
                  look={look}
                  word={r.status}
                  tint={look.role === 'problem'}
                />,
                r.machine,
                r.start,
                r.why ? (
                  <Plate
                    key="w"
                    small
                    expanded={open}
                    onClick={() => setWhy((o) => ({ ...o, [r.id]: !o[r.id] }))}
                  >
                    {j.why}
                  </Plate>
                ) : (
                  '—'
                ),
              ],
              extra: open && r.why ? <span className="px-why">{r.why}</span> : undefined,
            };
          })}
        />
      )}
      <div className="px-actionrow px-actionrow--split">
        <span className="px-muted">{j.footer}</span>
        <Plate small>{j.export}</Plate>
      </div>
    </Panel>
  );
}

// ---------------------------------------------------------------------------------------------- setup > pool setup

export function Repositories(p: LayoutProps) {
  const { data, href } = p;
  const r = data.repoSetup;
  const [ticked, setTicked] = useState<Record<string, boolean>>({});
  const n = Object.values(ticked).filter(Boolean).length;
  const wide = useMedia('(min-width: 1024px)');
  return (
    <>
      <ScoreRow tiles={r.tiles} href={href} />
      <div className="px-note px-cut" data-edge="note" role="note">
        <span aria-hidden="true">ⓘ</span>
        <span>{r.note.text}</span>
        <Plate small>{r.note.action}</Plate>
      </div>
      <div className="px-repos">
        {r.groups.map((g) => {
          if (g.rows.length === 0 && g.id === 'needs-you') return null;
          const mine = g.rows.filter((x) => ticked[x.id]).length;
          return (
            <Panel
              key={g.id}
              id={`px-repo-${g.id}`}
              title={g.section.title}
              count={g.rows.length}
              cli={g.section.cli}
              edge={g.id === 'needs-you' ? 'waiting' : undefined}
              lead={g.id === 'needs-you' ? <Bot pose="wait" size={24} /> : undefined}
              className={`px-repos__${g.id}`}
              actions={
                g.action ? (
                  <Plate
                    small
                    disabled={mine === 0}
                    label={
                      mine === 0
                        ? `${g.action.label}: ${g.action.locked ?? ''}`
                        : undefined
                    }
                  >
                    {g.action.label}
                  </Plate>
                ) : undefined
              }
            >
              {g.rows.length === 0 ? (
                <p className="px-empty">{g.empty}</p>
              ) : (
                <ul className="px-ticks">
                  {g.rows.map((row) => (
                    <li key={row.id}>
                      <Tick
                        id={`px-t-${row.id}`}
                        checked={!!ticked[row.id]}
                        disabled={row.locked !== null}
                        onChange={(v) => setTicked((o) => ({ ...o, [row.id]: v }))}
                        label={
                          <>
                            <Sprite name="hut" size={16} /> <strong>{row.name}</strong>
                            {row.aside ? (
                              <span className="px-muted"> {row.aside}</span>
                            ) : null}
                            {row.locked ? (
                              <span className="px-faint"> {row.locked}</span>
                            ) : null}
                          </>
                        }
                      />
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          );
        })}
      </div>
      <div className="px-pair">
        <Panel
          id="px-app"
          title={r.githubApp.title}
          cli={r.githubApp.cli}
          className="px-pair__a"
        >
          <dl className="px-facts">
            {r.githubApp.facts.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </Panel>
        <Panel
          id="px-switch"
          title={r.switchPane.title}
          cli={r.switchPane.cli}
          className="px-pair__b"
        >
          <p className="px-para">{r.switchPane.text}</p>
          <p>
            <Plate>{r.switchPane.button}</Plate>
          </p>
        </Panel>
      </div>
      {n > 0 || wide === null ? (
        <Pinned>
          <div className="px-savebar px-cut" role="status">
            <span>{r.actionBar.selected.replace(/^\d+/, String(n))}</span>
            <Plate small>{r.actionBar.add}</Plate>
            <Plate small primary>
              {r.actionBar.primary}
            </Plate>
          </div>
        </Pinned>
      ) : null}
    </>
  );
}

// ---------------------------------------------------------------------------------------------- analytics > suggestions

export function Suggestions(p: LayoutProps) {
  const s = p.data.suggestions;
  const [view, setView] = useState(s.views.options.find((o) => o.current)?.id ?? '');
  const [proj, setProj] = useState(s.projects.chips.find((c) => c.current)?.id ?? '');
  const [first, ...rest] = s.rows;
  const col = (i: number) => s.columns[i]?.label ?? '';
  return (
    <>
      <div className="px-tools">
        <div role="group" aria-label={s.views.label} className="px-chips">
          {s.views.options.map((o) => (
            <Plate key={o.id} pressed={view === o.id} onClick={() => setView(o.id)}>
              {o.label}
            </Plate>
          ))}
        </div>
        <div role="group" aria-label={s.projects.label} className="px-chips">
          {s.projects.chips.map((c) => (
            <Plate key={c.id} small pressed={proj === c.id} onClick={() => setProj(c.id)}>
              {c.label}
            </Plate>
          ))}
        </div>
      </div>
      <Panel
        id="px-suggestions"
        title={s.section.title}
        count={s.section.count}
        cli={s.section.cli}
      >
        {!first ? (
          <p className="px-empty">
            <Bot pose="done" size={32} /> {s.empty}
          </p>
        ) : (
          <>
            <article className="px-lead-card px-cut" aria-label={first.title}>
              <span className="px-lead-card__rank">
                <PixelText text={String(first.rank)} scale={4} />
              </span>
              <div className="px-lead-card__body">
                <h3 className="px-big">{first.title}</h3>
                <p className="px-para">
                  <span className="px-muted">{first.fixLabel}</span> {first.fix}
                </p>
                <dl className="px-facts px-facts--inline">
                  <div>
                    <dt>{col(2)}</dt>
                    <dd>{first.sure}</dd>
                  </div>
                  <div>
                    <dt>{col(3)}</dt>
                    <dd className="px-ok">{first.saves}</dd>
                  </div>
                  <div>
                    <dt>{col(4)}</dt>
                    <dd>{first.who}</dd>
                  </div>
                </dl>
              </div>
              <Plate primary>{s.primary}</Plate>
            </article>
            {rest.length > 0 ? (
              <DataTable
                caption={s.caption}
                columns={s.columns}
                rows={rest.map((r) => ({
                  key: r.id,
                  cells: [
                    <PixelText key="r" text={String(r.rank)} scale={2} />,
                    <span key="c">
                      <strong>{r.title}</strong>
                      <br />
                      <small className="px-muted">
                        {r.fixLabel} {r.fix}
                      </small>
                    </span>,
                    r.sure,
                    <span key="s" className="px-ok">
                      {r.saves}
                    </span>,
                    r.who,
                  ],
                }))}
              />
            ) : null}
          </>
        )}
      </Panel>
    </>
  );
}
