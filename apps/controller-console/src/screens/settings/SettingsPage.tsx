// Settings as the prototype has it (LOOK215, settings215.tsx; CRSP747): four plainly named sections in two rows of two
// equal panes (stacked at phone width). A setting with one value is one shared SettingRow: name, value, change in place,
// the default beside it; a change saves at once and the controller writes the audit log. A setting that is a page of its
// own (Users, Notices, Network ports, ...) is a row under its section that opens that page. Shared parts only.
import {
  Button,
  CardGrid,
  FactGrid,
  LinkButton,
  Message,
  MoreSection,
  NumberField,
  Page,
  PageHeader,
  Pane,
  RowList,
  SelectField,
  SettingRow,
  SettingRows,
  Status,
  Text,
  TextLink,
  TimeOfDayPicker,
  type RowItem,
} from '@crsp/ui';
import { Fragment, useEffect, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { unwrap, useClient, type Schemas } from '../../api/api';
import { useCommand, useLoad } from '../../api/hooks';
import { useLifecycle } from '../../api/lifecycle';
import { useSession } from '../../auth/session';
import { GITHUB_PATH, MACHINES_PATH, POOL_PATH } from '../crsp/common/paths';
import { rowOf, useSettingValues, type Values } from './settingRows';
import {
  SECTIONS,
  PROTOTYPE_KEYS,
  SECTION_OF,
  SETTINGS_WORDS as W,
  type SectionId,
} from './settingsWords';

type Settings = Schemas['Settings'];

/** One row of a section: a setting changed in place, or a setting that opens its own page (`page:<key>`). */
type Entry = 'stay' | 'window' | 'history' | 'logs' | 'backup' | `page:${string}`;

/** The rows of each section in the prototype's order (settings215.tsx, store.ts SETTING_DEFS). A setting the API holds
 * as more than one value (a list, channels, a restart) is a row that opens its page, in the same place. */
const ROWS: Record<SectionId, readonly Entry[]> = {
  appearance: ['page:look', 'stay', 'page:users', 'page:signin-address'],
  updates: ['window'],
  notices: ['page:notices', 'history', 'logs'],
  advanced: ['page:port', 'backup', 'page:cli-tokens', 'page:metrics', 'page:tray-links'],
};

/** Console settings the prototype's Settings does not list (or moved to Setup, which does not hold them yet): one fold
 * under Advanced keeps them one press away (owner questions 2 and 3 of CRSP747). */
const MORE_ROWS: readonly string[] = [
  // The console's Updates page (check, restart, import installers, remove crsp): its own title here, since the Update
  // window above already is the in-place row (owner question 4 of CRSP747).
  'updates',
  'backups',
  'webhooks',
  'app-key',
  'budgets',
  'memory',
  'cpu',
  'public',
  'timeout',
  'order',
  'cloud',
];

const HISTORY = {
  key: 'retention_job_history_days',
  name: 'Keep job history',
  unit: 'days',
  min: 7,
  max: 400,
  fallback: 90,
} as const;
const LOGS = {
  key: 'retention_logs_days',
  name: 'Log retention',
  unit: 'days',
  min: 1,
  max: 90,
  fallback: 14,
} as const;
const BACKUP_KEEP = {
  key: 'backup_keep_days',
  name: 'Backups kept',
  unit: 'days',
  min: 1,
  max: 365,
  fallback: 14,
} as const;
const BACKUP_TIME = 'backup_time_local';
const BACKUP_TIME_DEFAULT = '03:00';

/** Whether this person may change a setting; the reason when not (a viewer). */
function useCanChange(): { locked: string | undefined } {
  const session = useSession();
  return { locked: session.can('owner') ? undefined : W.viewer };
}

// ---------------------------------------------------------------------------------------------------------------
// One number of the settings API, changed in place

type NumberDef = typeof HISTORY | typeof LOGS | typeof BACKUP_KEEP;

function NumberRow({
  def,
  settings,
  reload,
  locked,
}: {
  def: NumberDef;
  settings: Settings;
  reload: () => void;
  locked: string | undefined;
}) {
  const client = useClient();
  const saved = settings[def.key] ?? def.fallback;
  const save = useCommand(async (n: number) => {
    await unwrap(client.PATCH('/api/v1/settings', { body: { [def.key]: n } }));
    reload();
  });
  const set = (n: number) => void save.run(n);
  return (
    <SettingRow
      name={def.name}
      control={
        <NumberField
          label={def.name}
          value={saved}
          unit={def.unit}
          min={def.min}
          max={def.max}
          error={save.error}
          onChange={set}
        />
      }
      scope={W.scope}
      defaultText={`${def.fallback} ${def.unit}`}
      same={saved === def.fallback}
      locked={locked}
      onUseDefault={() => set(def.fallback)}
    />
  );
}

function BackupRow({
  settings,
  reload,
  locked,
}: {
  settings: Settings;
  reload: () => void;
  locked: string | undefined;
}) {
  const client = useClient();
  const time = settings.backup_time_local ?? BACKUP_TIME_DEFAULT;
  const save = useCommand(async (body: Partial<Settings>) => {
    await unwrap(client.PATCH('/api/v1/settings', { body }));
    reload();
  });
  const keep = settings[BACKUP_KEEP.key] ?? BACKUP_KEEP.fallback;
  // The prototype's one Backups row: how many daily copies are kept and the time of day they are made (LOOK218, D349).
  return (
    <SettingRow
      name={W.backups}
      control={
        <>
          <NumberField
            label={W.backups}
            value={keep}
            unit={W.backupsUnit}
            min={BACKUP_KEEP.min}
            max={BACKUP_KEEP.max}
            error={save.error}
            onChange={(n) => void save.run({ [BACKUP_KEEP.key]: n })}
          />
          <TimeOfDayPicker
            label={W.backupAt}
            value={time}
            onChange={(t) => void save.run({ [BACKUP_TIME]: t })}
          />
        </>
      }
      scope={W.scope}
      defaultText={`Daily ${BACKUP_TIME_DEFAULT}, keep ${BACKUP_KEEP.fallback}`}
      same={time === BACKUP_TIME_DEFAULT && keep === BACKUP_KEEP.fallback}
      locked={locked}
      onUseDefault={() =>
        void save.run({
          [BACKUP_KEEP.key]: BACKUP_KEEP.fallback,
          [BACKUP_TIME]: BACKUP_TIME_DEFAULT,
        })
      }
    />
  );
}

// ---------------------------------------------------------------------------------------------------------------
// Stay signed in, Update window

const STAY = [
  { value: '4', label: '4 hours' },
  { value: '12', label: '12 hours' },
  { value: '24', label: '24 hours' },
  { value: '168', label: '7 days' },
] as const;
const STAY_DEFAULT = '12';

function StayRow({ locked }: { locked: string | undefined }) {
  const client = useClient();
  const { result, reload } = useLoad(
    () => unwrap(client.GET('/api/v1/settings/sign-in')),
    [],
  );
  const save = useCommand(async (hours: string) => {
    await unwrap(
      client.PUT('/api/v1/settings/sign-in', {
        body:
          hours === STAY_DEFAULT && result.state === 'ready'
            ? {
                idle_minutes: result.data.default_idle_minutes,
                max_age_minutes: result.data.default_max_age_minutes,
              }
            : { stay_hours: Number(hours) as 4 | 12 | 24 | 168 },
      }),
    );
    reload();
  });
  if (result.state !== 'ready') return null;
  const d = result.data;
  // The controller's default is 12 hours idle within 7 days at most (D163): the prototype's "12 hours", the default.
  const atDefault =
    d.idle_minutes === d.default_idle_minutes &&
    d.max_age_minutes === d.default_max_age_minutes;
  const now: string = atDefault
    ? STAY_DEFAULT
    : d.stay_hours == null
      ? ''
      : String(d.stay_hours);
  return (
    <SettingRow
      name="Stay signed in"
      control={
        <SelectField
          label="Stay signed in"
          value={now}
          choices={
            now === '' ? [{ value: '', label: 'Another length' }, ...STAY] : [...STAY]
          }
          onChange={(h) => (h ? void save.run(h) : undefined)}
        />
      }
      scope={W.scope}
      defaultText="12 hours"
      same={now === STAY_DEFAULT}
      locked={locked}
      onUseDefault={() => void save.run(STAY_DEFAULT)}
    />
  );
}

type Choice = 'night' | 'idle' | 'manual';

function UpdateWindowRow({ locked }: { locked: string | undefined }) {
  const api = useLifecycle();
  const { result, reload } = useLoad(() => api.status(), []);
  const save = useCommand(async (c: Choice | { from: string; until: string }) => {
    if (typeof c === 'string') await api.setChoice(c);
    else await api.setWindow(c.from, c.until);
    reload();
  });
  if (result.state !== 'ready') return null;
  const s = result.data;
  const choice: Choice =
    s.policy === 'ask_first' ? 'manual' : s.window ? 'night' : 'idle';
  const from = s.window?.start ?? '02:00';
  const until = s.window?.end ?? '05:00';
  return (
    <SettingRow
      name="Update window"
      control={
        <>
          <SelectField
            label="Update window"
            value={choice}
            choices={[
              { value: 'night', label: `Nights, ${from} to ${until}` },
              { value: 'idle', label: 'When the pool is idle' },
              { value: 'manual', label: 'Only when I press Update' },
            ]}
            onChange={(c) => void save.run(c as Choice)}
          />
          {choice === 'night' ? (
            <>
              <TimeOfDayPicker
                label={W.from}
                value={from}
                onChange={(x) => void save.run({ from: x, until })}
              />
              <TimeOfDayPicker
                label={W.until}
                value={until}
                onChange={(x) => void save.run({ from, until: x })}
              />
              {from === until ? <Message tone="problem">{W.sameTimes}</Message> : null}
            </>
          ) : null}
          {save.error ? <Message tone="problem">{save.error}</Message> : null}
        </>
      }
      scope={W.scope}
      defaultText="Nights, 02:00 to 05:00"
      same={choice === 'night' && from === '02:00' && until === '05:00'}
      locked={locked}
      onUseDefault={() => void save.run({ from: '02:00', until: '05:00' })}
    />
  );
}

// ---------------------------------------------------------------------------------------------------------------
// The sections

function UpdatesFacts() {
  const api = useLifecycle();
  const { result } = useLoad(() => api.status(), []);
  if (result.state !== 'ready') return null;
  const s = result.data;
  return (
    <FactGrid
      dense
      items={[
        { name: W.installed, value: s.current },
        {
          name: W.available,
          value: s.available ? (
            <Status kind="waiting" word={s.available} />
          ) : (
            <Status kind="ok" word={W.upToDate} />
          ),
        },
      ]}
    />
  );
}

function UpdatesAction({ locked }: { locked: string | undefined }) {
  const api = useLifecycle();
  const navigate = useNavigate();
  const { result } = useLoad(() => api.status(), []);
  const s = result.state === 'ready' ? result.data : undefined;
  const busy = s
    ? ['downloading', 'verifying', 'installing', 'testing'].includes(s.state)
    : false;
  return (
    <Button
      busy={busy}
      busyLabel={W.updating}
      disabled={Boolean(locked) || (!s?.available && !busy)}
      reason={locked ?? `${s?.current ?? 'This version'} is the latest.`}
      reasonQuiet
      onPress={() => void navigate('/settings/updates/review')}
    >
      {W.update}
    </Button>
  );
}

function AdvancedActions({ locked }: { locked: string | undefined }) {
  const client = useClient();
  const [done, setDone] = useState(false);
  const backup = useCommand(async () => {
    await unwrap(client.POST('/api/v1/backups'));
    setDone(true);
  });
  return (
    <>
      <Button
        busy={backup.busy}
        busyLabel={W.backingUp}
        disabled={Boolean(locked)}
        reason={locked}
        reasonQuiet
        onPress={() => void backup.run()}
      >
        {done ? `${W.backupNow} (done)` : W.backupNow}
      </Button>
      <LinkButton to="/settings/export">{W.exportConfig}</LinkButton>
    </>
  );
}

function itemOf(key: string, values: Values): RowItem | undefined {
  const r = rowOf(key);
  if (!r) return undefined;
  return {
    key: r.key,
    title: r.key === 'updates' ? W.updatesPage : r.name,
    line: r.key === 'updates' ? W.updatesPageLine : (values[r.key] ?? r.fallback),
    aside: r.aside,
    to: r.to ?? `/settings/${r.key}`,
  };
}

/** The entries of a section as parts: in-place rows in SettingRows, runs of page rows in one RowList, in order. */
function sectionRows(
  entries: readonly Entry[],
  inPlace: (e: Exclude<Entry, `page:${string}`>) => ReactNode,
  values: Values,
): ReactNode[] {
  const out: ReactNode[] = [];
  let pages: RowItem[] = [];
  let rows: ReactNode[] = [];
  const flush = () => {
    if (rows.length) out.push(<SettingRows key={`r${out.length}`}>{rows}</SettingRows>);
    if (pages.length) out.push(<RowList key={`p${out.length}`} items={pages} />);
    rows = [];
    pages = [];
  };
  for (const e of entries) {
    if (e.startsWith('page:')) {
      if (rows.length) flush();
      const item = itemOf(e.slice(5), values);
      if (item) pages.push(item);
    } else {
      if (pages.length) flush();
      rows.push(
        <Fragment key={e}>{inPlace(e as Exclude<Entry, `page:${string}`>)}</Fragment>,
      );
    }
  }
  flush();
  return out;
}

function SectionPane({
  id,
  title,
  number,
  settings,
  reload,
  values,
  locked,
}: {
  id: SectionId;
  title: string;
  number: 1 | 2 | 3 | 4;
  settings: Settings;
  reload: () => void;
  values: Values;
  locked: string | undefined;
}) {
  const entries = ROWS[id];
  const inPlace = (e: Exclude<Entry, `page:${string}`>): ReactNode =>
    e === 'stay' ? (
      <StayRow locked={locked} />
    ) : e === 'window' ? (
      <UpdateWindowRow locked={locked} />
    ) : e === 'history' ? (
      <NumberRow def={HISTORY} settings={settings} reload={reload} locked={locked} />
    ) : e === 'logs' ? (
      <NumberRow def={LOGS} settings={settings} reload={reload} locked={locked} />
    ) : (
      <BackupRow settings={settings} reload={reload} locked={locked} />
    );
  const more = MORE_ROWS.flatMap((k) => itemOf(k, values) ?? []);
  return (
    <Pane
      id={id}
      number={number}
      title={title}
      count={entries.length}
      actions={
        id === 'updates' ? (
          <UpdatesAction locked={locked} />
        ) : id === 'notices' ? (
          <LinkButton to="/settings/audit">{W.auditOpen}</LinkButton>
        ) : id === 'advanced' ? (
          <AdvancedActions locked={locked} />
        ) : undefined
      }
    >
      {id === 'updates' ? <UpdatesFacts /> : null}
      {sectionRows(entries, inPlace, values)}
      {id === 'notices' ? (
        <FactGrid
          dense
          items={[{ name: W.lastChange, value: values['last-change'] ?? W.noChange }]}
        />
      ) : null}
      {id === 'advanced' && more.length ? (
        <MoreSection title={W.more}>
          <RowList items={more} />
        </MoreSection>
      ) : null}
    </Pane>
  );
}

/** `/settings` and the address of one setting that is in a section: the page scrolls to that section. */
export function SettingsPage({ focus }: { focus?: string | undefined }) {
  const client = useClient();
  const { values } = useSettingValues();
  const { result, reload } = useLoad(() => unwrap(client.GET('/api/v1/settings')), []);
  const { locked } = useCanChange();
  const target = focus ? (SECTION_OF[focus] ?? PROTOTYPE_KEYS[focus]) : undefined;
  useEffect(() => {
    if (target) document.getElementById(target)?.scrollIntoView?.({ block: 'start' });
  }, [target, result.state]);
  const settings = result.state === 'ready' ? result.data : {};
  return (
    <Page>
      <PageHeader title={W.title} lead={W.lead} />
      {/* LOOK218: one line naming where the values that left Settings live now. */}
      <Text tone="muted">
        {W.movedLead} <TextLink to={POOL_PATH}>{W.movedPool}</TextLink>,{' '}
        <TextLink to={MACHINES_PATH}>{W.movedDefaults}</TextLink>,{' '}
        <TextLink to="/settings/agent-installers">{W.movedInstallers}</TextLink> {W.and}{' '}
        <TextLink to={GITHUB_PATH}>{W.movedGithub}</TextLink>.
      </Text>
      {locked ? <Message tone="note">{W.viewerNote}</Message> : null}
      <CardGrid columns={2}>
        {SECTIONS.map((sec, i) => (
          <SectionPane
            key={sec.id}
            id={sec.id}
            title={sec.title}
            number={(i + 1) as 1 | 2 | 3 | 4}
            settings={settings}
            reload={reload}
            values={values}
            locked={locked}
          />
        ))}
      </CardGrid>
    </Page>
  );
}
