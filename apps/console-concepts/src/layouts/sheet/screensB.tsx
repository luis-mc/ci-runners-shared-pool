// Jobs, Setup > Repositories, Suggestions, Add a machine, Run, Runner and Settings > UX, drawn as worksheets.
import { useState, type CSSProperties, type ReactElement } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { TEXT_SIZE_STEPS } from '@crsp/ui';
import { StepBoard, PartsLive } from '../../parts/index.ts';
import type { WizardStateId } from '../../data.ts';
import { DEFAULT_THEME, usePrefs } from '../../kit/theme.tsx';
import { layoutBySlug } from '../registry.ts';
import { layoutPath } from '../../routes.ts';
import { THEMES, type ThemeSet } from '../../themes.ts';
import type { Host } from './index.tsx';
import {
  Cell,
  Row,
  parts,
  tableRows,
  type Col,
  type RowProps,
  type Tone,
} from './grid.tsx';
import {
  Btn,
  BtnLink,
  L,
  PL,
  Sheet,
  band,
  bandHead,
  blank,
  endSlot,
  goesTo,
  headRows,
  linkCell,
  totals,
  type SP,
} from './kit.tsx';

type R = ReactElement<RowProps>;

const JOB_GLYPH: Record<string, string> = {
  running: '●',
  queued: '◷',
  success: '✓',
  failed: '✗',
  cancelled: '○',
};
const jobTone = (t: string): Tone =>
  t === 'problem' ? 'problem' : t === 'warn' ? 'waiting' : t === 'off' ? 'off' : 'ok';

/** Chips as toggle cells, one row at 8 tracks and up, rows of three below. */
function chipRows(p: SP, key: string, chips: readonly ReactElement[], from = 0): R[] {
  const { n } = p;
  const per =
    n >= 12 ? chips.length : n >= 8 ? Math.min(chips.length, 4) : n === 6 ? 3 : 1;
  const out: R[] = [];
  for (let i = 0; i < chips.length; i += per) {
    const group = chips.slice(i, i + per);
    const sp =
      n === 2 ? [[0, 2] as [number, number]] : parts(n - from, group.length, from);
    out.push(
      <Row key={`${key}-${i}`}>
        {group.map((c, j) => (
          <Cell
            key={j}
            c={n === 2 ? 0 : sp[j]![0]}
            s={n === 2 ? 2 : sp[j]![1]}
            className="sh-chipcell"
          >
            {c}
          </Cell>
        ))}
      </Row>,
    );
  }
  return out;
}

// ---------------------------------------------------------------------------------------------- jobs

function useJobsRows(p: SP) {
  const { n, data } = p;
  const j = data.jobsList;
  const [search, setSearch] = useState('');
  const [on, setOn] = useState<readonly string[]>([]);
  const [view, setView] = useState(j.view.options.find((o) => o.current)?.id ?? '');
  const [more, setMore] = useState(false);
  const [why, setWhy] = useState<string | null>(null);
  const shown = j.rows.filter((r) => {
    const t = `${r.name} ${r.repository} ${r.runId} ${r.machine}`.toLowerCase();
    return t.includes(search.toLowerCase());
  });
  const rows: R[] = [
    ...headRows(p),
    blank('b0'),
    band(p, 'band', bandHead(j.section), { count: j.countText }),
  ];
  const stateChips = j.stateChips.chips.map((c) => (
    <Btn
      key={c.id}
      pressed={on.includes(c.id)}
      onClick={() =>
        setOn((v) => (v.includes(c.id) ? v.filter((x) => x !== c.id) : [...v, c.id]))
      }
    >
      {c.label}
      {c.count === null ? '' : ` ${c.count}`}
    </Btn>
  ));
  rows.push(...chipRows(p, 'sc', stateChips));
  const w = n === 2 ? 2 : Math.min(n, 4);
  const views = j.view.options.map((o) => (
    <Btn key={o.id} pressed={view === o.id} onClick={() => setView(o.id)}>
      {o.label}
    </Btn>
  ));
  rows.push(
    <Row key="search">
      <Cell c={0} s={w} edit>
        <label className="sh-lab">
          <span>{j.search.label}</span>
          <input
            type="search"
            value={search}
            placeholder={j.search.placeholder}
            onChange={(e) => setSearch(e.target.value)}
            tabIndex={-1}
          />
        </label>
      </Cell>
      {n >= 8
        ? parts(n - w, views.length, w).map(([c, s], i) => (
            <Cell key={i} c={c} s={s} className="sh-chipcell">
              {views[i]}
            </Cell>
          ))
        : null}
    </Row>,
  );
  if (n < 8) rows.push(...chipRows(p, 'vw', views));
  rows.push(
    <Row key="ftog">
      <Cell c={0} s={n}>
        <Btn pressed={more} onClick={() => setMore((v) => !v)}>
          {more ? j.filters.close : j.filters.open} · {j.filters.toggle}
        </Btn>
      </Cell>
    </Row>,
  );
  if (more)
    for (const f of j.filters.fields)
      rows.push(
        <Row key={`f-${f.id}`}>
          <Cell c={0} s={n === 2 ? 1 : 3} muted strong>
            {f.label}
          </Cell>
          <Cell
            c={n === 2 ? 1 : 3}
            s={n === 2 ? 1 : 3}
            edit
            text={`${f.label}: ${f.value}`}
          >
            <span>{f.value}</span>
          </Cell>
        </Row>,
      );
  else if (j.filters.summary.length)
    rows.push(
      <Row key="fsum">
        <Cell c={0} s={n} muted>
          {j.filters.summary.join(' · ')}
        </Cell>
      </Row>,
    );
  rows.push(
    <Row key="count">
      <Cell c={0} s={n} muted>
        {j.countText}
      </Cell>
    </Row>,
  );
  const [, , ...rest] = j.columns;
  void rest;
  const colLabel = (i: number) => j.columns[i]?.label ?? '';
  const cols: Col<(typeof j.rows)[number]>[] = [
    {
      id: 'job',
      label: colLabel(0),
      w: 4,
      rank: 1,
      grow: true,
      cell: (r) => (
        <>
          {r.name}
          <span className="sh-sub">
            {r.repository} {r.runId}
          </span>
        </>
      ),
      text: (r) => `${r.name} ${r.repository} ${r.runId}`,
    },
    {
      id: 'state',
      label: colLabel(1),
      w: 3,
      rank: 2,
      state: true,
      cell: (r) => (
        <span data-tone={jobTone(r.tone)}>
          {JOB_GLYPH[r.state] ?? '●'} {r.status}
        </span>
      ),
      text: (r) => r.status,
    },
    { id: 'machine', label: colLabel(2), w: 3, rank: 3, cell: (r) => <>{r.machine}</> },
    {
      id: 'start',
      label: colLabel(3),
      w: 2,
      rank: 4,
      right: true,
      cell: (r) => <>{r.start}</>,
    },
  ];
  rows.push(
    ...tableRows({
      n,
      cols,
      rows: shown,
      keyOf: (r) => r.id,
      prefix: 'jr',
      limits: [4, 3],
      mark: (r) => r.why !== null,
      fill: (r, c) => (c.state && r.tone === 'problem' ? 'problem' : undefined),
      after: (r) =>
        r.why
          ? [
              <Row key={`jw-${r.id}`} tint="waiting">
                <Cell c={0} s={n === 2 ? 2 : 2} muted strong>
                  <Btn
                    pressed={why === r.id}
                    onClick={() => setWhy(why === r.id ? null : r.id)}
                  >
                    {j.why}
                  </Btn>
                </Cell>
                {n > 2 ? (
                  <Cell c={2} s={n - 2} tone="waiting">
                    <span className="sh-measure">◷ {r.why}</span>
                  </Cell>
                ) : null}
              </Row>,
              ...(n === 2 && why === r.id
                ? [
                    <Row key={`jwt-${r.id}`} tint="waiting">
                      <Cell c={0} s={2} tone="waiting">
                        ◷ {r.why}
                      </Cell>
                    </Row>,
                  ]
                : []),
            ]
          : [],
    }),
  );
  rows.push(
    <Row key="foot">
      <Cell c={0} s={n === 2 ? 2 : n - 3} muted>
        {j.footer}
      </Cell>
      {n > 2 ? (
        <Cell c={n - 3} s={3}>
          <Btn>{j.export}</Btn>
        </Cell>
      ) : null}
    </Row>,
  );
  if (n === 2)
    rows.push(
      <Row key="foot2">
        <Cell c={0} s={2}>
          <Btn>{j.export}</Btn>
        </Cell>
      </Row>,
    );
  return { rows };
}

export function JobsScreen({ p }: { p: SP; host: Host }) {
  return <Sheet out={useJobsRows(p)} />;
}

// ---------------------------------------------------------------------------------------------- repositories

function useRepos(p: SP) {
  const { n, data } = p;
  const r = data.repoSetup;
  const [picked, setPicked] = useState<readonly string[]>([]);
  const rows: R[] = [
    ...headRows(p),
    blank('b0'),
    ...totals(p, 'tot', r.tiles),
    blank('b1'),
  ];
  rows.push(
    <Row key="note" tint="note">
      <Cell c={0} s={n === 2 ? 2 : n - 3} tone="note">
        <span className="sh-measure">◔ {r.note.text}</span>
      </Cell>
      {n > 2 ? (
        <Cell c={n - 3} s={3} text={r.note.action}>
          <Btn>{r.note.action}</Btn>
        </Cell>
      ) : null}
    </Row>,
  );
  if (n === 2)
    rows.push(
      <Row key="note2">
        <Cell c={0} s={2}>
          <Btn>{r.note.action}</Btn>
        </Cell>
      </Row>,
    );
  rows.push(blank('b2'));
  for (const g of r.groups) {
    rows.push(
      band(p, `g-${g.id}`, bandHead(g.section), {
        tint: g.id === 'needs-you' ? 'waiting' : undefined,
        glyph: g.id === 'needs-you' ? '◷' : undefined,
        noCli: !!g.action,
        right: g.action ? (
          <Btn disabled={!!g.action.locked} title={g.action.locked ?? undefined}>
            {g.action.label}
          </Btn>
        ) : undefined,
      }),
    );
    if (g.rows.length === 0)
      rows.push(
        <Row key={`e-${g.id}`}>
          <Cell c={0} s={n}>
            {g.empty}
          </Cell>
        </Row>,
      );
    for (const x of g.rows) {
      const on = picked.includes(x.id);
      const toggle = () =>
        setPicked((v) => (on ? v.filter((i) => i !== x.id) : [...v, x.id]));
      rows.push(
        <Row key={x.id} className={x.locked ? 'sh-off' : undefined}>
          <Cell
            c={0}
            s={n === 2 ? 2 : Math.max(4, n - (x.aside ? 5 : 2))}
            strong
            text={`${x.name}${x.locked ? `. ${x.locked}` : ''}`}
          >
            <button
              type="button"
              role="checkbox"
              aria-checked={on}
              className="sh-opt"
              tabIndex={-1}
              disabled={!!x.locked}
              onClick={toggle}
            >
              {on ? '[x]' : '[ ]'} {x.name}
            </button>
          </Cell>
          {x.aside && n > 2 ? (
            <Cell
              c={Math.max(4, n - 5)}
              s={5 - 0 > n - Math.max(4, n - 5) ? n - Math.max(4, n - 5) : 5}
              muted
            >
              {x.aside}
            </Cell>
          ) : null}
        </Row>,
      );
      if (n === 2 && x.aside)
        rows.push(
          <Row key={`${x.id}-a`}>
            <Cell c={0} s={2} muted>
              {x.aside}
            </Cell>
          </Row>,
        );
      if (x.locked && n >= 8) void 0;
    }
    rows.push(blank(`gb-${g.id}`));
  }
  const bar = r.actionBar;
  const dock = (
    <div className="sh-dockrow" data-kind="action">
      <span className="sh-dockrow__t">
        {picked.length} {bar.selected}
      </span>
      <Btn
        disabled={picked.length === 0}
        title={picked.length === 0 ? bar.locked : undefined}
      >
        {bar.add}
      </Btn>
      <Btn
        primary
        disabled={picked.length === 0}
        title={picked.length === 0 ? bar.locked : undefined}
      >
        {bar.primary}
      </Btn>
    </div>
  );
  rows.push(band(p, 'app', bandHead(r.githubApp), { noCli: false }));
  for (const [lab, val] of r.githubApp.facts)
    rows.push(
      <Row key={`app-${lab}`}>
        <Cell c={0} s={n >= 8 ? 3 : n === 6 ? 2 : 1} muted strong>
          {lab}
        </Cell>
        <Cell c={n >= 8 ? 3 : n === 6 ? 2 : 1} s={n >= 8 ? n - 3 : n === 6 ? 4 : 1}>
          {val}
        </Cell>
      </Row>,
    );
  rows.push(blank('b3'), band(p, 'switch', bandHead(r.switchPane)));
  rows.push(
    <Row key="sw-t">
      <Cell c={0} s={n}>
        <span className="sh-measure">{r.switchPane.text}</span>
      </Cell>
    </Row>,
    <Row key="sw-b">
      <Cell c={endSlot(n, 4)[0]} s={endSlot(n, 4)[1]} text={r.switchPane.button}>
        <Btn>{r.switchPane.button}</Btn>
      </Cell>
    </Row>,
  );
  return { rows, dock };
}

export function RepositoriesScreen({ p }: { p: SP; host: Host }) {
  return <Sheet out={useRepos(p)} />;
}

// ---------------------------------------------------------------------------------------------- suggestions

function useSuggestions(p: SP) {
  const { n, data } = p;
  const s = data.suggestions;
  const [view, setView] = useState(s.views.options.find((o) => o.current)?.id ?? '');
  const [proj, setProj] = useState(s.projects.chips.find((c) => c.current)?.id ?? '');
  const rows: R[] = [...headRows(p), blank('b0')];
  rows.push(
    ...chipRows(
      p,
      'vw',
      s.views.options.map((o) => (
        <Btn key={o.id} pressed={view === o.id} onClick={() => setView(o.id)}>
          {o.label}
        </Btn>
      )),
    ),
    ...chipRows(
      p,
      'pj',
      s.projects.chips.map((c) => (
        <Btn key={c.id} pressed={proj === c.id} onClick={() => setProj(c.id)}>
          {c.label}
          {c.count === null ? '' : ` ${c.count}`}
        </Btn>
      )),
    ),
    band(p, 'band', bandHead(s.section)),
    <Row key="cap">
      <Cell c={0} s={n} muted>
        <span className="sh-measure">{s.caption}</span>
      </Cell>
    </Row>,
  );
  const lab = (i: number) => s.columns[i]?.label ?? '';
  if (s.rows.length === 0)
    rows.push(
      <Row key="empty">
        <Cell c={0} s={n}>
          {s.empty}
        </Cell>
      </Row>,
    );
  else {
    const cols: Col<(typeof s.rows)[number]>[] = [
      {
        id: 'rank',
        label: lab(0),
        w: 1,
        rank: 5,
        right: true,
        phoneSkip: true,
        cell: (r) => <>{r.rank}</>,
      },
      {
        id: 'title',
        label: lab(1),
        w: 4,
        rank: 1,
        grow: true,
        cell: (r) => (
          <>
            {r.title}
            <span className="sh-sub">{r.repository}</span>
          </>
        ),
        text: (r) => `${r.title}. ${r.repository}`,
      },
      {
        id: 'fix',
        label: lab(2),
        w: 4,
        rank: 2,
        grow: true,
        cell: (r) => (
          <>
            <span className="sh-sub">{r.fixLabel}</span>
            {r.fix}
          </>
        ),
        text: (r) => `${r.fixLabel}: ${r.fix}`,
      },
      { id: 'sure', label: lab(3), w: 1, rank: 4, cell: (r) => <>{r.sure}</> },
      {
        id: 'saves',
        label: lab(4),
        w: 2,
        rank: 3,
        right: true,
        cell: (r) => <span data-tone="ok">{r.saves}</span>,
      },
    ];
    rows.push(
      ...tableRows({
        n,
        cols,
        rows: s.rows,
        keyOf: (r) => r.id,
        prefix: 'sg',
        first: true,
        limits: [5, 3],
      }),
    );
  }
  rows.push(
    <Row key="primary">
      <Cell c={endSlot(n, 4)[0]} s={endSlot(n, 4)[1]} text={s.primary}>
        <Btn primary>{s.primary}</Btn>
      </Cell>
    </Row>,
  );
  return { rows };
}

export function SuggestionsScreen({ p }: { p: SP; host: Host }) {
  return <Sheet out={useSuggestions(p)} />;
}

// ---------------------------------------------------------------------------------------------- add a machine

const PROGRESS_GLYPH = { done: '✓', active: '●', later: '○', failed: '✗' } as const;
const PROGRESS_TONE: Record<string, Tone> = {
  done: 'ok',
  active: 'info',
  later: 'off',
  failed: 'problem',
};

function useAdd(p: SP) {
  const { n, data, ui } = p;
  const w = data.wizard;
  const words = ui.wizardWords;
  const st = w.states[p.wizardState];
  const [system, setSystem] = useState(0);
  const [how, setHow] = useState(0);
  const running = st.id === 'running';
  const rows: R[] = [...headRows(p), blank('b0')];
  // the state switch: the seven states of the prototype are the four of the data, as links
  const keys = Object.keys(w.states) as WizardStateId[];
  rows.push(
    <Row key="shown" band>
      <Cell c={0} s={n} className="sh-bandcell" fill="bg2" text={words.stateLabel}>
        <span className="sh-band__t">{words.stateLabel}</span>
      </Cell>
    </Row>,
    ...chipRows(
      p,
      'st',
      keys.map((k) => (
        <a
          key={k}
          className="sh-btn"
          href={p.wizardHref(k)}
          aria-current={k === p.wizardState ? 'true' : undefined}
          data-on={k === p.wizardState ? 'true' : undefined}
          tabIndex={-1}
        >
          {w.states[k].label}
        </a>
      )),
    ),
    blank('b1'),
    band(p, 'steps', { title: words.steps }),
  );
  // steps: current one marked, later ones plain text, not buttons
  w.steps.forEach((s, i) => {
    const glyph =
      i < st.current ? '✓' : i === st.current ? (st.id === 'failed' ? '✗' : '●') : '○';
    const tone: Tone =
      i < st.current
        ? 'ok'
        : i === st.current
          ? st.id === 'failed'
            ? 'problem'
            : 'info'
          : 'off';
    rows.push(
      <Row key={s.id} className={i > st.current ? 'sh-off' : undefined}>
        <Cell
          c={0}
          s={n === 2 ? 2 : n >= 8 ? 3 : 2}
          tone={tone}
          strong={i === st.current}
          text={`${s.name}: ${s.line}`}
        >
          {glyph} {i + 1} {s.name}
        </Cell>
        {n > 2 ? (
          <Cell c={n >= 8 ? 3 : 2} s={n - (n >= 8 ? 3 : 2)} muted>
            {s.line}
          </Cell>
        ) : null}
      </Row>,
    );
    if (n === 2 && i === st.current)
      rows.push(
        <Row key={`${s.id}-l`}>
          <Cell c={0} s={2} muted>
            {s.line}
          </Cell>
        </Row>,
      );
  });
  rows.push(blank('b2'));
  const resultTone: Tone =
    st.id === 'failed' ? 'problem' : st.id === 'done' ? 'ok' : running ? 'info' : 'note';
  rows.push(
    <Row key="line" tint={st.id === 'failed' ? 'problem' : undefined}>
      <Cell
        c={0}
        s={n}
        tone={resultTone}
        fill={st.id === 'failed' ? 'problem' : st.id === 'done' ? 'ok' : undefined}
        big={st.id === 'done' ? 'result' : undefined}
        strong
      >
        {st.id === 'done' ? '✓ ' : st.id === 'failed' ? '✗ ' : running ? '● ' : ''}
        {st.line}
      </Cell>
    </Row>,
  );
  const choose = st.current <= 1 || st.current === 3;
  if (choose) {
    const choice = (
      key: string,
      label: string,
      items: readonly { id: string; label: string }[],
      sel: number,
      set: (i: number) => void,
    ) => {
      rows.push(
        <Row key={`${key}-h`}>
          <Cell c={0} s={n} muted strong>
            {label}
          </Cell>
        </Row>,
      );
      const opts = items.map((o, i) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={i === sel}
          className="sh-opt"
          data-on={i === sel ? 'true' : undefined}
          tabIndex={-1}
          disabled={running}
          onClick={() => set(i)}
        >
          {i === sel ? '(•)' : '( )'} {o.label}
        </button>
      ));
      const per = n >= 8 ? opts.length : 1;
      for (let i = 0; i < opts.length; i += per) {
        const g = opts.slice(i, i + per);
        const sp = parts(n, g.length);
        rows.push(
          <Row key={`${key}-${i}`}>
            {g.map((o, j) => (
              <Cell
                key={j}
                c={n === 2 ? 0 : sp[j]![0]}
                s={n === 2 ? 2 : sp[j]![1]}
                edit
                text={items[i + j]!.label}
              >
                {o}
              </Cell>
            ))}
          </Row>,
        );
      }
    };
    choice('sys', words.system, w.systems, system, setSystem);
    choice('how', words.how, w.methods, how, setHow);
    const sys = w.systems[system]!.id;
    rows.push(
      blank('b3'),
      band(p, 'cmd-band', { title: words.command }),
      <Row key="cmd">
        <Cell c={0} s={n} className="sh-code" text={w.joinCommand[sys]}>
          <code>{w.joinCommand[sys]}</code>
        </Cell>
      </Row>,
      <Row key="code">
        <Cell
          c={0}
          s={n}
          muted
          text={`${words.oneTimeCode}: ${w.oneTimeCode}. ${w.codeLine}`}
        >
          {words.oneTimeCode}: <code>{w.oneTimeCode}</code>. {w.codeLine}
        </Cell>
      </Row>,
    );
  }
  rows.push(blank('b4'), band(p, 'live', { title: words.live }));
  for (const q of st.progress)
    rows.push(
      <Row key={q.name} className={q.status === 'later' ? 'sh-off' : undefined}>
        <Cell
          c={0}
          s={n === 2 ? 2 : n - 3}
          tone={PROGRESS_TONE[q.status]}
          strong={q.status === 'active'}
        >
          {PROGRESS_GLYPH[q.status]} {q.name}
        </Cell>
        {n > 2 ? (
          <Cell c={n - 3} s={3} align="r" muted>
            {q.status}
          </Cell>
        ) : null}
      </Row>,
    );
  const [bc, bs] = endSlot(n, 3);
  rows.push(
    blank('b5'),
    <Row key="act">
      <Cell
        c={n === 2 ? 0 : bc - (st.stop ? 3 : 0)}
        s={n === 2 ? 2 : bs}
        text={st.primary}
      >
        <Btn primary busy={running} disabled={running}>
          {running ? '● ' : ''}
          {st.primary}
        </Btn>
      </Cell>
      {st.stop && n > 2 ? (
        <Cell c={bc} s={bs} text={st.stop}>
          <Btn danger>{st.stop}</Btn>
        </Cell>
      ) : null}
    </Row>,
  );
  if (st.stop && n === 2)
    rows.push(
      <Row key="stop">
        <Cell c={0} s={2} text={st.stop}>
          <Btn danger>{st.stop}</Btn>
        </Cell>
      </Row>,
    );
  void goesTo;
  void linkCell;
  void BtnLink;
  void PL;
  void L;
  return { rows };
}

export function AddMachineScreen({ p }: { p: SP; host: Host }) {
  return <Sheet out={useAdd(p)} />;
}

// ---------------------------------------------------------------------------------------------- run and runner

function usePartRows(p: SP, body: ReactElement): { rows: R[] } {
  const { n } = p;
  return {
    rows: [
      ...headRows(p),
      blank('b0'),
      <Row key="part" className="sh-partrow">
        <Cell c={0} s={n} skip className="sh-part">
          {body}
        </Cell>
      </Row>,
    ],
  };
}

export function RunScreen({ p }: { p: SP; host: Host }) {
  const [q] = useSearchParams();
  const out = usePartRows(
    p,
    <StepBoard
      env={p}
      scope="run"
      subject={q.get('run') ?? undefined}
      id="sh-board-run"
    />,
  );
  return <Sheet out={out} />;
}

export function RunnerScreen({ p }: { p: SP; host: Host }) {
  const [q] = useSearchParams();
  const runner = q.get('runner') ?? undefined;
  const machine = runner?.replace(/-r\d+$/, '') ?? 'm-linux-1';
  const out = usePartRows(
    p,
    <PartsLive env={p}>
      <StepBoard env={p} scope="runner" subject={runner} id="sh-board-runner" />
      <StepBoard env={p} scope="machine" subject={machine} id="sh-board-machine" />
    </PartsLive>,
  );
  return <Sheet out={out} />;
}

// ---------------------------------------------------------------------------------------------- ux

const swatch = (set: ThemeSet['dark']): CSSProperties =>
  ({
    '--sw-0': set['bg-0'],
    '--sw-1': set['bg-1'],
    '--sw-2': set.accent,
    '--sw-3': set.ok,
    '--sw-4': set.waiting,
    '--sw-5': set.problem,
  }) as CSSProperties;

function Swatch({ set }: { set: ThemeSet['dark'] }) {
  return (
    <span className="sh-swatch" style={swatch(set)} aria-hidden="true">
      <i />
      <i />
      <i />
      <i />
      <i />
      <i />
    </span>
  );
}

function useUx(p: SP) {
  const { n, data, ui } = p;
  const u = data.ux;
  const prefs = usePrefs();
  const go = useNavigate();
  const own = layoutBySlug(prefs.layout);
  const rows: R[] = [...headRows(p), blank('b0')];

  const radio = (on: boolean, label: string, onPick: () => void, extra?: string) => (
    <button
      type="button"
      role="radio"
      aria-checked={on}
      className="sh-opt"
      data-on={on ? 'true' : undefined}
      tabIndex={-1}
      onClick={onPick}
    >
      {on ? '(•)' : '( )'} {label}
      {on && extra ? ` · ${extra}` : ''}
    </button>
  );
  const group = (
    key: string,
    head: { title: string; help: string },
    items: ReactElement[],
    texts: string[],
  ) => {
    rows.push(
      band(p, key, { title: head.title }, { noCli: true }),
      <Row key={`${key}-h`}>
        <Cell c={0} s={n} muted>
          <span className="sh-measure">{head.help}</span>
        </Cell>
      </Row>,
    );
    const per = n >= 12 ? Math.min(items.length, 3) : n >= 8 ? 2 : 1;
    for (let i = 0; i < items.length; i += per) {
      const g = items.slice(i, i + per);
      const sp = parts(n, g.length);
      rows.push(
        <Row key={`${key}-${i}`}>
          {g.map((it, j) => (
            <Cell
              key={j}
              c={n === 2 ? 0 : sp[j]![0]}
              s={n === 2 ? 2 : sp[j]![1]}
              edit
              text={texts[i + j]}
            >
              {it}
            </Cell>
          ))}
        </Row>,
      );
    }
    rows.push(blank(`${key}-b`));
  };

  group(
    'layout',
    u.layout,
    data.layouts.map((l) =>
      radio(
        l.slug === prefs.layout,
        l.name,
        () => {
          prefs.setLayout(l.slug);
          go(layoutPath(l.slug, 'ux'));
        },
        u.current,
      ),
    ),
    data.layouts.map((l) => `${l.name}. ${l.description}`),
  );

  const themes = [
    {
      id: DEFAULT_THEME,
      name: `${own?.name ?? ''} ${ui.review.themeDefaultSuffix}`,
      set: own!.theme,
    },
    ...THEMES,
  ];
  rows.push(
    band(p, 'theme', { title: u.theme.title }, { noCli: true }),
    <Row key="theme-h">
      <Cell c={0} s={n} muted>
        <span className="sh-measure">{u.theme.help}</span>
      </Cell>
    </Row>,
  );
  for (const t of themes) {
    const on = prefs.theme === t.id;
    rows.push(
      <Row key={`th-${t.id}`}>
        <Cell
          c={0}
          s={n === 2 ? 2 : n >= 8 ? n - 6 : n - 2}
          edit
          strong={on}
          text={t.name}
        >
          {radio(on, t.name, () => prefs.setTheme(t.id), u.current)}
        </Cell>
        {n >= 8 ? (
          <>
            <Cell c={n - 6} s={3} muted text={u.sides.dark}>
              {u.sides.dark} <Swatch set={t.set.dark} />
            </Cell>
            <Cell c={n - 3} s={3} muted text={u.sides.light}>
              {u.sides.light} <Swatch set={t.set.light} />
            </Cell>
          </>
        ) : null}
      </Row>,
    );
  }
  rows.push(blank('th-b'));

  group(
    'graphs',
    { title: u.graphs.label, help: u.graphs.help },
    u.graphs.choices.map((c) =>
      radio(
        prefs.graphs === c.value,
        c.label,
        () => prefs.setGraphs(c.value === 'dotted' ? 'dotted' : 'blocks'),
        u.current,
      ),
    ),
    u.graphs.choices.map((c) => c.label),
  );
  group(
    'text',
    { title: u.textSize.label, help: u.textSize.help },
    TEXT_SIZE_STEPS.map((s) =>
      radio(prefs.textSize === s, `${s}%`, () => prefs.setTextSize(s), u.current),
    ),
    TEXT_SIZE_STEPS.map((s) => `${s}%`),
  );
  group(
    'mode',
    { title: u.mode.label, help: u.mode.help },
    u.mode.choices.map((c) =>
      radio(
        prefs.modeChoice === c.value,
        c.label,
        () =>
          prefs.setModeChoice(
            c.value === 'light' ? 'light' : c.value === 'system' ? 'system' : 'dark',
          ),
        u.current,
      ),
    ),
    u.mode.choices.map((c) => c.label),
  );
  return { rows };
}

export function UxScreen({ p }: { p: SP; host: Host }) {
  return <Sheet out={useUx(p)} />;
}
