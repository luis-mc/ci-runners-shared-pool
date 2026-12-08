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
  NumberField,
  Page,
  PageHeader,
  Pane,
  RowList,
  SelectField,
  SettingRow,
  SettingRows,
  Status,
  TimeOfDayPicker,
  type RowItem,
} from '@crsp/ui';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { unwrap, useClient, type Schemas } from '../../api/api';
import { useCommand, useLoad } from '../../api/hooks';
import { useLifecycle } from '../../api/lifecycle';
import { useSession } from '../../auth/session';
import { rowOf, useSettingValues, type Values } from './settingRows';
import {
  SECTIONS,
  SECTION_OF,
  SETTINGS_WORDS as W,
  type SectionId,
} from './settingsWords';

type Settings = Schemas['Settings'];

/** The rows of a section that open a page of their own, in the order of the old list. */
const PAGE_ROWS: Record<SectionId, readonly string[]> = {
  appearance: ['look', 'sign-in', 'users', 'signin-address'],
  updates: ['updates', 'agent-installers'],
  notices: ['notices', 'history', 'logs'],
  advanced: [
    'backups',
    'port',
    'metrics',
    'cli-tokens',
    'tray-links',
    'webhooks',
    'app-key',
    'export',
    'budgets',
    // Pool values that the prototype moved to Setup; Setup does not hold them in the console yet (owner question).
    'memory',
    'cpu',
    'public',
    'timeout',
    'order',
    'cloud',
  ],
};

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
  const save = useCommand(async (t: string) => {
    await unwrap(client.PATCH('/api/v1/settings', { body: { [BACKUP_TIME]: t } }));
    reload();
  });
  return (
    <>
      <NumberRow def={BACKUP_KEEP} settings={settings} reload={reload} locked={locked} />
      <SettingRow
        name="Backup time"
        control={
          <TimeOfDayPicker
            label={W.backupAt}
            value={time}
            onChange={(t) => void save.run(t)}
          />
        }
        scope={W.scope}
        defaultText={BACKUP_TIME_DEFAULT}
        same={time === BACKUP_TIME_DEFAULT}
        locked={locked}
        onUseDefault={() => void save.run(BACKUP_TIME_DEFAULT)}
      />
      {save.error ? <Message tone="problem">{save.error}</Message> : null}
    </>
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
        body: { stay_hours: Number(hours) as 4 | 12 | 24 | 168 },
      }),
    );
    reload();
  });
  if (result.state !== 'ready') return null;
  const now: string =
    result.data.stay_hours == null ? '' : String(result.data.stay_hours);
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
  );
}

function itemOf(key: string, values: Values): RowItem | undefined {
  const r = rowOf(key);
  if (!r) return undefined;
  return {
    key: r.key,
    title: r.name,
    line: values[r.key] ?? r.fallback,
    aside: r.aside,
    to: r.to ?? `/settings/${r.key}`,
  };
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
  const items = PAGE_ROWS[id].flatMap((k) => itemOf(k, values) ?? []);
  const rows = (
    <SettingRows>
      {id === 'appearance' ? <StayRow locked={locked} /> : null}
      {id === 'updates' ? <UpdateWindowRow locked={locked} /> : null}
      {id === 'notices' ? (
        <>
          <NumberRow def={HISTORY} settings={settings} reload={reload} locked={locked} />
          <NumberRow def={LOGS} settings={settings} reload={reload} locked={locked} />
        </>
      ) : null}
      {id === 'advanced' ? (
        <BackupRow settings={settings} reload={reload} locked={locked} />
      ) : null}
    </SettingRows>
  );
  return (
    <Pane
      id={id}
      number={number}
      title={title}
      count={items.length}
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
      {rows}
      {items.length ? <RowList items={items} /> : null}
      {id === 'notices' ? (
        <FactGrid
          dense
          items={[{ name: W.lastChange, value: values['last-change'] ?? W.noChange }]}
        />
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
  const target = focus ? SECTION_OF[focus] : undefined;
  useEffect(() => {
    if (target) document.getElementById(target)?.scrollIntoView?.({ block: 'start' });
  }, [target, result.state]);
  const settings = result.state === 'ready' ? result.data : {};
  return (
    <Page>
      <PageHeader title={W.title} lead={W.lead} />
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
