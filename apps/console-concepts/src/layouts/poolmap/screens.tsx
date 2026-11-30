// The screens round one did not have, and the ones the real pages changed, drawn in the Pool Map style: tonal nodes,
// box-drawing glyphs, tables that restack on a phone. Words come from the page data (data.ts / pages.ts).
import { useState, type CSSProperties, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import type {
  Block,
  Column,
  Meter,
  PageLink,
  SectionHead,
  Tile,
  Tone,
} from '../../pages.ts';
import type { LayoutProps } from '../../screens.ts';
import { PartsLive, PoolTree, StepBoard } from '../../parts/index.ts';
import { Tag } from './parts.tsx';
import type { Tone as PmTone } from './parts.tsx';

type P = LayoutProps;

const TONE: Record<Tone, [PmTone, string]> = {
  ok: ['done', '●'],
  info: ['note', '◆'],
  warn: ['needs', '▲'],
  problem: ['problem', '✕'],
  off: ['quiet', '○'],
  time: ['note', '◔'],
  money: ['done', '$'],
};

/** A section: its title with count, hint and the crsp command of the real page. */
export function Sec({
  head,
  children,
  cli,
}: {
  head: SectionHead;
  children: ReactNode;
  cli: string;
}) {
  return (
    <section aria-labelledby={`pm-${head.id}`}>
      <h2 id={`pm-${head.id}`}>
        {head.title}
        {head.count === null ? '' : ` ${head.count}`}
      </h2>
      {head.hint ? <p className="pm-muted">{head.hint}</p> : null}
      {head.cli ? (
        <p className="pm-cli">
          <span className="pm-muted">{cli}</span> <code>{head.cli}</code>
        </p>
      ) : null}
      {children}
    </section>
  );
}

function Link2({ item, href }: { item: PageLink; href: P['href'] }) {
  if (item.screen === null)
    return (
      <span className="pm-btn" aria-disabled="true">
        {item.label}
      </span>
    );
  return (
    <Link className="pm-btn" to={href(item.screen)}>
      {item.label}
    </Link>
  );
}

export function TileList({ tiles, href }: { tiles: readonly Tile[]; href: P['href'] }) {
  return (
    <dl className="pm-tiles">
      {tiles.map((t) => (
        <div key={t.id}>
          <dt>{t.label}</dt>
          <dd className="pm-num">
            {t.value}
            {t.unit ? ` ${t.unit}` : ''}
          </dd>
          {t.note ? <dd className="pm-muted pm-tiles__note">{t.note}</dd> : null}
          {t.link ? (
            <dd className="pm-tiles__link">
              <Link2 item={t.link} href={href} />
            </dd>
          ) : null}
        </div>
      ))}
    </dl>
  );
}

function MeterBar({ m }: { m: Meter }) {
  return (
    <div className="pm-load" style={{ '--load': m.percent ?? 0 } as CSSProperties}>
      <span className="pm-load__text">
        {m.label} {m.text}
      </span>
      <span className="pm-load__track" aria-hidden="true">
        <span className="pm-load__fill" />
      </span>
    </div>
  );
}

function Tbl({
  caption,
  columns,
  rows,
  rowKey,
}: {
  caption: string;
  columns: readonly Column[];
  rows: readonly ReactNode[][];
  rowKey: (i: number) => string;
}) {
  return (
    <table className="pm-table">
      <caption className="kit-sr">{caption}</caption>
      <thead>
        <tr>
          {columns.map((c) => (
            <th key={c.id} scope="col">
              {c.label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((cells, i) => (
          <tr key={rowKey(i)}>
            {cells.map((cell, j) =>
              j === 0 ? (
                <th key={j} scope="row" data-label={columns[j]?.label}>
                  {cell}
                </th>
              ) : (
                <td key={j} data-label={columns[j]?.label}>
                  {cell}
                </td>
              ),
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function ToneTag({ tone, children }: { tone: Tone; children: ReactNode }) {
  const [t, g] = TONE[tone];
  return (
    <Tag tone={t} glyph={g}>
      {children}
    </Tag>
  );
}

function Seg({
  label,
  options,
}: {
  label: string;
  options: readonly {
    id: string;
    label: string;
    count?: number | null;
    current: boolean;
  }[];
}) {
  const [cur, setCur] = useState(options.find((o) => o.current)?.id ?? options[0]?.id);
  return (
    <div role="group" aria-label={label} className="pm-seg">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          aria-pressed={cur === o.id}
          onClick={() => setCur(o.id)}
        >
          {o.label}
          {o.count == null ? '' : ` ${o.count}`}
        </button>
      ))}
    </div>
  );
}

// ------------------------------------------------------------------------------ Setup > Machines: ONE list

export function MachinesList({ data, ui, href }: P) {
  const m = data.machinesList;
  const cli = ui.shell.cli;
  return (
    <>
      <div className="pm-row">
        <p className="pm-muted">{m.countText}</p>
        <Link2 item={m.primary} href={href} />
      </div>
      <Seg label={m.chips.label} options={m.chips.chips} />
      <label className="pm-search">
        <span className="kit-sr">{m.search}</span>
        <span aria-hidden="true">/</span>
        <input type="search" placeholder={m.search} />
      </label>
      <Sec head={m.section} cli={cli}>
        {m.rows.length === 0 ? (
          <p>{m.empty}</p>
        ) : (
          <Tbl
            caption={m.caption}
            columns={m.columns}
            rowKey={(i) => m.rows[i]!.id}
            rows={m.rows.map((r) => [
              <Link key="l" to={href('machine')}>
                {r.name}
              </Link>,
              r.system,
              <div key="p" className="pm-sizes">
                <MeterBar m={r.poolCpu} />
                <MeterBar m={r.poolMemory} />
              </div>,
              r.budget,
              r.state,
              <Link2 key="a" item={r.action} href={href} />,
            ])}
          />
        )}
      </Sec>
    </>
  );
}

// ------------------------------------------------------------------------------ Setup > Machines > one machine

function BlockView({ b }: { b: Block }) {
  switch (b.kind) {
    case 'facts':
      return (
        <dl className="pm-facts">
          {b.rows.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd className="pm-num">{v}</dd>
            </div>
          ))}
        </dl>
      );
    case 'text':
      return <p className={b.muted ? 'pm-muted' : undefined}>{b.text}</p>;
    case 'tiles':
      return (
        <dl className="pm-tiles">
          {b.tiles.map((t) => (
            <div key={t.id}>
              <dt>{t.label}</dt>
              <dd className="pm-num">
                {t.value}
                {t.unit ? ` ${t.unit}` : ''}
              </dd>
              {t.note ? <dd className="pm-muted pm-tiles__note">{t.note}</dd> : null}
            </div>
          ))}
        </dl>
      );
    case 'table':
      return (
        <Tbl
          caption={b.caption}
          columns={b.columns}
          rowKey={(i) => `${b.caption}-${i}`}
          rows={b.rows.map((r) => [...r])}
        />
      );
    case 'choice':
      return (
        <fieldset className="pm-field">
          <legend>{b.label}</legend>
          {b.options.map((o) => (
            <label key={o.label} className="pm-choice">
              <input type="radio" name={b.label} defaultChecked={o.selected} />
              <span>
                {o.label}
                {o.help ? <span className="pm-muted"> {o.help}</span> : null}
              </span>
            </label>
          ))}
        </fieldset>
      );
    case 'field':
      return (
        <label className="pm-field pm-field--line">
          <span>{b.label}</span>
          <input type="text" defaultValue={b.value} size={8} />
          {b.unit ? <span>{b.unit}</span> : null}
          {b.help ? <span className="pm-muted">{b.help}</span> : null}
        </label>
      );
    case 'switch':
      return (
        <label className="pm-choice">
          <input type="checkbox" defaultChecked={b.on} />
          <span>
            {b.label} <span className="pm-muted">{b.text}</span>
          </span>
        </label>
      );
    case 'check':
      return (
        <label className="pm-choice">
          <input type="checkbox" defaultChecked={b.checked} />
          <span>
            {b.label}
            {b.help ? <span className="pm-muted"> {b.help}</span> : null}
          </span>
        </label>
      );
    case 'button':
      return (
        <p>
          <button type="button" className="pm-btn" data-danger={b.danger}>
            {b.label}
          </button>
        </p>
      );
  }
}

export function MachinePage({ data }: P) {
  const m = data.machinePage;
  return (
    <>
      <div className="pm-bar">
        <p className="pm-muted">{m.hint}</p>
        <button type="button" className="pm-btn pm-btn--primary">
          {m.stop}
        </button>
      </div>
      {m.sections.map((s) => (
        <section key={s.id} aria-labelledby={`pm-ms-${s.id}`} className="pm-block">
          <h2 id={`pm-ms-${s.id}`}>{s.title}</h2>
          {s.blocks.map((b, i) => (
            <BlockView key={`${s.id}-${i}`} b={b} />
          ))}
        </section>
      ))}
      <div className="pm-savebar">
        <span className="pm-muted">{m.saveBar.unsaved}</span>
        <button type="button" className="pm-btn" disabled>
          {m.saveBar.cancel}
        </button>
        <button type="button" className="pm-btn pm-btn--primary" disabled>
          {m.saveBar.save}
        </button>
      </div>
    </>
  );
}

// ------------------------------------------------------------------------------ Pool > Overview

export function PoolScreen(props: P) {
  const { data, ui, href } = props;
  const o = data.pool;
  const cli = ui.shell.cli;
  const s = ui.steps;
  const [view, setView] = useState<'tree' | 'board'>('tree');
  return (
    <>
      <TileList tiles={o.tiles} href={href} />
      <PartsLive env={props}>
        <section aria-labelledby="pm-views" className="pm-views">
          <div className="pm-row">
            <h2 id="pm-views" className="kit-sr">
              {ui.graph.title}
            </h2>
            <div role="group" aria-label={s.view.label} className="pm-seg">
              <button
                type="button"
                aria-pressed={view === 'tree'}
                onClick={() => setView('tree')}
              >
                {ui.graph.title}
              </button>
              <button
                type="button"
                aria-pressed={view === 'board'}
                onClick={() => setView('board')}
              >
                {s.title}
              </button>
            </div>
          </div>
          {view === 'tree' ? (
            <PoolTree env={props} id="pm-tree" />
          ) : (
            <StepBoard env={props} scope="overview" id="pm-board-pool" bare />
          )}
        </section>
      </PartsLive>
      <Sec head={o.machines} cli={cli}>
        {o.machines.rows.length === 0 ? (
          <p>{o.machines.empty}</p>
        ) : (
          <Tbl
            caption={o.machines.caption}
            columns={o.machines.columns}
            rowKey={(i) => o.machines.rows[i]!.id}
            rows={o.machines.rows.map((r) => [
              <Link key="l" to={href('machine')}>
                {r.name}
              </Link>,
              r.state,
              r.slots,
              <>
                {r.now} {r.why}
              </>,
            ])}
          />
        )}
      </Sec>
      <Sec head={o.queuePlan} cli={cli}>
        <p>
          <Link2 item={o.queuePlan.link} href={href} />
        </p>
        {o.queuePlan.rows.length === 0 ? (
          <p>{o.queuePlan.empty}</p>
        ) : (
          <Tbl
            caption={o.queuePlan.caption}
            columns={o.queuePlan.columns}
            rowKey={(i) => o.queuePlan.rows[i]!.id}
            rows={o.queuePlan.rows.map((r) => [
              r.position,
              <>
                <code>{r.job}</code> {r.repository} {r.runId}
              </>,
              <>
                {r.why} {r.needsYou ? <ToneTag tone="warn">{r.needsYou}</ToneTag> : null}
              </>,
              r.start,
              r.place,
            ])}
          />
        )}
      </Sec>
      <Sec head={o.running} cli={cli}>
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
              <ToneTag key="s" tone={r.tone}>
                {r.state}
              </ToneTag>,
              r.timer,
            ])}
          />
        )}
      </Sec>
      <Sec head={o.routing} cli={cli}>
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
      </Sec>
    </>
  );
}

// ------------------------------------------------------------------------------ Setup > Pool setup

export function RepositoriesScreen({ data, ui, href }: P) {
  const r = data.repoSetup;
  const cli = ui.shell.cli;
  return (
    <>
      <TileList tiles={r.tiles} href={href} />
      <p className="pm-note">
        <span>{r.note.text}</span>
        <button type="button" className="pm-btn">
          {r.note.action}
        </button>
      </p>
      {r.groups.map((g) =>
        g.rows.length === 0 && g.id === 'needs-you' ? null : (
          <Sec key={g.id} head={g.section} cli={cli}>
            {g.action ? (
              <p>
                <button
                  type="button"
                  className="pm-btn"
                  disabled
                  title={g.action.locked ?? undefined}
                >
                  {g.action.label}
                </button>
              </p>
            ) : null}
            {g.rows.length === 0 ? (
              <p>{g.empty}</p>
            ) : (
              <ul className="pm-ticks">
                {g.rows.map((row) => (
                  <li key={row.id}>
                    <label className="pm-choice">
                      <input type="checkbox" disabled={row.locked !== null} />
                      <span>
                        {row.name}
                        {row.aside ? (
                          <span className="pm-muted"> {row.aside}</span>
                        ) : null}
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            )}
          </Sec>
        ),
      )}
      <div className="pm-savebar">
        <span className="pm-muted">{r.actionBar.selected}</span>
        <button type="button" className="pm-btn">
          {r.actionBar.add}
        </button>
        <button
          type="button"
          className="pm-btn pm-btn--primary"
          disabled
          title={r.actionBar.locked}
        >
          {r.actionBar.primary}
        </button>
      </div>
      <Sec head={r.githubApp} cli={cli}>
        <dl className="pm-facts">
          {r.githubApp.facts.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      </Sec>
      <Sec head={r.switchPane} cli={cli}>
        <p>{r.switchPane.text}</p>
        <p>
          <button type="button" className="pm-btn">
            {r.switchPane.button}
          </button>
        </p>
      </Sec>
    </>
  );
}

// ------------------------------------------------------------------------------ Analytics > Suggestions

export function SuggestionsScreen({ data, ui }: P) {
  const s = data.suggestions;
  const cli = ui.shell.cli;
  return (
    <>
      <Seg label={s.views.label} options={s.views.options} />
      <Seg label={s.projects.label} options={s.projects.chips} />
      <Sec head={s.section} cli={cli}>
        {s.rows.length === 0 ? (
          <p>{s.empty}</p>
        ) : (
          <Tbl
            caption={s.caption}
            columns={s.columns}
            rowKey={(i) => s.rows[i]!.id}
            rows={s.rows.map((r) => [
              r.rank,
              <>
                <strong>{r.title}</strong>
                <br />
                <span className="pm-muted">
                  {r.fixLabel} {r.fix}
                </span>
              </>,
              r.sure,
              r.saves,
              r.who,
            ])}
          />
        )}
      </Sec>
      <p>
        <button type="button" className="pm-btn pm-btn--primary">
          {s.primary}
        </button>
      </p>
    </>
  );
}

// ------------------------------------------------------------------------------ run and runner

export function RunScreen(props: P) {
  const [q] = useSearchParams();
  return (
    <section className="pm-block pm-board">
      <StepBoard
        env={props}
        scope="run"
        subject={q.get('run') ?? undefined}
        id="pm-board-run"
      />
    </section>
  );
}

export function RunnerScreen(props: P) {
  const [q] = useSearchParams();
  const runner = q.get('runner') ?? undefined;
  const machine = runner?.replace(/-r\d+$/, '') ?? 'm-linux-1';
  return (
    <PartsLive env={props}>
      <section className="pm-block pm-board">
        <StepBoard env={props} scope="runner" subject={runner} id="pm-board-runner" />
      </section>
      <section className="pm-block pm-board">
        <StepBoard env={props} scope="machine" subject={machine} id="pm-board-machine" />
      </section>
    </PartsLive>
  );
}
