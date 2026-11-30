// The eleven screens of the current layout. Each is built from the shared @crsp/ui parts the way the console builds
// its page: tiles, cards and panes, tables, chips, the action bar. The structure follows apps/controller-console
// (Overview, Pool, Setup, Jobs, Analytics, Settings); a screen the console does not have yet (the run and runner
// boards, Settings > UX) is drawn from the same parts. All words come from the page data (src/data.ts).
import { useMemo, useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ActionBar,
  Button,
  Card,
  CardGrid,
  CheckRow,
  Chips,
  ChoiceField,
  CodeBlock,
  Empty,
  FieldGrid,
  Facts,
  LinkButton,
  Meter,
  Message,
  NumberField,
  Pane,
  Section,
  Segmented,
  SearchBar,
  SelectField,
  SegMeter,
  Stack,
  StatGrid,
  StatTile,
  Status,
  Switch,
  Table,
  Tabs,
  Tag,
  Text,
  TextLink,
  Timeline,
  TEXT_SIZE_STEPS,
  type Column,
  type StatTone,
  type StatusKind,
  type TimelineBarData,
  type TimelineRowData,
  Wizard,
  type WizardPhase,
} from '@crsp/ui';
import { useNavigate } from 'react-router-dom';
import type {
  Block,
  Meter as MeterData,
  PageLink,
  Tile,
  Timeline as TimelineData,
  Tone,
  WizardStateId,
} from '../../data.ts';
import { DEFAULT_THEME, usePrefs } from '../../kit/theme.tsx';
import { PartsLive, PoolTree, StepBoard, type PartEnv } from '../../parts/index.ts';
import { layoutPath } from '../../routes.ts';
import type { AppScreenId, LayoutProps } from '../../screens.ts';
import { THEMES } from '../../themes.ts';
import { LAYOUTS, layoutBySlug } from '../registry.ts';

type P = LayoutProps;

const KIND: Record<Tone, StatusKind> = {
  ok: 'ok',
  info: 'info',
  warn: 'waiting',
  problem: 'failed',
  off: 'off',
  time: 'info',
  money: 'info',
};
const STAT: Record<Tone, StatTone | undefined> = {
  ok: 'ok',
  info: 'info',
  warn: 'warn',
  problem: 'problem',
  off: undefined,
  time: 'time',
  money: 'money',
};

/** A link to a screen of this layout; an item the prototype has no page for is plain text. */
function Go({ item, p }: { item: PageLink; p: P }) {
  return item.screen === null ? (
    <Text tone="muted">{item.label}</Text>
  ) : (
    <TextLink to={p.href(item.screen)}>{item.label}</TextLink>
  );
}

function Tiles({ tiles, p }: { tiles: readonly Tile[]; p: P }) {
  return (
    <StatGrid>
      {tiles.map((t) => {
        const tone = STAT[t.tone];
        const to = t.link?.screen ? p.href(t.link.screen) : undefined;
        return (
          <StatTile
            key={t.id}
            label={t.label}
            value={t.value}
            {...(t.unit ? { unit: t.unit } : {})}
            {...(t.note ? { changeText: t.note } : {})}
            {...(tone ? { tone } : {})}
            {...(to ? { to, linkName: t.link!.label } : {})}
          />
        );
      })}
    </StatGrid>
  );
}

function Bar({ m }: { m: MeterData }) {
  return (
    <SegMeter label={m.label} value={m.percent ?? 0} text={`${m.label} ${m.text}`} />
  );
}

// ---------------------------------------------------------------------------------------------- jobs over time

/** The slot chart of the console (the Timeline part): one row per slot of each machine and a waiting row. */
function SlotChart({ t }: { t: TimelineData }) {
  const { rows, bars, base } = useMemo(() => {
    const [h, m] = t.windowStart.split(':').map(Number);
    const at = new Date(2026, 10, 30, h ?? 0, m ?? 0).getTime();
    const ms = (minute: number) => at + minute * 60_000;
    const r: TimelineRowData[] = [];
    const b: TimelineBarData[] = [];
    for (const mc of t.machines)
      for (const slot of [...mc.slots, mc.waiting]) {
        const key = `${mc.machineId}:${slot.id}`;
        r.push({ key, label: slot.label, group: mc.name });
        for (const s of slot.spans)
          b.push({
            id: s.id,
            rowKey: key,
            state: s.state,
            label: s.label,
            sublabel: s.repository,
            startMs: ms(s.start),
            ...(s.end !== null ? { endMs: ms(s.end) } : {}),
            ...(s.endLo !== null ? { endLoMs: ms(s.endLo) } : {}),
            ...(s.endHi !== null ? { endHiMs: ms(s.endHi) } : {}),
            ...(s.waitFrom !== null ? { waitFromMs: ms(s.waitFrom) } : {}),
            detail: `${s.glyph} ${s.label}`,
          });
      }
    return { rows: r, bars: b, base: at };
  }, [t]);
  return (
    <Section
      title={t.section.title}
      {...(t.section.hint ? { hint: t.section.hint } : {})}
    >
      <Timeline
        label={t.label}
        rows={rows}
        bars={bars}
        nowMs={base + t.nowMinute * 60_000}
        fromMs={base}
        toMs={base + t.windowMinutes * 60_000}
        moreBefore={false}
        emptyText={t.hint}
      />
    </Section>
  );
}

// ---------------------------------------------------------------------------------------------- overview

function Overview(p: P) {
  const o = p.data.overview;
  return (
    <Stack gap="section">
      <Tiles tiles={o.countTiles} p={p} />
      <Tiles tiles={o.savingsTiles} p={p} />
      <Section title={o.bestNext.title}>
        <Text>
          <strong>{o.bestNext.line}</strong>
        </Text>
        <Text tone="muted">{o.bestNext.saves}</Text>
        <Go item={o.bestNext.link} p={p} />
      </Section>
      {o.machines.cards.length === 0 ? (
        <Empty title={o.machines.empty} action={<Go item={o.machines.addLink} p={p} />} />
      ) : (
        <CardGrid>
          {o.machines.cards.map((c) => (
            <Card key={c.machineId} title={c.title} machine>
              {c.status ? <Text tone="muted">{c.status}</Text> : null}
              <Bar m={c.cpu} />
              <Bar m={c.memory} />
              <Text>{c.running}</Text>
              <Go item={c.link} p={p} />
            </Card>
          ))}
        </CardGrid>
      )}
      <CardGrid>
        <Card title={o.nextToStart.title} count={o.nextToStart.rows.length}>
          {o.nextToStart.rows.length === 0 ? (
            <Text tone="muted">{o.nextToStart.empty}</Text>
          ) : (
            <Facts
              items={o.nextToStart.rows.map((r) => ({
                name: r.job,
                value: (
                  <>
                    <Status kind={KIND[r.tone]} word={r.status} /> {r.when}
                  </>
                ),
              }))}
            />
          )}
          <Go item={o.nextToStart.link} p={p} />
        </Card>
        <Card title={o.routing.title} count={o.routing.labels.length}>
          {o.routing.labels.length === 0 ? (
            <Text tone="muted">{o.routing.empty}</Text>
          ) : (
            <div className="ds-cluster" data-gap="tight">
              {o.routing.labels.map((l) => (
                <Tag key={l}>{l}</Tag>
              ))}
            </div>
          )}
          <Go item={o.routing.link} p={p} />
        </Card>
      </CardGrid>
      <SlotChart t={o.timeline} />
    </Stack>
  );
}

// ---------------------------------------------------------------------------------------------- setup > machines

type Row<T extends readonly unknown[]> = T[number];

function Machines(p: P) {
  const m = p.data.machinesList;
  const [q, setQ] = useState('');
  const [chip, setChip] = useState(m.chips.chips.find((c) => c.current)?.id ?? '');
  type R = Row<typeof m.rows>;
  const rows = m.rows.filter((r) => r.name.toLowerCase().includes(q.toLowerCase()));
  const columns: Column<R>[] = [
    {
      id: 'name',
      header: m.columns[0]?.label ?? '',
      cell: (r) => <TextLink to={p.href('machine')}>{r.name}</TextLink>,
      sort: (r) => r.name,
    },
    { id: 'system', header: m.columns[1]?.label ?? '', cell: (r) => r.system },
    {
      id: 'pool',
      header: m.columns[2]?.label ?? '',
      cell: (r) => (
        <>
          <Bar m={r.poolCpu} />
          <Bar m={r.poolMemory} />
        </>
      ),
    },
    { id: 'budget', header: m.columns[3]?.label ?? '', cell: (r) => r.budget },
    { id: 'state', header: m.columns[4]?.label ?? '', cell: (r) => r.state },
    {
      id: 'action',
      header: m.columns[5]?.label ?? '',
      cell: (r) => <Go item={r.action} p={p} />,
    },
  ];
  return (
    <Stack>
      <div className="ds-list-toolbar" role="group" aria-label={m.section.title}>
        <SearchBar value={q} onChange={setQ} label={m.search} />
        <Chips
          label={m.chips.label}
          options={m.chips.chips.map((c) => ({
            value: c.id,
            label: c.count === null ? c.label : `${c.label} ${c.count}`,
          }))}
          value={chip}
          onChange={setChip}
        />
        <span className="ds-list-toolbar__count">{m.countText}</span>
      </div>
      {rows.length === 0 ? (
        <Empty title={m.empty} />
      ) : (
        <Table
          caption={m.caption}
          title={m.section.title}
          columns={columns}
          rows={rows}
          rowKey={(r) => r.id}
        />
      )}
      <ActionBar
        primary={
          m.primary.screen ? (
            <LinkButton kind="primary" to={p.href(m.primary.screen)}>
              {m.primary.label}
            </LinkButton>
          ) : (
            <Button kind="primary" disabled>
              {m.primary.label}
            </Button>
          )
        }
      />
    </Stack>
  );
}

// ---------------------------------------------------------------------------------------------- one machine

function BlockView({ b, name }: { b: Block; name: string }) {
  const [choice, setChoice] = useState(
    b.kind === 'choice' ? (b.options.find((o) => o.selected)?.label ?? '') : '',
  );
  const [num, setNum] = useState(
    b.kind === 'field' ? Number.parseFloat(b.value) || 0 : 0,
  );
  const [on, setOn] = useState(
    b.kind === 'switch' ? b.on : b.kind === 'check' ? b.checked : false,
  );
  switch (b.kind) {
    case 'facts':
      return <Facts items={b.rows.map(([k, v]) => ({ name: k, value: v }))} />;
    case 'text':
      return <Text {...(b.muted ? { tone: 'muted' as const } : {})}>{b.text}</Text>;
    case 'tiles':
      return (
        <StatGrid>
          {b.tiles.map((t) => (
            <StatTile
              key={t.id}
              label={t.label}
              value={t.value}
              {...(t.unit ? { unit: t.unit } : {})}
              {...(t.note ? { changeText: t.note } : {})}
            />
          ))}
        </StatGrid>
      );
    case 'table': {
      const cols: Column<readonly string[]>[] = b.columns.map((c, i) => ({
        id: c.id,
        header: c.label,
        cell: (r) => r[i] ?? '',
      }));
      return (
        <Table
          caption={b.caption}
          columns={cols}
          rows={b.rows}
          rowKey={(r) => `${name}-${r.join('|')}`}
        />
      );
    }
    case 'choice':
      return (
        <ChoiceField
          label={b.label}
          value={choice}
          onChange={setChoice}
          choices={b.options.map((o) => ({
            value: o.label,
            label: o.label,
            ...(o.help ? { description: o.help } : {}),
          }))}
        />
      );
    case 'field':
      return (
        <NumberField
          label={b.label}
          value={num}
          onChange={setNum}
          {...(b.unit ? { unit: ` ${b.unit}` } : {})}
          {...(b.help ? { help: b.help } : {})}
        />
      );
    case 'switch':
      return (
        <div className="cu-gap">
          <Switch label={b.label} on={on} onChange={setOn} />
          <Text tone="muted">{b.text}</Text>
        </div>
      );
    case 'check':
      return (
        <CheckRow
          label={b.label}
          checked={on}
          onChange={setOn}
          {...(b.help ? { help: b.help } : {})}
        />
      );
    case 'button':
      return <Button kind={b.danger ? 'danger' : 'default'}>{b.label}</Button>;
  }
}

function MachineScreen(p: P) {
  const m = p.data.machinePage;
  return (
    <Stack gap="section">
      <div className="cu-gap">
        <Button kind="stop">{m.stop}</Button>
        <Text tone="muted">{m.hint}</Text>
      </div>
      {m.sections.map((s) => (
        <Section key={s.id} title={s.title}>
          <Stack>
            {s.blocks.map((b, i) => (
              <BlockView key={`${s.id}-${i}`} b={b} name={s.id} />
            ))}
          </Stack>
        </Section>
      ))}
      <ActionBar
        status={m.saveBar.unsaved}
        secondary={<Button disabled>{m.saveBar.cancel}</Button>}
        primary={
          <Button kind="primary" disabled>
            {m.saveBar.save}
          </Button>
        }
      />
    </Stack>
  );
}

// ---------------------------------------------------------------------------------------------- pool

const envOf = (p: P): PartEnv => p;

function PoolScreen(p: P) {
  const o = p.data.pool;
  const [view, setView] = useState<'board' | 'tree'>('board');
  const s = p.ui.steps;
  return (
    <Stack gap="section">
      <Tiles tiles={o.tiles} p={p} />
      <Section title={o.machines.title} count={o.machines.rows.length}>
        {o.machines.rows.length === 0 ? (
          <Text tone="muted">{o.machines.empty}</Text>
        ) : (
          <Table
            caption={o.machines.caption}
            columns={[
              {
                id: 'n',
                header: o.machines.columns[0]?.label ?? '',
                cell: (r) => <TextLink to={p.href('machine')}>{r.name}</TextLink>,
              },
              {
                id: 's',
                header: o.machines.columns[1]?.label ?? '',
                cell: (r) => r.state,
              },
              {
                id: 'l',
                header: o.machines.columns[2]?.label ?? '',
                cell: (r) => r.slots,
              },
              {
                id: 'w',
                header: o.machines.columns[3]?.label ?? '',
                cell: (r) => `${r.now} ${r.why}`,
              },
            ]}
            rows={o.machines.rows}
            rowKey={(r) => r.id}
          />
        )}
      </Section>
      <Section title={o.queuePlan.title} count={o.queuePlan.rows.length}>
        <Go item={o.queuePlan.link} p={p} />
        {o.queuePlan.rows.length === 0 ? (
          <Text tone="muted">{o.queuePlan.empty}</Text>
        ) : (
          <Table
            caption={o.queuePlan.caption}
            columns={[
              {
                id: 'p',
                header: o.queuePlan.columns[0]?.label ?? '',
                cell: (r) => r.position,
              },
              {
                id: 'j',
                header: o.queuePlan.columns[1]?.label ?? '',
                cell: (r) => `${r.job} ${r.repository} ${r.runId}`,
              },
              {
                id: 'y',
                header: o.queuePlan.columns[2]?.label ?? '',
                cell: (r) => (
                  <>
                    {r.why}{' '}
                    {r.needsYou ? <Status kind="waiting" word={r.needsYou} /> : null}
                  </>
                ),
              },
              {
                id: 's',
                header: o.queuePlan.columns[3]?.label ?? '',
                cell: (r) => r.start,
              },
              {
                id: 'm',
                header: o.queuePlan.columns[4]?.label ?? '',
                cell: (r) => r.place,
              },
            ]}
            rows={o.queuePlan.rows}
            rowKey={(r) => r.id}
          />
        )}
      </Section>
      <Section title={o.running.title} count={o.running.rows.length}>
        {o.running.rows.length === 0 ? (
          <Text tone="muted">{o.running.empty}</Text>
        ) : (
          <Table
            caption={o.running.caption}
            columns={[
              {
                id: 'j',
                header: o.running.columns[0]?.label ?? '',
                cell: (r) => <TextLink to={p.href('jobs')}>{r.job}</TextLink>,
              },
              {
                id: 'p',
                header: o.running.columns[1]?.label ?? '',
                cell: (r) => r.place,
              },
              {
                id: 's',
                header: o.running.columns[2]?.label ?? '',
                cell: (r) => <Status kind={KIND[r.tone]} word={r.state} />,
              },
              {
                id: 't',
                header: o.running.columns[3]?.label ?? '',
                cell: (r) => r.timer,
              },
            ]}
            rows={o.running.rows}
            rowKey={(r) => r.id}
          />
        )}
      </Section>
      <Section title={o.routing.title} count={o.routing.rows.length}>
        {o.routing.rows.length === 0 ? (
          <Text tone="muted">{o.routing.empty}</Text>
        ) : (
          <Table
            caption={o.routing.caption}
            columns={[
              {
                id: 'l',
                header: o.routing.columns[0]?.label ?? '',
                cell: (r) => <Tag>{r.label}</Tag>,
              },
              { id: 'j', header: o.routing.columns[1]?.label ?? '', cell: (r) => r.jobs },
              {
                id: 'r',
                header: o.routing.columns[2]?.label ?? '',
                cell: (r) => r.runners,
              },
            ]}
            rows={o.routing.rows}
            rowKey={(r) => r.label}
          />
        )}
      </Section>
      <PartsLive env={envOf(p)}>
        <Pane title={view === 'board' ? s.title : p.ui.graph.title}>
          <Segmented
            label={s.view.label}
            allLabel={null}
            options={[
              { value: 'board', label: s.title },
              { value: 'tree', label: p.ui.graph.title },
            ]}
            value={view}
            onChange={(v) => setView(v === 'tree' ? 'tree' : 'board')}
          />
          {view === 'board' ? (
            <StepBoard env={envOf(p)} scope="overview" id="cu-board-pool" bare />
          ) : (
            <PoolTree env={envOf(p)} id="cu-tree" />
          )}
        </Pane>
      </PartsLive>
    </Stack>
  );
}

// ---------------------------------------------------------------------------------------------- pool > jobs

function JobsScreen(p: P) {
  const j = p.data.jobsList;
  const [q, setQ] = useState('');
  const [chip, setChip] = useState(j.stateChips.chips.find((c) => c.current)?.id ?? '');
  const [view, setView] = useState(j.view.options.find((o) => o.current)?.id ?? '');
  const [vals, setVals] = useState<Record<string, string>>(
    Object.fromEntries(j.filters.fields.map((f) => [f.id, f.value])),
  );
  type R = Row<typeof j.rows>;
  const rows = j.rows.filter((r) => r.name.toLowerCase().includes(q.toLowerCase()));
  const columns: Column<R>[] = [
    {
      id: 'name',
      header: j.columns[0]?.label ?? '',
      cell: (r) => (
        <>
          {r.name} <Text tone="muted">{`${r.repository} ${r.runId}`}</Text>
        </>
      ),
    },
    {
      id: 'status',
      header: j.columns[1]?.label ?? '',
      cell: (r) => <Status kind={KIND[r.tone]} word={r.status} />,
    },
    { id: 'machine', header: j.columns[2]?.label ?? '', cell: (r) => r.machine },
    { id: 'start', header: j.columns[3]?.label ?? '', cell: (r) => r.start },
    {
      id: 'why',
      header: j.why,
      cell: (r) => (r.why ? '' : '—'),
      long: (r) => (r.why ? { full: r.why } : null),
    },
  ];
  return (
    <Stack>
      <div className="ds-list-toolbar" role="group" aria-label={j.section.title}>
        <SearchBar
          value={q}
          onChange={setQ}
          label={j.search.label}
          placeholder={j.search.placeholder}
        />
        <Chips
          label={j.stateChips.label}
          options={j.stateChips.chips.map((c) => ({
            value: c.id,
            label: c.count === null ? c.label : `${c.label} ${c.count}`,
          }))}
          value={chip}
          onChange={setChip}
        />
        <Segmented
          label={j.view.label}
          allLabel={null}
          options={j.view.options.map((o) => ({ value: o.id, label: o.label }))}
          value={view}
          onChange={setView}
        />
        <span className="ds-list-toolbar__count">{j.countText}</span>
      </div>
      <Section title={j.filters.toggle} hint={j.filters.summary.join(' · ')}>
        <FieldGrid>
          {j.filters.fields.map((f) => (
            <SelectField
              key={f.id}
              label={f.label}
              value={vals[f.id] ?? f.value}
              onChange={(v) => setVals((s) => ({ ...s, [f.id]: v }))}
              choices={f.options.map((o) => ({ value: o, label: o }))}
            />
          ))}
        </FieldGrid>
      </Section>
      {rows.length === 0 ? (
        <Empty title={p.ui.empty.jobs} />
      ) : (
        <Table
          caption={j.caption}
          title={j.section.title}
          columns={columns}
          rows={rows}
          rowKey={(r) => r.id}
          expandLabel={j.why}
          rowLabel={(r) => r.name}
        />
      )}
      <Text tone="muted">{j.footer}</Text>
      <ActionBar primary={<Button>{j.export}</Button>} />
    </Stack>
  );
}

// ---------------------------------------------------------------------------------------------- setup > pool setup

function RepositoriesScreen(p: P) {
  const r = p.data.repoSetup;
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const toggle = (id: string) =>
    setPicked((s) => {
      const n = new Set(s);
      if (!n.delete(id)) n.add(id);
      return n;
    });
  return (
    <Stack gap="section">
      <Tiles tiles={r.tiles} p={p} />
      <Message tone="note" dismissible={false} action={<Button>{r.note.action}</Button>}>
        {r.note.text}
      </Message>
      {r.groups.map((g) =>
        g.rows.length === 0 && g.id === 'needs-you' ? null : (
          <Section key={g.id} title={g.section.title} count={g.rows.length}>
            {g.rows.length === 0 ? (
              <Text tone="muted">{g.empty}</Text>
            ) : (
              <Table
                caption={g.section.title}
                columns={[
                  { id: 'n', header: g.section.title, cell: (x) => x.name },
                  { id: 'a', header: g.section.title, cell: (x) => x.aside ?? '' },
                ]}
                rows={g.rows}
                rowKey={(x) => x.id}
                selected={picked}
                onToggle={toggle}
                toggleLabel={(x) => x.name}
                inactive={(x) => x.locked !== null}
              />
            )}
            {g.action ? (
              <Button disabled {...(g.action.locked ? { reason: g.action.locked } : {})}>
                {g.action.label}
              </Button>
            ) : null}
          </Section>
        ),
      )}
      <Section title={r.githubApp.title}>
        <Facts items={r.githubApp.facts.map(([k, v]) => ({ name: k, value: v }))} />
      </Section>
      <Section title={r.switchPane.title}>
        <Text>{r.switchPane.text}</Text>
        <Button>{r.switchPane.button}</Button>
      </Section>
      <ActionBar
        status={r.actionBar.selected}
        secondary={<Button>{r.actionBar.add}</Button>}
        primary={
          <Button kind="primary" disabled reason={r.actionBar.locked}>
            {r.actionBar.primary}
          </Button>
        }
      />
    </Stack>
  );
}

// ---------------------------------------------------------------------------------------------- analytics > suggestions

function SuggestionsScreen(p: P) {
  const s = p.data.suggestions;
  const [view, setView] = useState(s.views.options.find((o) => o.current)?.id ?? '');
  const [proj, setProj] = useState(s.projects.chips.find((c) => c.current)?.id ?? '');
  type R = Row<typeof s.rows>;
  const columns: Column<R>[] = [
    { id: 'rank', header: s.columns[0]?.label ?? '', cell: (r) => r.rank },
    {
      id: 'title',
      header: s.columns[1]?.label ?? '',
      cell: (r) => (
        <>
          <strong>{r.title}</strong> <Text tone="muted">{`${r.fixLabel} ${r.fix}`}</Text>
        </>
      ),
    },
    { id: 'sure', header: s.columns[2]?.label ?? '', cell: (r) => r.sure },
    { id: 'saves', header: s.columns[3]?.label ?? '', cell: (r) => r.saves },
    { id: 'who', header: s.columns[4]?.label ?? '', cell: (r) => r.who },
  ];
  return (
    <Stack>
      <Segmented
        label={s.views.label}
        allLabel={null}
        options={s.views.options.map((o) => ({ value: o.id, label: o.label }))}
        value={view}
        onChange={setView}
      />
      <Chips
        label={s.projects.label}
        options={s.projects.chips.map((c) => ({
          value: c.id,
          label: c.count === null ? c.label : `${c.label} ${c.count}`,
        }))}
        value={proj}
        onChange={setProj}
      />
      {s.rows.length === 0 ? (
        <Empty title={s.empty} />
      ) : (
        <Table
          caption={s.caption}
          title={s.section.title}
          columns={columns}
          rows={s.rows}
          rowKey={(r) => r.id}
        />
      )}
      <ActionBar primary={<Button kind="primary">{s.primary}</Button>} />
    </Stack>
  );
}

// ---------------------------------------------------------------------------------------------- add a machine

const PHASE: Record<WizardStateId, WizardPhase> = {
  'first-run': 'first-run',
  running: 'running',
  done: 'done',
  failed: 'failed',
};

function AddMachine(p: P) {
  const { data, ui, wizardState, wizardHref } = p;
  const w = data.wizard;
  const st = w.states[wizardState];
  const words = ui.wizardWords;
  const go = useNavigate();
  const [system, setSystem] = useState<string>(w.systems[0]?.id ?? '');
  const [how, setHow] = useState<string>(w.methods[0]?.id ?? '');
  const sys = w.systems.find((s) => s.id === system) ?? w.systems[0];
  const showForm = st.current <= 1 || st.current === 3;
  return (
    <Stack>
      <Tabs
        label={words.stateLabel}
        tabs={(Object.keys(w.states) as WizardStateId[]).map((k) => ({
          id: k,
          label: w.states[k].label,
        }))}
        current={wizardState}
        onChange={(id) => go(wizardHref(id as WizardStateId))}
      />
      <Wizard
        name={ui.screens['add-machine']}
        steps={w.steps.map((s) => s.name)}
        current={st.current}
        phase={PHASE[wizardState]}
        {...(wizardState === 'running' ? {} : { stateNote: st.line })}
        progress={{ text: st.line }}
        canStop={st.stop !== null}
        onStop={() => undefined}
        onBack={() => undefined}
        onTryAgain={() => undefined}
        onStartAgain={() => undefined}
        {...(wizardState === 'failed' ? { failedAt: st.current } : {})}
        primary={{ label: st.primary, onPress: () => undefined, busyLabel: st.primary }}
        donePrimary={{ label: st.primary, onPress: () => undefined }}
      >
        <Stack>
          {showForm ? (
            <>
              <ChoiceField
                label={words.system}
                value={system}
                onChange={setSystem}
                choices={w.systems.map((s) => ({ value: s.id, label: s.label }))}
              />
              <ChoiceField
                label={words.how}
                value={how}
                onChange={setHow}
                choices={w.methods.map((m) => ({ value: m.id, label: m.label }))}
              />
              <CodeBlock
                label={words.command}
                text={w.joinCommand[(sys?.id ?? 'linux') as keyof typeof w.joinCommand]}
              />
              <Text>
                {words.oneTimeCode}: <strong>{w.oneTimeCode}</strong>. {w.codeLine}
              </Text>
            </>
          ) : null}
          <Section title={words.live} count={st.progress.length}>
            <Facts
              items={st.progress.map((q) => ({
                name: q.name,
                value: (
                  <Status
                    kind={
                      q.status === 'done'
                        ? 'ok'
                        : q.status === 'failed'
                          ? 'failed'
                          : q.status === 'active'
                            ? 'running'
                            : 'off'
                    }
                    word={q.status}
                  />
                ),
              }))}
            />
          </Section>
        </Stack>
      </Wizard>
    </Stack>
  );
}

// ---------------------------------------------------------------------------------------------- run and runner

function RunScreen(p: P) {
  const [q] = useSearchParams();
  return (
    <Stack>
      <StepBoard
        env={envOf(p)}
        scope="run"
        subject={q.get('run') ?? undefined}
        id="cu-board-run"
      />
    </Stack>
  );
}

function RunnerScreen(p: P) {
  const [q] = useSearchParams();
  const runner = q.get('runner') ?? undefined;
  const machine = runner?.replace(/-r\d+$/, '') ?? 'm-linux-1';
  return (
    <PartsLive env={envOf(p)}>
      <Stack gap="section">
        <StepBoard env={envOf(p)} scope="runner" subject={runner} id="cu-board-runner" />
        <StepBoard
          env={envOf(p)}
          scope="machine"
          subject={machine}
          id="cu-board-machine"
        />
      </Stack>
    </PartsLive>
  );
}

// ---------------------------------------------------------------------------------------------- settings > ux

function Ux(p: P) {
  const u = p.data.ux;
  const prefs = usePrefs();
  const go = useNavigate();
  const own = layoutBySlug(prefs.layout);
  const themeChoices: { value: string; label: string; preview?: string }[] = [
    {
      value: DEFAULT_THEME,
      label: `${own?.name ?? ''} ${p.ui.review.themeDefaultSuffix}`,
    },
    ...THEMES.map((t) => ({ value: t.id, label: t.name, preview: t.id })),
  ];
  return (
    <Stack gap="section">
      <Section title={u.layout.title} hint={u.layout.help} count={LAYOUTS.length}>
        <CardGrid>
          {LAYOUTS.map((l) => {
            const current = l.slug === prefs.layout;
            return (
              <Card key={l.slug} title={current ? `✓ ${l.name} (${u.current})` : l.name}>
                <Text tone="muted">{l.description}</Text>
                <Button
                  pressed={current}
                  onPress={() => {
                    prefs.setLayout(l.slug);
                    go(layoutPath(l.slug, 'ux'));
                  }}
                >
                  {p.ui.review.open}
                </Button>
              </Card>
            );
          })}
        </CardGrid>
      </Section>
      <Section title={u.theme.title}>
        <Stack>
          <ChoiceField
            label={u.theme.title}
            help={u.theme.help}
            value={prefs.theme}
            onChange={(v) => prefs.setTheme(v)}
            choices={themeChoices}
          />
          <FieldGrid>
            <ChoiceField
              label={u.graphs.label}
              help={u.graphs.help}
              value={prefs.graphs}
              onChange={(v) => prefs.setGraphs(v === 'dotted' ? 'dotted' : 'blocks')}
              choices={u.graphs.choices.map((c) => ({ value: c.value, label: c.label }))}
            />
            <ChoiceField
              label={u.textSize.label}
              help={u.textSize.help}
              value={String(prefs.textSize)}
              onChange={(v) => prefs.setTextSize(Number(v))}
              choices={TEXT_SIZE_STEPS.map((n) => ({ value: String(n), label: `${n}%` }))}
            />
            <ChoiceField
              label={u.mode.label}
              help={u.mode.help}
              value={prefs.modeChoice}
              onChange={(v) =>
                prefs.setModeChoice(
                  v === 'light' ? 'light' : v === 'system' ? 'system' : 'dark',
                )
              }
              choices={u.mode.choices.map((c) => ({ value: c.value, label: c.label }))}
            />
          </FieldGrid>
        </Stack>
      </Section>
    </Stack>
  );
}

export const BODIES: Record<AppScreenId, (p: P) => ReactNode> = {
  overview: Overview,
  machines: Machines,
  machine: MachineScreen,
  pool: PoolScreen,
  jobs: JobsScreen,
  repositories: RepositoriesScreen,
  suggestions: SuggestionsScreen,
  'add-machine': AddMachine,
  ux: Ux,
  run: RunScreen,
  runner: RunnerScreen,
};
