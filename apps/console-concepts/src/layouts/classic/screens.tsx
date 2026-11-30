// The screens of Classic, one body each. Setup screens show settings only; Pool screens show live state only.
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ui, type Block, type MachineSection } from '../../data.ts';
import { PartsLive, PoolTree, StepBoard } from '../../parts/index.ts';
import { keep, remember } from '../../parts/live.tsx';
import type { AppScreenId } from '../../screens.ts';
import { Overview } from './overview.tsx';
import { Repositories, Suggestions } from './more.tsx';
import { RunScreen, RunnerScreen } from './boards.tsx';
import { AddMachine } from './wizard.tsx';
import { Ux } from './ux.tsx';
import {
  ActionBar,
  DataTable,
  JOB_GLYPH,
  Mark,
  Meter10,
  PageLinkText,
  Pane,
  TONE_GLYPH,
  TONE_ROLE,
  TileRow,
  machineMark,
} from './kit.tsx';
import type { Body } from './types.ts';

// ---------------------------------------------------------------------------------------------- setup > machines

const Machines: Body = (p) => {
  const { data, ui, href } = p;
  const m = data.machinesList;
  const [q, setQ] = useState('');
  const [on, setOn] = useState<readonly string[]>([]);
  const rows = m.rows.filter((r) => r.name.toLowerCase().includes(q.toLowerCase()));
  const toggle = (id: string) =>
    setOn((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]));
  return (
    <>
      <div className="cl-tool">
        <label className="cl-field cl-field--search">
          <span className="cl-prompt" aria-hidden="true">
            /
          </span>
          <input
            type="search"
            data-cl-search
            value={q}
            placeholder={m.search}
            aria-label={m.search}
            onChange={(e) => setQ(e.target.value)}
          />
        </label>
        <div role="group" aria-label={m.chips.label} className="cl-chiprow">
          {m.chips.chips.map((c) => (
            <button
              key={c.id}
              type="button"
              className="cl-tog"
              aria-pressed={on.includes(c.id)}
              onClick={() => toggle(c.id)}
            >
              {on.includes(c.id) ? <span aria-hidden="true">✓ </span> : null}
              {c.label}
              {c.count === null ? '' : ` ${c.count}`}
            </button>
          ))}
        </div>
        <span className="cl-dim cl-tool__end">{m.countText}</span>
      </div>
      {m.rows.length === 0 ? (
        <>
          <p className="cl-empty">{m.empty}</p>
          <p>
            <Link
              className="cl-btn cl-btn--primary"
              to={href(m.primary.screen ?? 'add-machine')}
            >
              {m.primary.label}
            </Link>
          </p>
        </>
      ) : (
        <>
          <Pane n={1} title={m.section.title} count={m.section.count} cli={m.section.cli}>
            <DataTable
              caption={m.caption}
              columns={m.columns}
              className="cl-table--machines"
              rows={rows.map((r) => {
                const mk = machineMark(r.state, ui.machineState);
                return {
                  key: r.id,
                  cells: [
                    <Link key="n" className="cl-name" to={href('machine')}>
                      {r.name}
                    </Link>,
                    r.system,
                    <span key="p" className="cl-poolsize">
                      <Meter10 m={r.poolCpu} short={ui.columns.cpu} />
                      <Meter10 m={r.poolMemory} short={ui.columns.memory} />
                    </span>,
                    r.budget,
                    <Mark key="s" role={mk.role} glyph={mk.glyph}>
                      {r.state}
                    </Mark>,
                    <PageLinkText key="a" item={r.action} href={href} />,
                  ],
                };
              })}
            />
          </Pane>
          <ActionBar>
            <Link
              className="cl-btn cl-btn--primary"
              to={href(m.primary.screen ?? 'add-machine')}
            >
              {m.primary.label}
            </Link>
          </ActionBar>
        </>
      )}
    </>
  );
};

// ---------------------------------------------------------------------------------------------- setup > one machine

function Seg({
  label,
  options,
  onChange,
}: {
  label: string;
  options: readonly { label: string; selected: boolean }[];
  onChange: () => void;
}) {
  const [v, setV] = useState(options.findIndex((o) => o.selected));
  return (
    <div className="cl-field-row">
      <span className="cl-label" id={`cl-seg-${label}`}>
        {label}
      </span>
      <div role="group" aria-labelledby={`cl-seg-${label}`} className="cl-seg">
        {options.map((o, i) => (
          <button
            key={o.label}
            type="button"
            className="cl-seg__b"
            aria-pressed={v === i}
            onClick={() => {
              setV(i);
              onChange();
            }}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function BlockView({
  b,
  section,
  change,
  seeAll,
}: {
  b: Block;
  section: string;
  change: () => void;
  seeAll: string;
}) {
  const [all, setAll] = useState(false);
  switch (b.kind) {
    case 'facts':
      return (
        <dl className="cl-facts">
          {b.rows.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      );
    case 'text':
      return <p className={b.muted ? 'cl-dim cl-prose' : 'cl-prose'}>{b.text}</p>;
    case 'tiles':
      return <TileRow tiles={b.tiles} href={() => ''} className="cl-tiles--three" />;
    case 'table': {
      const limited = section === 'uptime' && !all && b.rows.length > 5;
      return (
        <>
          <DataTable
            caption={b.caption}
            columns={b.columns}
            rows={(limited ? b.rows.slice(0, 5) : b.rows).map((r, i) => ({
              key: `${b.caption}-${i}`,
              cells: [...r],
            }))}
          />
          {section === 'uptime' && b.rows.length > 5 && !all ? (
            <button
              type="button"
              className="cl-btn cl-btn--text cl-seeall"
              aria-expanded="false"
              onClick={() => setAll(true)}
            >
              <span aria-hidden="true">▸ </span>
              {seeAll}
            </button>
          ) : null}
        </>
      );
    }
    case 'choice':
      return b.options.every((o) => o.help === null) ? (
        <Seg label={b.label} options={b.options} onChange={change} />
      ) : (
        <fieldset className="cl-radios">
          <legend>{b.label}</legend>
          {b.options.map((o) => (
            <label key={o.label} className="cl-opt">
              <input
                type="radio"
                name={`cl-${b.label}`}
                defaultChecked={o.selected}
                onChange={change}
              />
              <span>
                {o.label}
                {o.help ? <small className="cl-dim"> {o.help}</small> : null}
              </span>
            </label>
          ))}
        </fieldset>
      );
    case 'field':
      return (
        <div className="cl-field-row">
          <label className="cl-label">
            {b.label}
            <span className="cl-numwrap">
              <input
                className="cl-num"
                type="text"
                inputMode="numeric"
                defaultValue={b.value}
                onChange={change}
              />
              {b.unit ? <span className="cl-dim">{b.unit}</span> : null}
            </span>
          </label>
          {b.help ? <small className="cl-dim">{b.help}</small> : null}
        </div>
      );
    case 'switch':
      return <Switch b={b} change={change} />;
    case 'check':
      return (
        <label className="cl-opt">
          <input type="checkbox" defaultChecked={b.checked} onChange={change} />
          <span>
            {b.label}
            {b.help ? <small className="cl-dim"> {b.help}</small> : null}
          </span>
        </label>
      );
    case 'button':
      return (
        <p>
          <button type="button" className={b.danger ? 'cl-btn cl-btn--danger' : 'cl-btn'}>
            {b.label}
          </button>
        </p>
      );
  }
}

function Switch({
  b,
  change,
}: {
  b: Extract<Block, { kind: 'switch' }>;
  change: () => void;
}) {
  const [on, setOn] = useState(b.on);
  return (
    <div className="cl-switch">
      <button
        type="button"
        role="switch"
        aria-checked={on}
        className="cl-btn"
        onClick={() => {
          setOn(!on);
          change();
        }}
      >
        <span aria-hidden="true">{on ? '●' : '○'}</span> {b.label}:{' '}
        {on ? ui.poolOn : ui.poolOff}
      </button>
      <span className="cl-dim">{b.text}</span>
    </div>
  );
}

const MachineScreen: Body = (p) => {
  const { data, ui, wide } = p;
  const m = data.machinePage;
  const [dirty, setDirty] = useState(false);
  const [cur, setCur] = useState(m.sections[0]?.id ?? '');
  const refs = useRef<Record<string, HTMLElement | null>>({});
  const change = () => setDirty(true);
  const by = (id: string): MachineSection | undefined =>
    m.sections.find((s) => s.id === id);
  const num = (id: string) => m.sections.findIndex((s) => s.id === id) + 1;

  useEffect(() => {
    const els = m.sections
      .map((s) => refs.current[s.id])
      .filter((x): x is HTMLElement => !!x);
    const io = new IntersectionObserver(
      (es) => {
        const vis = es
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (vis) setCur((vis.target as HTMLElement).dataset.sec ?? '');
      },
      { rootMargin: '-10% 0px -70% 0px' },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [m.sections]);

  const jump = (id: string) => {
    const el = refs.current[id];
    if (!el) return;
    setCur(id);
    el.scrollIntoView({ block: 'start' });
    el.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true });
  };

  const pane = (id: string, cls: string) => {
    const s = by(id);
    if (!s) return null;
    return (
      <div
        key={id}
        className={cls}
        data-sec={id}
        ref={(el) => {
          refs.current[id] = el;
        }}
      >
        <Pane n={num(id)} title={s.title}>
          <div className="cl-blocks">
            {s.blocks.map((b, i) => (
              <BlockView
                key={`${id}-${i}`}
                b={b}
                section={id}
                change={change}
                seeAll={ui.actions.seeAll}
              />
            ))}
          </div>
        </Pane>
      </div>
    );
  };

  const index = (
    <nav className="cl-index" aria-label={data.machinesList.rows[0]?.name ?? ''}>
      {wide ? (
        <ol>
          {m.sections.map((s, i) => (
            <li key={s.id}>
              <button
                type="button"
                className="cl-index__b"
                aria-current={cur === s.id ? 'true' : undefined}
                onClick={() => jump(s.id)}
              >
                <span className="cl-index__n" aria-hidden="true">
                  {i + 1}
                </span>{' '}
                {s.title}
              </button>
            </li>
          ))}
        </ol>
      ) : (
        <details className="cl-jump">
          <summary>
            <span aria-hidden="true">▾ </span>
            {num(cur)} {by(cur)?.title}
          </summary>
          <ol>
            {m.sections.map((s, i) => (
              <li key={s.id}>
                <button type="button" className="cl-index__b" onClick={() => jump(s.id)}>
                  {i + 1} {s.title}
                </button>
              </li>
            ))}
          </ol>
        </details>
      )}
    </nav>
  );

  return (
    <>
      <div className="cl-stop">
        <button type="button" className="cl-btn">
          {m.stop}
        </button>
        <p className="cl-dim">{m.hint}</p>
      </div>
      <div className="cl-machine">
        {index}
        <div className="cl-grid cl-grid--in">
          {pane('facts', 'cl-c5')}
          {pane('service', 'cl-c5')}
          {pane('uptime', 'cl-c10')}
          {pane('when', 'cl-c10')}
          {pane('backends', 'cl-c5')}
          {pane('disk', 'cl-c5')}
          {pane('budget', 'cl-c5')}
          {pane('pool-size', 'cl-c5')}
          {pane('remove', 'cl-c10')}
        </div>
      </div>
      {dirty ? (
        <ActionBar>
          <span className="cl-save">
            <Mark role="waiting" glyph="◷">
              {m.saveBar.unsaved}
            </Mark>
            <button type="button" className="cl-btn" onClick={() => setDirty(false)}>
              {m.saveBar.cancel}
            </button>
            <button
              type="button"
              className="cl-btn cl-btn--primary"
              onClick={() => setDirty(false)}
            >
              {m.saveBar.save}
            </button>
          </span>
        </ActionBar>
      ) : null}
    </>
  );
};

// ---------------------------------------------------------------------------------------------- pool > overview

const POOL_VIEW = 'crsp.classic.poolview';

const PoolScreen: Body = (p) => {
  const { data, ui, href } = p;
  const o = data.pool;
  const [view, setView] = useState<'tree' | 'board'>(
    remember(POOL_VIEW) === 'board' ? 'board' : 'tree',
  );
  const pick = (v: 'tree' | 'board') => {
    setView(v);
    keep(POOL_VIEW, v);
  };
  const needsRow = o.queuePlan.rows.some((r) => r.needsYou);
  const mr = o.machines.rows;
  return (
    <div className="cl-grid">
      <div className="cl-c12">
        <ul className="cl-strip">
          {o.tiles.map((t) => (
            <li key={t.id} data-role={TONE_ROLE[t.tone]}>
              {t.link?.screen ? (
                <Link
                  className="cl-strip__a"
                  to={href(t.link.screen)}
                  aria-label={t.link.label}
                >
                  <span aria-hidden="true">{TONE_GLYPH[t.tone]}</span>{' '}
                  <strong>{t.value}</strong> {t.label}
                </Link>
              ) : (
                <span className="cl-strip__a">
                  <span aria-hidden="true">{TONE_GLYPH[t.tone]}</span>{' '}
                  <strong>{t.value}</strong> {t.label}
                </span>
              )}
            </li>
          ))}
        </ul>
      </div>
      <div className="cl-c12">
        <PartsLive env={p}>
          <Pane
            n={1}
            title={view === 'tree' ? ui.graph.title : ui.steps.title}
            className="cl-board-pane"
            actions={
              <span role="group" aria-label={ui.steps.view.label} className="cl-seg">
                <button
                  type="button"
                  className="cl-seg__b"
                  aria-pressed={view === 'board'}
                  onClick={() => pick('board')}
                >
                  {ui.steps.title}
                </button>
                <button
                  type="button"
                  className="cl-seg__b"
                  aria-pressed={view === 'tree'}
                  onClick={() => pick('tree')}
                >
                  {ui.graph.title}
                </button>
              </span>
            }
          >
            {view === 'tree' ? (
              <PoolTree env={p} id="cl-tree" />
            ) : (
              <StepBoard env={p} scope="overview" id="cl-board-pool" headingLevel={3} />
            )}
          </Pane>
        </PartsLive>
      </div>
      <div className="cl-c12">
        <Pane
          n={2}
          title={o.queuePlan.title}
          count={o.queuePlan.count}
          cli={o.queuePlan.cli}
          hint={o.queuePlan.hint}
          tone={needsRow ? 'waiting' : undefined}
        >
          {o.queuePlan.rows.length === 0 ? (
            <p className="cl-empty">{o.queuePlan.empty}</p>
          ) : (
            <DataTable
              caption={o.queuePlan.caption}
              columns={o.queuePlan.columns}
              className="cl-table--queue"
              rows={o.queuePlan.rows.map((r) => ({
                key: r.id,
                bar: !!r.needsYou,
                cells: [
                  <span key="n" className="cl-num-cell">
                    {r.position}
                    {r.needsYou ? (
                      <span className="cl-needschip">
                        <Mark role="waiting" glyph="◷">
                          {r.needsYou}
                        </Mark>
                      </span>
                    ) : null}
                  </span>,
                  <span key="j">
                    <strong className="cl-name">{r.job}</strong>{' '}
                    <span className="cl-dim">
                      {r.repository} {r.runId}
                    </span>
                  </span>,
                  r.why,
                  r.start,
                  r.place,
                ],
              }))}
            />
          )}
          <p>
            <PageLinkText item={o.queuePlan.link} href={href} />
          </p>
        </Pane>
      </div>
      <div className="cl-c12">
        <Pane
          n={3}
          title={o.machines.title}
          count={o.machines.count}
          cli={o.machines.cli}
          fold={{ summary: mr.map((r) => `${r.name} ${r.state}`).join(' · ') }}
        >
          <DataTable
            caption={o.machines.caption}
            columns={o.machines.columns}
            rows={mr.map((r) => {
              const mk = machineMark(r.state, ui.machineState);
              return {
                key: r.id,
                cells: [
                  <Link key="n" className="cl-name" to={href('machine')}>
                    {r.name}
                  </Link>,
                  <Mark key="s" role={mk.role} glyph={mk.glyph}>
                    {r.state}
                  </Mark>,
                  r.slots,
                  r.now,
                ],
                extra: r.why ? <span className="cl-dim">{r.why}</span> : null,
              };
            })}
          />
        </Pane>
      </div>
      <div className="cl-c12">
        <Pane
          n={4}
          title={o.running.title}
          count={o.running.count}
          cli={o.running.cli}
          fold={{ summary: String(o.running.rows.length) }}
        >
          {o.running.rows.length === 0 ? (
            <p className="cl-empty">{o.running.empty}</p>
          ) : (
            <DataTable
              caption={o.running.caption}
              columns={o.running.columns}
              rows={o.running.rows.map((r) => ({
                key: r.id,
                cells: [
                  <Link key="j" className="cl-name" to={href('jobs')}>
                    {r.job}
                  </Link>,
                  r.place,
                  <Mark key="s" role={TONE_ROLE[r.tone]} glyph={TONE_GLYPH[r.tone]}>
                    {r.state}
                  </Mark>,
                  r.timer,
                ],
              }))}
            />
          )}
        </Pane>
      </div>
      <div className="cl-c12">
        <Pane n={5} title={o.routing.title} count={o.routing.count} cli={o.routing.cli}>
          {o.routing.rows.length === 0 ? (
            <p className="cl-empty">{o.routing.empty}</p>
          ) : (
            <DataTable
              caption={o.routing.caption}
              columns={o.routing.columns}
              rows={o.routing.rows.map((r) => ({
                key: r.label,
                cells: [<code key="l">{r.label}</code>, r.jobs, r.runners],
              }))}
            />
          )}
        </Pane>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------------------------- pool > jobs

const JobsScreen: Body = (p) => {
  const { data, ui, href } = p;
  const j = data.jobsList;
  const [q, setQ] = useState('');
  const [filters, setFilters] = useState(false);
  const [open, setOpen] = useState<readonly string[]>([]);
  const [view, setView] = useState(j.view.options.find((o) => o.current)?.id ?? '');
  const [chip, setChip] = useState(j.stateChips.chips.find((c) => c.current)?.id ?? '');
  const rows = j.rows.filter((r) =>
    `${r.name} ${r.repository} ${r.runId}`.toLowerCase().includes(q.toLowerCase()),
  );
  const needs = (why: string | null) =>
    !!why && (why.startsWith('No runner has') || why === ui.waitReason.machine_drained);
  return (
    <>
      <div className="cl-tool">
        <div role="group" aria-label={j.stateChips.label} className="cl-chiprow">
          {j.stateChips.chips.map((c) => (
            <button
              key={c.id}
              type="button"
              className="cl-tog"
              aria-pressed={chip === c.id}
              onClick={() => setChip(c.id)}
            >
              {chip === c.id ? <span aria-hidden="true">✓ </span> : null}
              {c.label}
              {c.count === null ? '' : ` ${c.count}`}
            </button>
          ))}
        </div>
        <div role="group" aria-label={j.view.label} className="cl-seg">
          {j.view.options.map((o) => (
            <button
              key={o.id}
              type="button"
              className="cl-seg__b"
              aria-pressed={view === o.id}
              onClick={() => setView(o.id)}
            >
              {o.label}
            </button>
          ))}
        </div>
        <label className="cl-field cl-field--search">
          <span className="cl-prompt" aria-hidden="true">
            /
          </span>
          <input
            type="search"
            data-cl-search
            value={q}
            placeholder={j.search.placeholder}
            aria-label={j.search.label}
            onChange={(e) => setQ(e.target.value)}
          />
        </label>
      </div>
      <div className="cl-filterline">
        <button
          type="button"
          className="cl-btn cl-btn--text"
          aria-expanded={filters}
          onClick={() => setFilters(!filters)}
        >
          <span aria-hidden="true">{filters ? '▾ ' : '▸ '}</span>
          {j.filters.toggle}
        </button>
        <span className="cl-dim">{j.filters.summary.join(' · ')}</span>
      </div>
      {filters ? (
        <div className="cl-filters">
          {j.filters.fields.map((f) => (
            <label key={f.id} className="cl-label">
              {f.label}
              <select defaultValue={f.value} className="cl-select">
                {f.options.map((o) => (
                  <option key={o}>{o}</option>
                ))}
              </select>
            </label>
          ))}
        </div>
      ) : null}
      <Pane
        n={1}
        title={j.section.title}
        count={j.section.count}
        cli={j.section.cli}
        hint={j.section.hint}
      >
        <p className="cl-dim cl-count">{j.countText}</p>
        {rows.length === 0 ? (
          <p className="cl-empty">{ui.empty.jobs}</p>
        ) : (
          <DataTable
            caption={j.caption}
            columns={[...j.columns, { id: 'why', label: j.why }]}
            className="cl-table--jobs"
            rows={rows.map((r) => {
              const isOpen = open.includes(r.id);
              return {
                key: r.id,
                bar: needs(r.why),
                cells: [
                  <span key="n">
                    <Link className="cl-name" to={`${href('run')}`}>
                      {r.name}
                    </Link>{' '}
                    <span className="cl-dim">
                      {r.repository} {r.runId}
                    </span>
                  </span>,
                  <Mark key="s" role={TONE_ROLE[r.tone]} glyph={JOB_GLYPH[r.state]}>
                    {r.status}
                  </Mark>,
                  r.machine,
                  r.start,
                  r.why ? (
                    <button
                      key="w"
                      type="button"
                      className="cl-btn cl-btn--text"
                      aria-expanded={isOpen}
                      onClick={() =>
                        setOpen((c) =>
                          isOpen ? c.filter((x) => x !== r.id) : [...c, r.id],
                        )
                      }
                    >
                      {j.why}
                    </button>
                  ) : (
                    ''
                  ),
                ],
                extra: r.why && isOpen ? <span className="cl-why">{r.why}</span> : null,
              };
            })}
          />
        )}
      </Pane>
      <div className="cl-foot-row">
        <span className="cl-dim cl-small">{j.footer}</span>
        <button type="button" className="cl-btn cl-btn--text">
          {j.export}
        </button>
      </div>
    </>
  );
};

export const BODIES: Record<AppScreenId, Body> = {
  overview: Overview,
  machines: Machines,
  machine: MachineScreen,
  pool: PoolScreen,
  jobs: JobsScreen,
  repositories: Repositories,
  suggestions: Suggestions,
  'add-machine': AddMachine,
  ux: Ux,
  run: RunScreen,
  runner: RunnerScreen,
};
