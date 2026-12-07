// LOOK122: Settings, round 2 (D168, D173). One list of values in the groups Pool, You and System; Advanced is a real
// collapsible group of the same kind of rows. A click opens one setting alone: its field, why it matters, what Save
// does, and Save and Cancel. Save shows the saved state and the list value updates. The audit log is under System:
// people's changes as sentences, machine reports behind a switch, codes only under Details.
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ActionBar,
  Button,
  CheckRow,
  ChoiceField,
  FactGrid,
  Message,
  NumberField,
  Page,
  PageHeader,
  Pane,
  Switch,
  TextField,
  TimePicker,
} from '@crsp/ui';
import {
  SETTING_DEFS,
  saveSetting,
  useStore,
  type SettingDef,
  type SettingGroup,
} from './store';
import { GithubPanel } from './elements9';
import { RowList, type RowItem } from './ui6';

const rowOf = (d: SettingDef, value: string): RowItem => ({
  key: d.key,
  title: d.name,
  line: d.show(value),
  aside: 'Change',
  to: `/settings/${d.key}`,
});

function Group({
  group,
  values,
}: {
  group: SettingGroup;
  values: Record<string, string>;
}) {
  const items = SETTING_DEFS.filter((d) => d.group === group && d.key !== 'cloud').map(
    (d) => rowOf(d, values[d.key] ?? d.value),
  );
  if (group === 'System')
    items.push({
      key: 'audit',
      title: 'Audit log',
      line: 'Who changed what, as sentences',
      aside: 'Open',
      to: '/settings/audit',
    });
  return (
    <Pane title={group} count={items.length}>
      <RowList items={items} />
    </Pane>
  );
}

export function SettingsScreen() {
  const { settings, audit } = useStore();
  const last = audit.find((a) => a.kind === 'person');
  const adv = SETTING_DEFS.filter((d) => d.group === 'Advanced').map((d) =>
    rowOf(d, settings[d.key] ?? d.value),
  );
  return (
    <Page>
      <PageHeader
        title="Settings"
        lead="One list of values. Click one to change it on its own page."
      />
      <GithubPanel />
      <div className="p-three">
        <Group group="Pool" values={settings} />
        <Group group="You" values={settings} />
        <Group group="System" values={settings} />
      </div>
      <div className="p-adv">
        <Pane title="Advanced" count={adv.length}>
          <RowList items={adv} />
        </Pane>
      </div>
      <p className="p-fold-line">
        Last change: {last?.text ?? 'none yet'}{' '}
        <Link className="ds-link" to="/settings/audit">
          Open the audit log
        </Link>
        .
      </p>
    </Page>
  );
}

/** One setting alone: the value, why it matters, what Save does, Save and Cancel. */
export function SettingScreen() {
  const { key = '' } = useParams();
  const nav = useNavigate();
  const { settings } = useStore();
  const d = SETTING_DEFS.find((x) => x.key === key);
  const saved = d ? (settings[d.key] ?? d.value) : '';
  const [draft, setDraft] = useState<string | null>(null);
  const [phase, setPhase] = useState<'edit' | 'saving' | 'saved'>('edit');
  const [error, setError] = useState('');
  if (!d) return <Message tone="note">This setting is not in the prototype.</Message>;
  const value = draft ?? saved;
  const changed = value !== saved;
  const f = d.field;
  const save = () => {
    if (f.t === 'text' && f.pattern && !f.pattern.test(value)) {
      setError(f.error ?? 'This value is not valid.');
      return;
    }
    if (f.t === 'number' && (Number(value) < f.min || Number(value) > f.max)) {
      setError(`Use a value from ${f.min} to ${f.max} ${f.unit}.`);
      return;
    }
    setError('');
    setPhase('saving');
    window.setTimeout(() => {
      saveSetting(d.key, value);
      setDraft(null);
      setPhase('saved');
    }, 700);
  };
  const edit = (v: string) => {
    setDraft(v);
    setPhase('edit');
    setError('');
  };
  return (
    <Page>
      <PageHeader title={d.name} lead={d.why} />
      <FactGrid
        dense
        items={[
          { name: 'Now', value: d.show(saved) },
          { name: 'After Save', value: d.effect },
        ]}
      />
      <Pane title="Change it">
        {f.t === 'number' ? (
          <NumberField
            label={d.name}
            value={Number(value)}
            unit={f.unit}
            min={f.min}
            max={f.max}
            changed={changed}
            error={error || undefined}
            onChange={(n) => edit(String(n))}
            help={`From ${f.min} to ${f.max} ${f.unit}.`}
          />
        ) : null}
        {f.t === 'choice' && d.key === 'updates' ? (
          <UpdateWindowField
            value={value}
            changed={changed}
            label={d.name}
            onChange={edit}
          />
        ) : null}
        {f.t === 'choice' && d.key !== 'updates' ? (
          <ChoiceField
            label={d.name}
            value={value}
            changed={changed}
            choices={f.options.map((o) => ({ ...o }))}
            onChange={edit}
          />
        ) : null}
        {f.t === 'text' ? (
          <TextField
            label={d.name}
            value={value}
            mono={f.mono}
            changed={changed}
            error={error || undefined}
            help={`For example ${f.hint}.`}
            onChange={edit}
            width="short"
          />
        ) : null}
        {f.t === 'switch' ? (
          <CheckRow
            label={value === 'on' ? f.on : f.off}
            checked={value === 'on'}
            changed={changed}
            onChange={(on) => edit(on ? 'on' : 'off')}
            help="Takes effect when you press Save."
          />
        ) : null}
      </Pane>
      {phase === 'saved' ? (
        <Message tone="done">Saved. The list now says: {d.show(saved)}.</Message>
      ) : null}
      <ActionBar
        label={d.name}
        status={
          phase === 'saving'
            ? 'Saving'
            : phase === 'saved'
              ? 'Saved'
              : changed
                ? 'Unsaved change'
                : 'Nothing changed yet.'
        }
        secondary={
          <Button onPress={() => void nav('/settings')}>
            {phase === 'saved' ? 'Done' : 'Cancel'}
          </Button>
        }
        primary={
          <Button
            kind="primary"
            busy={phase === 'saving'}
            busyLabel="Saving"
            disabled={!changed}
            reason="Nothing changed yet."
            reasonQuiet
            onPress={save}
          >
            Save
          </Button>
        }
      />
    </Page>
  );
}

/** Settings > System > Audit log: people's changes as sentences; machine reports behind a switch; codes under Details. */
export function AuditScreen() {
  const { audit } = useStore();
  const [machines, setMachines] = useState(false);
  const shown = audit.filter((a) => machines || a.kind === 'person');
  return (
    <Page>
      <PageHeader
        title="Audit log"
        lead="What people changed, newest first. crsp's own actions (cleaning, updates, new runners) are machine reports, hidden until you ask."
      />
      <Switch label="Show machine reports" on={machines} onChange={setMachines} />
      <Pane
        title={machines ? 'Changes and machine reports' : 'Changes'}
        count={shown.length}
      >
        <ul className="p-plain">
          {shown.map((a) => (
            <li key={a.id} className="p-prob">
              <span className="p-sub">{a.at}</span> {a.text}
              <details className="ds-details">
                <summary>Details</summary>
                <code className="p-errline">{a.code}</code>
              </details>
            </li>
          ))}
        </ul>
      </Pane>
    </Page>
  );
}

/** LOOK143 (owner, 05 Dec): the one-choice list keeps its three choices; Nights shows its From and Until pickers. */
function UpdateWindowField(p: {
  value: string;
  changed: boolean;
  label: string;
  onChange: (v: string) => void;
}) {
  const m = /^night (\d\d:\d\d)-(\d\d:\d\d)$/.exec(p.value);
  const from = m?.[1] ?? '02:00';
  const until = m?.[2] ?? '05:00';
  const choice = m || p.value === 'night' ? 'night' : p.value;
  const night = (f: string, u: string) => `night ${f}-${u}`;
  return (
    <>
      <ChoiceField
        label={p.label}
        value={choice}
        changed={p.changed}
        choices={[
          {
            value: 'night',
            label: `Nights, ${from} to ${until}`,
            description: 'Jobs rarely run then.',
          },
          { value: 'idle', label: 'Whenever the pool is idle' },
          { value: 'manual', label: 'Only when I press Update' },
        ]}
        onChange={(c) => p.onChange(c === 'night' ? night(from, until) : c)}
      />
      {choice === 'night' ? (
        <>
          <TimePicker
            label="From"
            value={from}
            step={30}
            onChange={(v) => p.onChange(night(v, until))}
          />
          <TimePicker
            label="Until"
            value={until}
            step={30}
            onChange={(v) => p.onChange(night(from, v))}
          />
          {from === until ? (
            <Message tone="problem">Choose a From that differs from Until.</Message>
          ) : null}
        </>
      ) : null}
    </>
  );
}
