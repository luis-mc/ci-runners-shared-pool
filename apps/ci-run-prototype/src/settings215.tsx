// LOOK215 (D328; owner, 07 Dec): Settings in the shared parts. Only app-wide settings, in four plainly named sections
// (two rows of two equal panes on desktop, stacked at phone width, the shared CardGrid). Every setting is one shared
// SettingRow: name, value, change in place, the default beside it; a change saves at once and writes the audit log.
// No fact panels on top: pool name, pool limits, public repositories and the GitHub App live in Setup, one place each.
// The Audit log is the shared Table with the shared FilterBar. Demo: `?show=viewer` (viewer role), `?show=update`.
import { useEffect, useState } from 'react';
import { Navigate, useLocation, useParams } from 'react-router-dom';
import {
  Button,
  CardGrid,
  FactGrid,
  FilterBar,
  LinkButton,
  Message,
  NumberField,
  Page,
  PageHeader,
  Pane,
  SelectField,
  SettingRow,
  SettingRows,
  Status,
  Switch,
  Table,
  TextField,
  TextLink,
  useQueryFilters,
  type Column,
} from '@crsp/ui';
import { demoOn } from './demo';
import { TimePicker } from './timepicker218';
import {
  POOL_PATH,
  MACHINES_SETUP_PATH,
  CLOUD_PATH,
  GITHUB_PATH,
  INSTALLERS_PATH,
} from './places';
import { MACHINES_DEFAULTS_PATH, UPDATES_PATH } from './links';
import {
  SETTING_DEFS,
  log,
  runFix,
  saveSetting,
  useStore,
  type AuditEntry,
  type SettingDef,
  type SettingGroup,
} from './store';
import { APP_VERSION, SETTINGS_WORDS as W, TIME_WORDS as TW } from './words';

export const SETTINGS_PATH = '/settings';
export const AUDIT_PATH = '/settings/audit';

/** The demo's viewer role: `?show=viewer`. */
export const isViewer = () => demoOn('viewer');

const NEXT_VERSION = 'v0.1.72';

interface Section {
  id: string;
  group: Exclude<SettingGroup, 'Setup'>;
}

/** The four sections, in reading order: two rows of two on desktop. */
const SECTIONS: readonly Section[] = [
  { id: 'appearance', group: 'Appearance and sign-in' },
  { id: 'updates', group: 'Updates' },
  { id: 'notices', group: 'Notices and history' },
  { id: 'advanced', group: 'Advanced' },
];

/** Settings that moved to Setup: an old `/settings/<key>` address opens their one place. */
const MOVED: Record<string, string> = {
  memory: MACHINES_DEFAULTS_PATH,
  cpu: MACHINES_DEFAULTS_PATH,
  public: POOL_PATH,
  timeout: POOL_PATH,
  order: POOL_PATH,
  name: POOL_PATH,
  cloud: CLOUD_PATH,
  machines: MACHINES_SETUP_PATH,
};

// ---------------------------------------------------------------------------------------------------------------
// One setting, changed in place

/** The draft of one setting: it saves itself a moment after the last change when it is valid (no Save button). */
function useInPlace(d: SettingDef, saved: string) {
  const [draft, setDraft] = useState<string | null>(null);
  const value = draft ?? saved;
  const f = d.field;
  const error =
    draft === null
      ? ''
      : f.t === 'text' && f.pattern && !f.pattern.test(value)
        ? (f.error ?? 'This value is not valid.')
        : f.t === 'number' && (Number(value) < f.min || Number(value) > f.max)
          ? `Use ${f.min} to ${f.max} ${f.unit}.`
          : '';
  useEffect(() => {
    if (draft === null || error) return;
    const id = window.setTimeout(() => {
      saveSetting(d.key, draft);
      setDraft(null);
    }, 700);
    return () => window.clearTimeout(id);
  }, [draft, error, d.key]);
  return { value, error, changed: draft !== null && draft !== saved, set: setDraft };
}

function Control({ d, saved }: { d: SettingDef; saved: string }) {
  const v = useInPlace(d, saved);
  const f = d.field;
  if (isViewer())
    return (
      <TextField
        label={d.name}
        value={d.show(saved)}
        readOnly
        onChange={() => undefined}
        width="medium"
      />
    );
  if (f.t === 'number')
    return (
      <NumberField
        label={d.name}
        value={Number(v.value)}
        unit={f.unit}
        min={f.min}
        max={f.max}
        changed={v.changed}
        error={v.error || undefined}
        onChange={(n) => v.set(String(n))}
      />
    );
  if (f.t === 'switch')
    return (
      <Switch
        label={d.name}
        on={v.value === 'on'}
        onChange={(on) => saveSetting(d.key, on ? 'on' : 'off')}
      />
    );
  if (f.t === 'text')
    return (
      <TextField
        label={d.name}
        value={v.value}
        mono={f.mono}
        changed={v.changed}
        error={v.error || undefined}
        onChange={v.set}
        width="medium"
      />
    );
  if (d.key === 'updates')
    return (
      <UpdateWindowField
        label={d.name}
        value={v.value}
        onChange={(x) => saveSetting(d.key, x)}
      />
    );
  if (d.key === 'backup')
    return (
      <BackupField
        label={d.name}
        value={v.value}
        choices={f.options}
        onChange={(x) => saveSetting(d.key, x)}
      />
    );
  return (
    <SelectField
      label={d.name}
      value={v.value}
      choices={f.options.map((o) => ({ value: o.value, label: o.label }))}
      onChange={(x) => saveSetting(d.key, x)}
    />
  );
}

/** LOOK218 (D349): a daily backup shows its time with the one TimePicker; Off has none. */
function BackupField(p: {
  label: string;
  value: string;
  choices: readonly { value: string; label: string }[];
  onChange: (v: string) => void;
}) {
  const m = /^(7|30) (\d\d:\d\d)$/.exec(p.value);
  const keep = m?.[1] ?? (p.value === 'off' ? 'off' : '7');
  const at = m?.[2] ?? '03:00';
  return (
    <>
      <SelectField
        label={p.label}
        value={keep}
        choices={p.choices.map((o) => ({ value: o.value, label: o.label }))}
        onChange={(c) => p.onChange(c === 'off' ? 'off' : `${c} ${at}`)}
      />
      {keep === 'off' ? null : (
        <TimePicker
          label={TW.backupAt}
          value={at}
          onChange={(x) => p.onChange(`${keep} ${x}`)}
        />
      )}
    </>
  );
}

/** LOOK143 (owner, 05 Dec), kept: Nights shows its From and Until pickers. */
function UpdateWindowField(p: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  const m = /^night (\d\d:\d\d)-(\d\d:\d\d)$/.exec(p.value);
  const from = m?.[1] ?? '02:00';
  const until = m?.[2] ?? '05:00';
  const choice = m || p.value === 'night' ? 'night' : p.value;
  const night = (a: string, b: string) => `night ${a}-${b}`;
  return (
    <>
      <SelectField
        label={p.label}
        value={choice}
        choices={[
          { value: 'night', label: `Nights, ${from} to ${until}` },
          { value: 'idle', label: 'When the pool is idle' },
          { value: 'manual', label: 'Only when I press Update' },
        ]}
        onChange={(c) => p.onChange(c === 'night' ? night(from, until) : c)}
      />
      {choice === 'night' ? (
        <>
          <TimePicker
            label={TW.from}
            value={from}
            onChange={(x) => p.onChange(night(x, until))}
          />
          <TimePicker
            label={TW.until}
            value={until}
            onChange={(x) => p.onChange(night(from, x))}
          />
          {from === until ? (
            <Message tone="problem">Choose a From that differs from Until.</Message>
          ) : null}
        </>
      ) : null}
    </>
  );
}

export function SettingLine({
  d,
  values,
}: {
  d: SettingDef;
  values: Record<string, string>;
}) {
  const saved = values[d.key] ?? d.value;
  // A typed field starts again from a new saved value; a field that saves at once keeps its place, so a picker
  // keeps focus while its arrows or keys change the value (LOOK218).
  const typed = d.field.t === 'number' || d.field.t === 'text';
  return (
    <SettingRow
      name={d.name}
      control={<Control key={typed ? saved : d.key} d={d} saved={saved} />}
      scope={W.scope}
      defaultText={d.show(d.value)}
      same={saved === d.value}
      locked={isViewer() ? W.viewer : undefined}
      onUseDefault={() => saveSetting(d.key, d.value)}
    />
  );
}

// ---------------------------------------------------------------------------------------------------------------
// The sections

function UpdatesFacts() {
  const s = useStore();
  const ready = demoOn('update') && !s.fixed.update;
  const installed = s.fixed.update ? NEXT_VERSION : APP_VERSION;
  return (
    <FactGrid
      dense
      items={[
        { name: W.installed, value: installed },
        {
          name: W.available,
          value: ready ? (
            <Status kind="waiting" word={NEXT_VERSION} />
          ) : (
            <Status kind="ok" word={W.upToDate} />
          ),
        },
      ]}
    />
  );
}

function UpdatesAction() {
  const s = useStore();
  const ready = demoOn('update') && !s.fixed.update;
  const busy = Boolean(s.busy.update);
  return (
    <Button
      kind="default"
      busy={busy}
      busyLabel={W.updating}
      disabled={isViewer() || (!ready && !busy)}
      reason={
        isViewer()
          ? W.viewer
          : `${s.fixed.update ? NEXT_VERSION : APP_VERSION} is the latest.`
      }
      reasonQuiet
      onPress={() =>
        runFix('update', 2500, {
          kind: 'person',
          who: 'luis-mc',
          text: `luis-mc updated crsp from ${APP_VERSION} to ${NEXT_VERSION}.`,
          code: `update.install from=${APP_VERSION} to=${NEXT_VERSION} actor=luis-mc`,
        })
      }
    >
      {W.update}
    </Button>
  );
}

function AdvancedActions() {
  const s = useStore();
  const [exported, setExported] = useState(false);
  return (
    <>
      <Button
        busy={Boolean(s.busy.backup)}
        busyLabel={W.backingUp}
        disabled={isViewer()}
        reason={W.viewer}
        reasonQuiet
        onPress={() =>
          runFix('backup', 1500, {
            kind: 'person',
            who: 'luis-mc',
            text: 'luis-mc made a backup.',
            code: 'backup.now actor=luis-mc',
          })
        }
      >
        {s.fixed.backup ? `${W.backupNow} (done)` : W.backupNow}
      </Button>
      <Button
        disabled={isViewer()}
        reason={W.viewer}
        reasonQuiet
        onPress={() => {
          setExported(true);
          log({
            kind: 'person',
            who: 'luis-mc',
            text: 'luis-mc exported the config.',
            code: 'config.export actor=luis-mc',
          });
        }}
      >
        {exported ? `${W.exportConfig} (done)` : W.exportConfig}
      </Button>
    </>
  );
}

function SectionPane({ sec, number }: { sec: Section; number: 1 | 2 | 3 | 4 }) {
  const s = useStore();
  const defs = SETTING_DEFS.filter((d) => d.group === sec.group);
  const last = s.audit.find((a) => a.kind === 'person');
  const update = sec.id === 'updates' && demoOn('update') && !s.fixed.update;
  return (
    <Pane
      id={sec.id}
      number={number}
      title={sec.group}
      count={defs.length}
      tone={update ? 'needs' : undefined}
      actions={
        sec.id === 'updates' ? (
          <UpdatesAction />
        ) : sec.id === 'notices' ? (
          <LinkButton to={AUDIT_PATH}>{W.auditOpen}</LinkButton>
        ) : sec.id === 'advanced' ? (
          <AdvancedActions />
        ) : undefined
      }
    >
      {sec.id === 'updates' ? <UpdatesFacts /> : null}
      <SettingRows>
        {defs.map((d) => (
          <SettingLine key={d.key} d={d} values={s.settings} />
        ))}
      </SettingRows>
      {sec.id === 'notices' ? (
        <FactGrid
          dense
          items={[{ name: W.lastChange, value: last?.text ?? W.noChange }]}
        />
      ) : null}
    </Pane>
  );
}

export function SettingsScreen() {
  const s = useStore();
  const { key } = useParams();
  const { pathname } = useLocation();
  const moved = key ? MOVED[key] : undefined;
  const target =
    pathname === UPDATES_PATH
      ? 'updates'
      : key
        ? SECTIONS.find((x) =>
            SETTING_DEFS.some((d) => d.key === key && d.group === x.group),
          )?.id
        : undefined;
  useEffect(() => {
    if (target) document.getElementById(target)?.scrollIntoView({ block: 'start' });
  }, [target]);
  if (moved) return <Navigate to={moved} replace />;
  const lead = `${W.lead}${s.busy.update ? ` ${W.updating} to ${NEXT_VERSION}.` : ''}`;
  return (
    <Page>
      <PageHeader title={W.title} lead={lead} />
      {/* LOOK218: one line naming where the values that left Settings live now. */}
      <p className="p-fold-line">
        {W.movedLead} <TextLink to={POOL_PATH}>{W.movedPool}</TextLink>,{' '}
        <TextLink to={MACHINES_DEFAULTS_PATH}>{W.movedDefaults}</TextLink>,{' '}
        <TextLink to={INSTALLERS_PATH}>{W.movedInstallers}</TextLink> {W.and}{' '}
        <TextLink to={GITHUB_PATH}>{W.githubTitle}</TextLink>.
      </p>
      {isViewer() ? <Message tone="note">{W.viewerNote}</Message> : null}
      <CardGrid columns={2}>
        {SECTIONS.map((sec, i) => (
          <SectionPane key={sec.id} sec={sec} number={(i + 1) as 1 | 2 | 3 | 4} />
        ))}
      </CardGrid>
    </Page>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// Audit log

const AUDIT_COLUMNS: Column<AuditEntry>[] = [
  { id: 'at', header: W.when, cell: (a) => a.at, sort: (a) => a.at, line: 2 },
  { id: 'who', header: W.who, cell: (a) => a.who, sort: (a) => a.who, line: 1 },
  { id: 'what', header: W.what, grow: 3, cell: (a) => a.text, line: 1, wrap: true },
  {
    id: 'kind',
    header: W.source,
    cell: (a) => (
      <Status
        kind={a.kind === 'person' ? 'info' : 'off'}
        word={a.kind === 'person' ? 'person' : 'crsp'}
      />
    ),
    sort: (a) => a.kind,
    secondary: true,
  },
];

export function AuditScreen() {
  const { audit } = useStore();
  const [fv, setFv] = useQueryFilters(['from', 'who']);
  const [q, setQ] = useState('');
  const from = fv.from ?? 'person';
  const who = fv.who ?? '';
  const people = [...new Set(audit.map((a) => a.who))].sort();
  const rows = audit.filter(
    (a) =>
      (!from || from === 'all' || a.kind === from) &&
      (!who || a.who === who) &&
      (!q || `${a.text} ${a.code}`.toLowerCase().includes(q.toLowerCase())),
  );
  return (
    <Page>
      <PageHeader title={W.auditTitle} lead={W.auditLead} />
      <FilterBar
        label={W.auditTitle}
        search={{ value: q, onChange: setQ, label: W.auditSearch }}
        filters={[
          {
            id: 'from',
            label: W.source,
            kind: 'chips',
            value: from,
            options: [
              { value: 'all', label: 'All', count: audit.length },
              {
                value: 'person',
                label: W.person,
                count: audit.filter((a) => a.kind === 'person').length,
              },
              {
                value: 'machine',
                label: W.machine,
                count: audit.filter((a) => a.kind === 'machine').length,
              },
            ],
          },
          {
            id: 'who',
            label: W.who,
            allLabel: 'Everyone',
            value: who,
            options: people.map((p) => ({ value: p, label: p })),
          },
        ]}
        onChange={setFv}
        count={`${rows.length} ${rows.length === 1 ? 'change' : 'changes'}`}
      />
      <Pane title={W.auditTitle} count={rows.length}>
        {rows.length === 0 ? (
          <Message tone="note">{W.auditEmpty}</Message>
        ) : (
          <Table<AuditEntry>
            caption={W.auditTitle}
            columns={AUDIT_COLUMNS}
            rows={rows}
            rowKey={(a) => a.id}
            rowLabel={(a) => a.text}
            fold="lines"
            detail={{ label: 'Details', render: (a) => <code>{a.code}</code> }}
          />
        )}
      </Pane>
    </Page>
  );
}
