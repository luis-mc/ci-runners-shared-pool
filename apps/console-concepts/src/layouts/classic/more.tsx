// Setup > Pool setup (`repositories`) and Analytics > Suggestions.
import { useState } from 'react';
import { ActionBar, Mark, Pane, TileRow, Meter10 } from './kit.tsx';
import type { Body } from './types.ts';
import type { RepoGroup, RepoRow } from '../../data.ts';

function TickRow({ row, on, toggle }: { row: RepoRow; on: boolean; toggle: () => void }) {
  const hid = `cl-lock-${row.id}`;
  return (
    <li className="cl-tick">
      <label className="cl-opt">
        <input
          type="checkbox"
          checked={on}
          disabled={row.locked !== null}
          aria-describedby={row.locked ? hid : undefined}
          onChange={toggle}
        />
        <span className="cl-name">{row.name}</span>
        {row.aside ? (
          <span className="cl-tick__aside">
            <Mark role="waiting" glyph="◷">
              {row.aside}
            </Mark>
          </span>
        ) : null}
      </label>
      {row.locked ? (
        <p id={hid} className="cl-dim cl-small cl-tick__why">
          {row.locked}
        </p>
      ) : null}
    </li>
  );
}

export const Repositories: Body = (p) => {
  const { data, href } = p;
  const r = data.repoSetup;
  const [sel, setSel] = useState<readonly string[]>([]);
  const toggle = (id: string) =>
    setSel((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]));
  const group = (id: RepoGroup['id']) => r.groups.find((g) => g.id === id);
  const needs = group('needs-you');
  const using = group('using');
  const not = group('not-using');
  const selectedIn = (g: RepoGroup) => g.rows.some((x) => sel.includes(x.id));

  const tickPane = (g: RepoGroup, n: number, tone?: 'waiting') => {
    const enabled = selectedIn(g);
    const lockId = `cl-act-${g.id}`;
    return (
      <Pane
        n={n}
        title={g.section.title}
        count={g.section.count}
        cli={g.section.cli}
        tone={tone}
        actions={
          g.action ? (
            <>
              <button
                type="button"
                className="cl-btn"
                disabled={!enabled}
                aria-describedby={enabled ? undefined : lockId}
              >
                {g.action.label}
              </button>
              {enabled || !g.action.locked ? null : (
                <span id={lockId} className="cl-sr">
                  {g.action.locked}
                </span>
              )}
            </>
          ) : null
        }
      >
        {g.rows.length === 0 ? (
          <p className="cl-empty">{g.empty}</p>
        ) : (
          <ul className="cl-ticks">
            {g.rows.map((row) => (
              <TickRow
                key={row.id}
                row={row}
                on={sel.includes(row.id)}
                toggle={() => toggle(row.id)}
              />
            ))}
          </ul>
        )}
        {g.action && !enabled && g.action.locked ? (
          <p className="cl-dim cl-small">{g.action.locked}</p>
        ) : null}
      </Pane>
    );
  };

  const count = r.actionBar.selected.replace(/\d+/, String(sel.length));
  return (
    <div className="cl-grid">
      <div className="cl-c12">
        <TileRow tiles={r.tiles} href={href} className="cl-tiles--four" />
      </div>
      <div className="cl-c12">
        <p className="cl-note">
          <span aria-hidden="true" data-role="note">
            ●
          </span>{' '}
          <span className="cl-dim">{r.note.text}</span>{' '}
          <button type="button" className="cl-btn cl-btn--text">
            {r.note.action}
          </button>
        </p>
      </div>
      {needs ? (
        <div className="cl-c12">
          {needs.rows.length === 0 ? (
            <Pane
              n={1}
              title={needs.section.title}
              count={0}
              fold={{ summary: `✓ ${p.ui.empty.needsYou}` }}
            >
              <p className="cl-empty">{p.ui.empty.needsYou}</p>
            </Pane>
          ) : (
            tickPane(needs, 1, 'waiting')
          )}
        </div>
      ) : null}
      {using ? <div className="cl-c6">{tickPane(using, 2)}</div> : null}
      {not ? <div className="cl-c6">{tickPane(not, 3)}</div> : null}
      <div className="cl-c6">
        <Pane n={4} title={r.githubApp.title} cli={r.githubApp.cli}>
          <dl className="cl-facts">
            {r.githubApp.facts.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </Pane>
      </div>
      <div className="cl-c6">
        <Pane n={5} title={r.switchPane.title} cli={r.switchPane.cli}>
          <p className="cl-prose">{r.switchPane.text}</p>
          <p>
            <button type="button" className="cl-btn">
              {r.switchPane.button}
            </button>
          </p>
        </Pane>
      </div>
      <ActionBar>
        <span className="cl-save">
          <span className="cl-dim">{count}</span>
          <button type="button" className="cl-btn">
            {r.actionBar.add}
          </button>
          <button
            type="button"
            className="cl-btn cl-btn--primary"
            disabled={sel.length === 0}
            aria-describedby={sel.length === 0 ? 'cl-primary-lock' : undefined}
          >
            {r.actionBar.primary}
          </button>
          {sel.length === 0 ? (
            <span id="cl-primary-lock" className="cl-sr">
              {r.actionBar.locked}
            </span>
          ) : null}
        </span>
      </ActionBar>
    </div>
  );
};

const SURE = { sure: ['✓', 'ok'], likely: ['≈', 'note'] } as const;

export const Suggestions: Body = (p) => {
  const { data } = p;
  const s = data.suggestions;
  const [chip, setChip] = useState(s.projects.chips.find((c) => c.current)?.id ?? '');
  const [view, setView] = useState(s.views.options.find((o) => o.current)?.id ?? '');
  const max = Math.max(1, ...s.rows.map((r) => r.minutes));
  const rows = s.rows.filter(
    (r) =>
      chip === s.projects.chips[0]?.id ||
      r.repository === s.projects.chips.find((c) => c.id === chip)?.label,
  );
  return (
    <>
      <div className="cl-tool">
        <div role="group" aria-label={s.projects.label} className="cl-chiprow">
          {s.projects.chips.map((c) => (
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
      </div>
      {s.rows.length === 0 ? (
        <Pane n={1} title={s.section.title} count={0} fold={{ summary: `✓ ${s.empty}` }}>
          <p className="cl-empty">{s.empty}</p>
        </Pane>
      ) : (
        <Pane
          n={1}
          title={s.section.title}
          count={s.section.count}
          cli={s.section.cli}
          hint={s.section.hint}
          actions={
            <span role="group" aria-label={s.views.label} className="cl-seg">
              {s.views.options.map((o) => (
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
            </span>
          }
        >
          <table className="cl-table cl-table--sugg">
            <caption className="cl-sr">{s.caption}</caption>
            <thead>
              <tr>
                {s.columns.map((c) => (
                  <th key={c.id} scope="col">
                    {c.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => {
                const [glyph, role] = SURE[r.sure as keyof typeof SURE] ?? [
                  '?',
                  'text-2',
                ];
                const lead = i === 0;
                return (
                  <tr key={r.id} data-lead={lead ? 'true' : undefined}>
                    <th scope="row" data-label={s.columns[0]?.label} className="cl-rank">
                      {r.rank}
                    </th>
                    <td data-label={s.columns[1]?.label}>
                      <strong className="cl-name">{r.title}</strong>
                      <span className="cl-dim cl-fix">
                        {r.fixLabel} {r.fix}
                      </span>
                    </td>
                    <td data-label={s.columns[2]?.label}>
                      <Mark role={role} glyph={glyph}>
                        {r.sure}
                      </Mark>
                    </td>
                    <td data-label={s.columns[3]?.label}>
                      <span>{r.saves}</span>
                      <Meter10
                        m={{ label: r.saves, text: '', percent: (r.minutes / max) * 100 }}
                      />
                    </td>
                    <td data-label={s.columns[4]?.label}>{r.who}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Pane>
      )}
      {s.rows.length > 0 ? (
        <ActionBar>
          <button type="button" className="cl-btn cl-btn--primary">
            {s.primary}
          </button>
        </ActionBar>
      ) : null}
    </>
  );
};
