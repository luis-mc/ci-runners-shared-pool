// Gate Board: the Setup screens (Machines, one machine, Pool setup) and Analytics > Suggestions. Setup configures and
// shows no live job, no slot cell, no ticket (rule 1). Words come from data.ts and pages.ts.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { Block } from '../../data.ts';
import { Bar, type P } from './trace.tsx';
import {
  FootBar,
  LinkButton,
  Panel,
  Primary,
  Segmented,
  State,
  Table,
  Toggles,
  machineMark,
} from './ui.tsx';

// ---------------------------------------------------------------------------------------------- setup > machines

export function Machines(p: P) {
  const { data } = p;
  const m = data.machinesList;
  const [q, setQ] = useState('');
  const [chip, setChip] = useState(m.chips.chips.find((c) => c.current)?.id ?? 'all');
  const stateOf = (word: string) =>
    Object.entries(p.ui.machineState).find(([, w]) => w === word)?.[0] ?? '';
  const rows = m.rows.filter((r) => {
    if (chip === 'online' && !['online', 'busy'].includes(stateOf(r.state))) return false;
    if (chip === 'drained' && stateOf(r.state) !== 'drained') return false;
    if (chip === 'offline' && stateOf(r.state) !== 'offline') return false;
    return q === '' || r.name.toLowerCase().includes(q.toLowerCase());
  });
  return (
    <div className="gb-stack">
      <div className="gb-tool">
        <input
          className="gb-input gb-tool__search"
          type="search"
          aria-label={m.search}
          placeholder={m.search}
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <div role="group" aria-label={m.chips.label} className="gb-toggles">
          {m.chips.chips.map((c) => (
            <button
              key={c.id}
              type="button"
              className="gb-toggle"
              aria-pressed={chip === c.id}
              onClick={() => setChip(c.id)}
            >
              {c.label}
              {c.count !== null ? <span className="gb-toggle__n"> {c.count}</span> : null}
            </button>
          ))}
        </div>
        <span className="gb-dim gb-tool__count">{m.countText}</span>
        <Primary to={m.primary.screen ? p.href(m.primary.screen) : null}>
          {m.primary.label}
        </Primary>
      </div>
      <Panel
        id="gb-machines"
        title={m.section.title}
        count={m.section.count}
        cli={m.section.cli}
        flush
      >
        {rows.length === 0 ? (
          <div className="gb-pad">
            <p>{m.empty}</p>
          </div>
        ) : (
          <Table
            caption={m.caption}
            columns={m.columns}
            className="gb-table--machines"
            rows={rows.map((r) => {
              const mk = machineMark(p, r.state);
              return {
                id: r.id,
                cells: [
                  <Link key="n" className="gb-data gb-strong" to={p.href('machine')}>
                    {r.name}
                  </Link>,
                  <span key="s" className="gb-dim">
                    {r.system}
                  </span>,
                  <span key="p" className="gb-poolsize">
                    <Bar m={r.poolCpu} />
                    <Bar m={r.poolMemory} />
                  </span>,
                  <span key="b" className="gb-data">
                    {r.budget}
                  </span>,
                  <State key="st" tone={mk.tone} glyph={mk.glyph}>
                    {r.state}
                  </State>,
                  <LinkButton key="a" item={r.action} p={p} />,
                ],
              };
            })}
          />
        )}
      </Panel>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------- setup > one machine

function BlockView({
  b,
  p,
  all,
  onAll,
}: {
  b: Block;
  p: P;
  all: boolean;
  onAll: () => void;
}) {
  switch (b.kind) {
    case 'facts':
      return (
        <dl className="gb-facts">
          {b.rows.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd className="gb-data">{v}</dd>
            </div>
          ))}
        </dl>
      );
    case 'text':
      return <p className={b.muted ? 'gb-dim' : undefined}>{b.text}</p>;
    case 'tiles':
      return (
        <div className="gb-panel gb-panel--counters gb-panel--inner">
          <ul
            className="gb-counters"
            style={{ '--n': b.tiles.length } as React.CSSProperties}
          >
            {b.tiles.map((t) => (
              <li key={t.id} className="gb-counter" data-tone="ok">
                <span>
                  <span className="gb-counter__l">{t.label}</span>
                  <span className="gb-counter__v">
                    {t.value}
                    {t.unit ? <span className="gb-counter__u"> {t.unit}</span> : null}
                  </span>
                  {t.note ? <span className="gb-counter__note">{t.note}</span> : null}
                </span>
              </li>
            ))}
          </ul>
        </div>
      );
    case 'table': {
      const rows = all ? b.rows : b.rows.slice(0, 5);
      return (
        <>
          <Table
            caption={b.caption}
            columns={b.columns}
            rows={rows.map((r, i) => ({
              id: `${b.caption}-${i}`,
              cells: r.map((c, j) => (
                <span key={j} className={j === 0 ? 'gb-data' : undefined}>
                  {c}
                </span>
              )),
            }))}
          />
          {b.rows.length > 5 && !all ? (
            <p>
              <button type="button" className="gb-textbtn" onClick={onAll}>
                {p.ui.actions.seeAll}
              </button>
            </p>
          ) : null}
        </>
      );
    }
    case 'choice': {
      const four = b.options.length === 4;
      if (four)
        return (
          <fieldset className="gb-set">
            <legend>{b.label}</legend>
            <div className="gb-seg gb-seg--radio">
              {b.options.map((o) => (
                <label key={o.label} className="gb-seg__r">
                  <input type="radio" name={b.label} defaultChecked={o.selected} />
                  <span>
                    <span aria-hidden="true" className="gb-seg__tick">
                      ✓{' '}
                    </span>
                    {o.label}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        );
      return (
        <fieldset className="gb-set">
          <legend>{b.label}</legend>
          {b.options.map((o) => (
            <label key={o.label} className="gb-radio">
              <input type="radio" name={b.label} defaultChecked={o.selected} />
              <span>
                <span className="gb-strong">{o.label}</span>
                {o.help ? <span className="gb-dim gb-radio__help">{o.help}</span> : null}
              </span>
            </label>
          ))}
        </fieldset>
      );
    }
    case 'field':
      return (
        <label className="gb-field gb-field--inline">
          <span>{b.label}</span>
          <span>
            <input
              className="gb-input gb-input--num"
              type="text"
              defaultValue={b.value}
              size={6}
            />
            {b.unit ? <span className="gb-data">{b.unit}</span> : null}
          </span>
          {b.help ? <span className="gb-dim gb-field__help">{b.help}</span> : null}
        </label>
      );
    case 'switch':
      return (
        <label className="gb-switch">
          <input type="checkbox" role="switch" defaultChecked={b.on} />
          <span>
            <span className="gb-strong">{b.label}</span>
            <span className="gb-dim"> {b.text}</span>
          </span>
        </label>
      );
    case 'check':
      return (
        <label className="gb-check">
          <input type="checkbox" defaultChecked={b.checked} />
          <span>
            {b.label}
            {b.help ? <span className="gb-dim gb-radio__help">{b.help}</span> : null}
          </span>
        </label>
      );
    case 'button':
      return (
        <p>
          <button type="button" className={`gb-btn ${b.danger ? 'gb-btn--danger' : ''}`}>
            {b.label}
          </button>
        </p>
      );
  }
}

export function Machine(p: P) {
  const { data } = p;
  const m = data.machinePage;
  const sysRow = data.machinesList.rows.find((r) => r.id === m.machineId);
  const [dirty, setDirty] = useState(false);
  const [gen, setGen] = useState(0);
  const [all, setAll] = useState(false);
  const [now, setNow] = useState(m.sections[0]?.id ?? '');
  const refs = useRef(new Map<string, HTMLElement>());
  const lock = useRef(false);

  useEffect(() => {
    const obs = new IntersectionObserver(
      (entries) => {
        if (lock.current) return;
        const top = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (top) setNow(top.target.getAttribute('data-section') ?? '');
      },
      { rootMargin: '-60px 0px -65% 0px' },
    );
    refs.current.forEach((el) => obs.observe(el));
    return () => obs.disconnect();
  }, []);

  const go = (id: string) => {
    setNow(id);
    lock.current = true;
    document.getElementById(`gb-sec-${id}`)?.scrollIntoView({ block: 'start' });
    window.setTimeout(() => (lock.current = false), 600);
  };
  const machineName = data.pages.machine.title;
  const danger = (id: string) => id === 'remove';
  return (
    <div className="gb-stack">
      <div className="gb-tool">
        <span className="gb-dim gb-data">{sysRow?.system}</span>
        <span className="gb-dim gb-tool__hint">{m.hint}</span>
        <button type="button" className="gb-btn gb-tool__end">
          {m.stop}
        </button>
      </div>
      <div className="gb-two">
        <nav className="gb-secnav" aria-label={machineName}>
          <ol>
            {m.sections.map((s, i) => (
              <li key={s.id}>
                <button
                  type="button"
                  aria-current={now === s.id ? 'true' : undefined}
                  onClick={() => go(s.id)}
                >
                  <span className="gb-data">{i + 1}</span> {s.title}
                </button>
              </li>
            ))}
          </ol>
        </nav>
        <select
          className="gb-input gb-secselect"
          aria-label={machineName}
          value={now}
          onChange={(e) => go(e.target.value)}
        >
          {m.sections.map((s, i) => (
            <option key={s.id} value={s.id}>
              {i + 1} {s.title}
            </option>
          ))}
        </select>
        <div className="gb-secs" key={gen} onChange={() => setDirty(true)}>
          {m.sections.map((s) => (
            <div
              key={s.id}
              id={`gb-sec-${s.id}`}
              data-section={s.id}
              ref={(el) => {
                if (el) refs.current.set(s.id, el);
                else refs.current.delete(s.id);
              }}
            >
              <Panel
                id={`gb-s-${s.id}`}
                title={s.title}
                alert={danger(s.id) ? 'problem' : false}
              >
                {s.blocks.map((b, i) => (
                  <BlockView
                    key={`${s.id}-${i}`}
                    b={b}
                    p={p}
                    all={all}
                    onAll={() => setAll(true)}
                  />
                ))}
              </Panel>
            </div>
          ))}
        </div>
      </div>
      {dirty ? (
        <FootBar>
          <p className="gb-savebar">
            <span className="gb-state" data-tone="waiting">
              <span aria-hidden="true">◷</span> {m.saveBar.unsaved}
            </span>
            <span className="gb-savebar__btns">
              <button
                type="button"
                className="gb-btn"
                onClick={() => {
                  setDirty(false);
                  setGen((g) => g + 1);
                }}
              >
                {m.saveBar.cancel}
              </button>
              <button
                type="button"
                className="gb-btn gb-btn--primary"
                onClick={() => setDirty(false)}
              >
                {m.saveBar.save}
              </button>
            </span>
          </p>
        </FootBar>
      ) : null}
    </div>
  );
}

// ---------------------------------------------------------------------------------------------- setup > pool setup

export function Repositories(p: P) {
  const r = p.data.repoSetup;
  const [ticked, setTicked] = useState<ReadonlySet<string>>(new Set());
  const flip = (id: string) =>
    setTicked((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const order = ['needs-you', 'using', 'not-using'] as const;
  return (
    <div className="gb-stack">
      <section className="gb-panel gb-panel--counters" aria-label={r.githubApp.title}>
        <ul
          className="gb-counters"
          style={{ '--n': r.tiles.length } as React.CSSProperties}
        >
          {r.tiles.map((t) => (
            <li
              key={t.id}
              className="gb-counter"
              data-tone={t.tone === 'ok' ? 'ok' : 'waiting'}
            >
              <span>
                <span className="gb-counter__l">{t.label}</span>
                <span className="gb-counter__v">
                  <span aria-hidden="true">{t.tone === 'ok' ? '✓' : '◷'}</span> {t.value}
                </span>
                {t.note ? <span className="gb-counter__note">{t.note}</span> : null}
              </span>
            </li>
          ))}
        </ul>
      </section>
      <p className="gb-panel gb-note">
        <span aria-hidden="true" className="gb-state" data-tone="note">
          ●
        </span>{' '}
        <span>{r.note.text}</span>{' '}
        <button type="button" className="gb-textbtn">
          {r.note.action}
        </button>
      </p>
      <div className="gb-three">
        {order.map((id) => {
          const g = r.groups.find((x) => x.id === id);
          if (!g) return null;
          const mine = g.rows.filter((x) => ticked.has(x.id)).length;
          return (
            <Panel
              key={g.id}
              id={`gb-g-${g.id}`}
              title={g.section.title}
              count={g.section.count}
              alert={g.id === 'needs-you' && g.rows.length > 0 ? 'waiting' : false}
              tools={
                g.action ? (
                  <button
                    type="button"
                    className="gb-btn"
                    disabled={mine === 0}
                    title={mine === 0 ? (g.action.locked ?? undefined) : undefined}
                  >
                    {g.action.label}
                  </button>
                ) : null
              }
            >
              {g.rows.length === 0 ? (
                <p className="gb-empty">
                  <span aria-hidden="true">✓</span> {g.empty}
                </p>
              ) : (
                <ul className="gb-ticks">
                  {g.rows.map((row) => (
                    <li key={row.id}>
                      <label className="gb-tick">
                        <input
                          type="checkbox"
                          disabled={row.locked !== null}
                          checked={ticked.has(row.id)}
                          onChange={() => flip(row.id)}
                        />
                        <span className="gb-data">{row.name}</span>
                        {row.aside ? (
                          <span className="gb-tick__aside">
                            <span aria-hidden="true">◷</span> {row.aside}
                          </span>
                        ) : null}
                      </label>
                      {row.locked ? (
                        <p className="gb-tick__locked">{row.locked}</p>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          );
        })}
      </div>
      <div className="gb-two-eq">
        <Panel id="gb-app" title={r.githubApp.title}>
          <dl className="gb-facts">
            {r.githubApp.facts.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </Panel>
        <Panel id="gb-switch" title={r.switchPane.title}>
          <p>{r.switchPane.text}</p>
          <p>
            <button type="button" className="gb-btn">
              {r.switchPane.button}
            </button>
          </p>
        </Panel>
      </div>
      <FootBar>
        <p className="gb-savebar">
          <span className="gb-data">
            {ticked.size} {r.actionBar.selected.replace(/^\d+\s*/, '')}
          </span>
          <span className="gb-savebar__btns">
            <button type="button" className="gb-btn">
              {r.actionBar.add}
            </button>
            <button
              type="button"
              className="gb-btn gb-btn--primary"
              disabled={ticked.size === 0}
              title={ticked.size === 0 ? r.actionBar.locked : undefined}
            >
              {r.actionBar.primary}
            </button>
          </span>
        </p>
      </FootBar>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------- analytics > suggestions

const SURE: Record<string, { glyph: string; tone: string }> = {
  sure: { glyph: '✓', tone: 'ok' },
  likely: { glyph: '≈', tone: 'note' },
  'a guess': { glyph: '?', tone: 'off' },
};

export function Suggestions(p: P) {
  const s = p.data.suggestions;
  const [view, setView] = useState(s.views.options.find((o) => o.current)?.id ?? '');
  const max = Math.max(1, ...s.rows.map((r) => r.minutes));
  const body: ReactNode =
    s.rows.length === 0 ? (
      <p className="gb-empty gb-pad">
        <span aria-hidden="true">✓</span> {s.empty}
      </p>
    ) : (
      <Table
        caption={s.caption}
        columns={s.columns.map((c) => ({ ...c, num: c.id === 'saves' }))}
        className="gb-table--sugg"
        rows={s.rows.map((r) => {
          const m = SURE[r.sure] ?? { glyph: '?', tone: 'off' };
          return {
            id: r.id,
            tone: r.rank === 1 ? 'first' : undefined,
            cells: [
              <span key="r" className="gb-data gb-rank">
                {r.rank}
              </span>,
              <span key="c">
                <span className="gb-strong">{r.title}</span>
                <span className="gb-sub">
                  {r.fixLabel} {r.fix}
                </span>
              </span>,
              <span key="s" className="gb-state" data-tone={m.tone}>
                <span aria-hidden="true">{m.glyph}</span> {r.sure}
              </span>,
              <span key="v" className="gb-saves">
                <span className="gb-data">{r.saves}</span>
                <span
                  className="gb-bar__track gb-bar__track--ok"
                  aria-hidden="true"
                  style={
                    { '--pct': `${(r.minutes / max) * 100}%` } as React.CSSProperties
                  }
                />
              </span>,
              r.who,
            ],
          };
        })}
      />
    );
  return (
    <div className="gb-stack">
      <div className="gb-tool">
        <Toggles label={s.projects.label} chips={s.projects.chips} />
        <Segmented
          label={s.views.label}
          value={view}
          onChange={setView}
          options={s.views.options}
        />
        <Primary onClick={() => undefined}>{s.primary}</Primary>
      </div>
      <Panel
        id="gb-sugg"
        title={s.section.title}
        count={s.section.count}
        hint={s.section.hint}
        cli={s.section.cli}
        flush
      >
        {body}
      </Panel>
    </div>
  );
}
