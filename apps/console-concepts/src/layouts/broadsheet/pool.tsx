// Broadsheet: Pool > Overview (the city desk), Jobs (small print), Pool setup (notices), Suggestions (ranked pieces).
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { PartsLive, PoolTree, StepBoard } from '../../parts/index.ts';
import { machineState, envOf } from './overview.tsx';
import {
  Chips,
  Leader,
  PageHead,
  Pl,
  Status,
  Story,
  Table,
  kickerTitle,
  useCols,
  type P,
} from './common.tsx';

function Score({
  p,
  tiles,
}: {
  p: P;
  tiles: readonly {
    id: string;
    label: string;
    value: string;
    link: { screen: string | null } | null;
  }[];
}) {
  return (
    <div className="bs-score">
      {tiles.map((t) => {
        const inner = (
          <>
            <span className="bs-lead__k">{t.label}</span>
            <span className="bs-scoredots" aria-hidden="true" />
            <span className="bs-figure">{t.value}</span>
          </>
        );
        const to = t.link?.screen
          ? p.href(t.link.screen as Parameters<P['href']>[0])
          : null;
        return to ? (
          <Link key={t.id} to={to}>
            {inner}
          </Link>
        ) : (
          <span key={t.id} className="bs-lead">
            {inner}
          </span>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------------------------------- pool

export function PoolScreen(p: P) {
  const { data, ui } = p;
  const o = data.pool;
  const head = data.pages.pool;
  const [view, setView] = useState<'board' | 'tree'>('board');
  const needs = o.queuePlan.rows.filter((r) => r.needsYou).length;
  const g = ui.graph;
  const env = envOf(p);
  return (
    <div className="bs-page">
      <PageHead title={head.title} lead={head.lead} cli={head.cli}>
        <Score p={p} tiles={o.tiles} />
      </PageHead>

      <PartsLive env={env}>
        <Story
          id="bs-thepool"
          className="bs-all"
          kicker={ui.sections.pool}
          right={
            <div role="group" aria-label={ui.steps.view.label} className="bs-chips">
              <button
                type="button"
                className="bs-chip"
                aria-pressed={view === 'board'}
                onClick={() => setView('board')}
              >
                {ui.steps.title}
              </button>
              <button
                type="button"
                className="bs-chip"
                aria-pressed={view === 'tree'}
                onClick={() => setView('tree')}
              >
                {g.title}
              </button>
            </div>
          }
        >
          <div className="bs-part">
            {view === 'board' ? (
              <StepBoard env={env} scope="overview" id="bs-board-pool" />
            ) : (
              <PoolTree env={env} id="bs-tree" />
            )}
          </div>
        </Story>
      </PartsLive>

      <Story
        id="queue"
        className="bs-w3"
        state={needs > 0 ? 'needs-you' : undefined}
        kicker={`${kickerTitle(o.queuePlan)}${needs > 0 ? ` · ◷ ${ui.shell.needsYou} ${needs}` : ''}`}
        cli={o.queuePlan.cli}
        right={<Pl item={o.queuePlan.link} props={p} />}
      >
        {o.queuePlan.rows.length === 0 ? (
          <p className="bs-empty">{o.queuePlan.empty}</p>
        ) : (
          <Table
            caption={o.queuePlan.caption}
            columns={o.queuePlan.columns}
            rowKey={(i) => o.queuePlan.rows[i]!.id}
            rowProps={(i) => ({
              'data-tone': o.queuePlan.rows[i]!.needsYou ? 'warn' : undefined,
            })}
            rows={o.queuePlan.rows.map((r) => [
              r.position,
              <span key="j">
                <Link className="bs-link" to={p.href('run')}>
                  <code>{r.job}</code>
                </Link>
                <span className="bs-s2 bs-muted bs-block">
                  {r.repository} {r.runId}
                </span>
              </span>,
              <span key="w">
                {r.needsYou ? (
                  <Status tone="warn">
                    {r.needsYou}: {r.why}
                  </Status>
                ) : (
                  r.why
                )}
              </span>,
              r.start,
              r.place,
            ])}
          />
        )}
      </Story>

      <Story
        id="machines-live"
        className="bs-w1 bs-ruled"
        kicker={kickerTitle(o.machines)}
        cli={o.machines.cli}
      >
        {o.machines.rows.length === 0 ? (
          <p className="bs-empty">{o.machines.empty}</p>
        ) : (
          <ul>
            {o.machines.rows.map((r) => {
              const mc = data.machines.find((x) => x.id === r.id);
              const st = machineState(p, mc, null);
              return (
                <li key={r.id} className="bs-brief">
                  <Link className="bs-name" to={p.href('runner')}>
                    {r.name}
                  </Link>
                  <p>
                    <Status tone={st.tone}>{r.state}</Status> · {r.slots}
                  </p>
                  {r.why ? <p className="bs-s2 bs-muted">{r.why}</p> : null}
                </li>
              );
            })}
          </ul>
        )}
      </Story>

      <Story
        id="running"
        className="bs-w2"
        kicker={kickerTitle(o.running)}
        cli={o.running.cli}
      >
        {o.running.rows.length === 0 ? (
          <p className="bs-empty">{o.running.empty}</p>
        ) : (
          <Table
            caption={o.running.caption}
            columns={o.running.columns}
            rowKey={(i) => o.running.rows[i]!.id}
            rows={o.running.rows.map((r) => [
              <Link key="l" className="bs-link" to={p.href('jobs')}>
                {r.job}
              </Link>,
              r.place,
              <Status key="s" tone={r.tone}>
                {r.state}
              </Status>,
              r.timer,
            ])}
          />
        )}
      </Story>

      <Story
        id="labels"
        className="bs-w2 bs-ruled"
        kicker={kickerTitle(o.routing)}
        cli={o.routing.cli}
      >
        {o.routing.rows.length === 0 ? (
          <p className="bs-empty">{o.routing.empty}</p>
        ) : (
          <Table
            caption={o.routing.caption}
            columns={o.routing.columns}
            rowKey={(i) => o.routing.rows[i]!.label}
            rows={o.routing.rows.map((r) => {
              const loose = r.runners.trim().startsWith('0') || /^0\b/.test(r.runners);
              return [
                <code key="c">{r.label}</code>,
                r.jobs,
                loose ? (
                  <span key="r" className="bs-bad">
                    ⊘ {r.runners}
                  </span>
                ) : (
                  r.runners
                ),
              ];
            })}
          />
        )}
      </Story>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------- jobs

export function JobsScreen(p: P) {
  const { data } = p;
  const j = data.jobsList;
  const head = data.pages.jobs;
  const cols = useCols();
  const side = cols >= 4;
  const [open, setOpen] = useState(false);
  const [why, setWhy] = useState<Record<string, boolean>>({});
  const [view, setView] = useState(j.view.options.find((o) => o.current)?.id ?? '');
  const fields = (
    <div className={side ? '' : 'bs-tools'}>
      {j.filters.fields.map((f) => (
        <label key={f.id} className="bs-field">
          <span className="bs-s2 bs-muted">{f.label}</span>
          <select className="bs-select" defaultValue={f.value}>
            {f.options.map((o) => (
              <option key={o}>{o}</option>
            ))}
          </select>
        </label>
      ))}
    </div>
  );
  return (
    <div className="bs-page">
      <PageHead title={head.title} lead={head.lead} cli={null} />
      <Story
        id="jobs"
        className={side ? 'bs-w3' : 'bs-all'}
        kicker={kickerTitle(j.section)}
        cli={j.section.cli}
      >
        <Chips label={j.stateChips.label} chips={j.stateChips.chips} />
        <div className="bs-tools">
          <div role="group" aria-label={j.view.label} className="bs-chips">
            {j.view.options.map((o) => (
              <button
                key={o.id}
                type="button"
                className="bs-chip"
                aria-pressed={view === o.id}
                onClick={() => setView(o.id)}
              >
                {o.label}
              </button>
            ))}
          </div>
          <label className="bs-input">
            <span aria-hidden="true">/</span>
            <input
              type="search"
              placeholder={j.search.placeholder}
              aria-label={j.search.label}
            />
          </label>
          {side ? null : (
            <button
              type="button"
              className="bs-chip"
              aria-expanded={open}
              onClick={() => setOpen((v) => !v)}
            >
              {j.filters.toggle} {open ? '▴' : '▾'}
            </button>
          )}
          {side || open ? null : (
            <span className="bs-muted">{j.filters.summary.join(', ')}</span>
          )}
        </div>
        {!side && open ? <div className="bs-notice">{fields}</div> : null}
        <p className="bs-s2 bs-muted">{j.countText}</p>
        {j.rows.length === 0 ? (
          <p className="bs-empty">{p.ui.empty.jobs}</p>
        ) : (
          <Table
            caption={j.caption}
            columns={[...j.columns, { id: 'why', label: j.why }]}
            rowKey={(i) => j.rows[i]!.id}
            rows={j.rows.map((r) => [
              <span key="n">
                <code className="bs-strong">{r.name}</code>
                <Link className="bs-s2 bs-muted bs-block" to={p.href('run')}>
                  {r.repository} {r.runId}
                </Link>
              </span>,
              <Status key="s" tone={r.tone}>
                {r.status}
              </Status>,
              r.machine,
              r.start,
              r.why ? (
                <span key="w">
                  <button
                    type="button"
                    className="bs-link"
                    aria-expanded={!!why[r.id]}
                    onClick={() => setWhy((w) => ({ ...w, [r.id]: !w[r.id] }))}
                  >
                    {j.why}
                  </button>
                  {why[r.id] ? <span className="bs-s2 bs-block">{r.why}</span> : null}
                </span>
              ) : (
                '—'
              ),
            ])}
          />
        )}
        <div className="bs-thick bs-tools bs-foot">
          <p className="bs-muted">{j.footer}</p>
          <button type="button" className="bs-link bs-tools__r">
            {j.export} ›
          </button>
        </div>
      </Story>
      {side ? (
        <Story id="filters" className="bs-w1 bs-ruled" kicker={j.filters.toggle}>
          {fields}
        </Story>
      ) : null}
    </div>
  );
}

// ---------------------------------------------------------------------------------------------- pool setup

export function RepositoriesScreen(p: P) {
  const { data } = p;
  const r = data.repoSetup;
  const head = data.pages.repositories;
  const [sel, setSel] = useState<Record<string, boolean>>({});
  const n = Object.values(sel).filter(Boolean).length;
  const groups = r.groups.filter((g) => !(g.id === 'needs-you' && g.rows.length === 0));
  return (
    <div className="bs-page">
      <PageHead title={head.title} lead={head.lead} cli={head.cli}>
        <Score p={p} tiles={r.tiles} />
      </PageHead>
      <div className="bs-pull">
        <p>{r.note.text}</p>
        <button type="button" className="bs-link">
          {r.note.action} ›
        </button>
      </div>
      {groups.map((g) => (
        <Story
          key={g.id}
          id={`bs-${g.id}`}
          className={
            g.id === 'needs-you'
              ? 'bs-all'
              : g.id === 'using'
                ? 'bs-w2'
                : 'bs-w2 bs-ruled'
          }
          state={g.id === 'needs-you' ? 'needs-you' : undefined}
          kicker={`${kickerTitle(g.section)}${g.id === 'needs-you' ? ` · ◷ ${p.ui.shell.needsYou}` : ''}`}
          cli={g.section.cli}
          right={
            g.action ? (
              <button
                type="button"
                className="bs-link"
                disabled={g.action.locked !== null}
                title={g.action.locked ?? undefined}
              >
                {g.action.label} ›
              </button>
            ) : null
          }
        >
          {g.rows.length === 0 ? (
            <p className="bs-empty">{g.empty}</p>
          ) : (
            <ul className="bs-ticks">
              {g.rows.map((row) => {
                const locked = row.locked !== null;
                return (
                  <li key={row.id}>
                    <label className="bs-tick" data-locked={locked}>
                      <input
                        type="checkbox"
                        disabled={locked}
                        checked={!!sel[row.id]}
                        onChange={() => setSel((s) => ({ ...s, [row.id]: !s[row.id] }))}
                      />
                      <span className="bs-box" aria-hidden="true">
                        {sel[row.id] ? 'x' : ''}
                      </span>
                      <span>{row.name}</span>
                      {row.aside || locked ? (
                        <span className="bs-lead__dots" aria-hidden="true" />
                      ) : null}
                      {row.aside ? (
                        <span className="bs-s2 bs-muted">{row.aside}</span>
                      ) : null}
                      {locked ? <span className="bs-s2">{row.locked}</span> : null}
                    </label>
                  </li>
                );
              })}
            </ul>
          )}
        </Story>
      ))}
      <Story
        id="app"
        className="bs-w1"
        kicker={kickerTitle(r.githubApp)}
        cli={r.githubApp.cli}
      >
        {r.githubApp.facts.map(([k, v]) => (
          <Leader key={k} k={k} v={v} />
        ))}
      </Story>
      <Story
        id="switch"
        className="bs-w3 bs-ruled"
        kicker={kickerTitle(r.switchPane)}
        cli={r.switchPane.cli}
      >
        <p className="bs-body">{r.switchPane.text}</p>
        <p>
          <button type="button" className="bs-btn">
            {r.switchPane.button}
          </button>
        </p>
      </Story>
      <div className="bs-all">
        <div
          className="bs-notice bs-pinned"
          role="region"
          aria-label={r.actionBar.selected}
        >
          {r.actionBar.locked && n === 0 ? (
            <span>{r.actionBar.locked}</span>
          ) : (
            <>
              <span>
                {n} {r.actionBar.selected}
              </span>
              <span className="bs-pinned__btns">
                <button type="button" className="bs-btn">
                  {r.actionBar.add}
                </button>
                <button
                  type="button"
                  className="bs-btn bs-btn--primary"
                  disabled={n === 0}
                >
                  {r.actionBar.primary}
                </button>
              </span>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------- suggestions

export function SuggestionsScreen(p: P) {
  const { data } = p;
  const s = data.suggestions;
  const head = data.pages.suggestions;
  const [view, setView] = useState(s.views.options.find((o) => o.current)?.id ?? '');
  const lead = s.rows[0];
  const rest = s.rows.slice(1);
  const sureGlyph = (w: string) => (w === 'sure' ? '●' : w === 'likely' ? '◐' : '○');
  const facts = (r: (typeof s.rows)[number]) => (
    <p className="bs-facts">
      <span>
        {sureGlyph(r.sure)} {r.sure}
      </span>
      <span>{r.saves}</span>
      <span>{r.who}</span>
    </p>
  );
  return (
    <div className="bs-page">
      <PageHead
        title={head.title}
        lead={s.rows.length === 0 ? s.empty : head.lead}
        cli={head.cli}
      >
        <div role="tablist" aria-label={s.views.label} className="bs-tabs">
          {s.views.options.map((o) => (
            <button
              key={o.id}
              type="button"
              role="tab"
              aria-selected={view === o.id}
              onClick={() => setView(o.id)}
            >
              {o.label}
            </button>
          ))}
        </div>
        <Chips label={s.projects.label} chips={s.projects.chips} />
      </PageHead>
      {lead ? (
        <div className="bs-sugg">
          <Story
            id="bs-lead-s"
            className="bs-rank bs-rank--lead"
            kicker={kickerTitle(s.section)}
            cli={s.section.cli}
            headline={
              <div className="bs-rank bs-rank--lead">
                <span className="bs-rank__n" aria-hidden="true">
                  {lead.rank}
                </span>
                <div>
                  <h3 className="bs-head">{lead.title}</h3>
                  <p className="bs-slug">{lead.fixLabel}</p>
                  <p className="bs-body">{lead.fix}</p>
                  {facts(lead)}
                  <button type="button" className="bs-btn bs-btn--primary bs-btn--block">
                    {s.primary}
                  </button>
                </div>
              </div>
            }
          />
          <div>
            {rest.map((r) => (
              <article key={r.id} className="bs-brief bs-rank">
                <span className="bs-rank__n" aria-hidden="true">
                  {r.rank}
                </span>
                <div>
                  <h3>{r.title}</h3>
                  <p className="bs-body">{r.fix}</p>
                  {facts(r)}
                </div>
              </article>
            ))}
          </div>
        </div>
      ) : null}
      {s.rows.length > 0 ? (
        <div className="bs-all">
          <details className="bs-details">
            <summary>{s.caption}</summary>
            <Table
              caption={s.caption}
              columns={s.columns}
              rowKey={(i) => s.rows[i]!.id}
              rows={s.rows.map((r) => [
                r.rank,
                <span key="t">
                  <strong>{r.title}</strong>
                  <span className="bs-s2 bs-muted bs-block">
                    {r.fixLabel} {r.fix}
                  </span>
                </span>,
                r.sure,
                r.saves,
                r.who,
              ])}
            />
          </details>
        </div>
      ) : null}
    </div>
  );
}
