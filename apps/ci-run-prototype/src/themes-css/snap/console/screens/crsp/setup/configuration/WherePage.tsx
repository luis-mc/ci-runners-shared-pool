// LOOK407 (owner D735 to D745, 16 Dec; study LOOK405 option A): Setup > Pool configuration > Where jobs run. One tab, one rule, one
// Save. The rule said once: your machines first, for $0; when they cannot take a job, the next place in the list that is on and
// has money left. Above it, when a job leaves your machines (two triggers, each with its own switch and minutes) and what the
// pool does for a system no machine offers. Then the places in order (your machines fixed first, GitHub-hosted runners, AWS,
// other runners by label) each with On/Off, the systems it runs, its money this month against its monthly limit, and a link to
// its own tab. Last, where jobs go now. A repository has no setting of its own (D737). Shared parts only (UX-2, UX-22, UX-71);
// the words are in whereWords.ts and in content.md, "Where jobs run, LOOK407".
import {
  ActionBar,
  Button,
  CheckRow,
  ChoiceField,
  Cluster,
  ErrorSummary,
  FieldGrid,
  Message,
  Meter,
  NumberField,
  Pane,
  SettingRow,
  SettingRows,
  Stack,
  Status,
  Switch,
  Table,
  Text,
  TextField,
  type Column,
} from '@snap/ui';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useClient } from '../../../../api/api';
import { useCommand, useLoad } from '../../../../api/hooks';
import { useSession } from '../../../../auth/session';
import { Load } from '../../../common';
import { awsGet, type AwsCatalog } from '../../../setup/awsApi';
import { AWS_PATH, HOSTED_PATH } from '../../common/paths';
import {
  PLACES_DEFAULTS,
  PLACE_NAME,
  SYSTEMS,
  SYSTEM_NAME,
  money,
  placeOf,
  placesGet,
  placesPut,
  type GoingRow,
  type MissingSystem,
  type PlaceId,
  type PlaceSystem,
  type PlacesAnswer,
  type Triggers,
} from './placesApi';
import { WHERE_WORDS as W } from './whereWords';

interface Draft {
  triggers: Triggers;
  missing: MissingSystem;
  order: PlaceId[];
  enabled: Record<PlaceId, boolean>;
  other: { label: string; systems: PlaceSystem[]; price: number; limit: number };
}

const startOf = (a: PlacesAnswer): Draft => {
  const o = placeOf(a, 'other');
  return {
    triggers: JSON.parse(JSON.stringify(a.triggers)) as Triggers,
    missing: a.missing_system,
    order: [...a.order],
    enabled: {
      hosted: placeOf(a, 'hosted').enabled,
      aws: placeOf(a, 'aws').enabled,
      other: o.enabled,
    },
    other: { label: o.label, systems: [...o.systems], price: o.price_usd_per_minute, limit: o.limit_usd },
  };
};
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

type Row = { kind: 'machines' } | { kind: 'place'; id: PlaceId };

const systemsText = (s: readonly PlaceSystem[]) => (s.length ? s.map((x) => SYSTEM_NAME[x]).join(', ') : 'None');

function Going({ rows }: { rows: readonly GoingRow[] }) {
  const cols: Column<GoingRow>[] = [
    { id: 'repo', header: W.colRepo, cell: (r) => r.repo, kind: 'grow', line: 1 },
    {
      id: 'goes',
      header: W.colGoes,
      cell: (r) => <Status kind={r.kind === 'fail' ? 'failed' : 'waiting'} word={r.goes_to} />,
      line: 1,
    },
    { id: 'why', header: W.colWhy, cell: (r) => r.why, secondary: false, wrap: true, line: 3 },
  ];
  return rows.length === 0 ? (
    <Text tone="muted">{W.nowEmpty}</Text>
  ) : (
    <Table caption={W.nowTitle} columns={cols} rows={rows} rowKey={(r) => r.repo} fold="lines" />
  );
}

function WhereForm({
  saved,
  awsConnected,
  reload,
}: {
  saved: PlacesAnswer;
  awsConnected: boolean;
  reload: () => void;
}) {
  const client = useClient();
  const session = useSession();
  const navigate = useNavigate();
  const [draft, setDraft] = useState<Draft>(() => startOf(saved));
  const [errors, setErrors] = useState<string[]>([]);
  const [done, setDone] = useState(false);
  const start = startOf(saved);
  const pending = !same(draft, start);
  const blocked = session.can('owner') ? undefined : session.whyNot('owner');
  const set = (patch: Partial<Draft>) => {
    setDone(false);
    setDraft({ ...draft, ...patch });
  };
  const move = (id: PlaceId, by: -1 | 1) => {
    const i = draft.order.indexOf(id);
    const j = i + by;
    if (j < 0 || j >= draft.order.length) return;
    const next = [...draft.order];
    next.splice(i, 1);
    next.splice(j, 0, id);
    set({ order: next });
  };
  const save = useCommand(async () => {
    const label = draft.other.label.trim();
    const problems: string[] = [];
    if (/[\s,"\\]/.test(label) || label.length > 100) problems.push(W.labelProblem);
    else if (draft.enabled.other && !label) problems.push(W.labelNeeded);
    setErrors(problems);
    if (problems.length) return false;
    await placesPut(client, {
      triggers: draft.triggers,
      missing_system: draft.missing,
      order: draft.order,
      places: {
        hosted: { enabled: draft.enabled.hosted },
        aws: { enabled: draft.enabled.aws },
        other: {
          enabled: draft.enabled.other,
          label,
          systems: draft.other.systems,
          price_usd_per_minute: draft.other.price,
          limit_usd: draft.other.limit,
        },
      },
    });
    setDone(true);
    reload();
    return true;
  });
  const cancel = () => {
    setDraft(start);
    setErrors([]);
    setDone(false);
    save.clear();
  };

  const rows: Row[] = [{ kind: 'machines' }, ...draft.order.map((id): Row => ({ kind: 'place', id }))];
  const columns: Column<Row>[] = [
    { id: 'n', header: '#', cell: (r) => (r.kind === 'machines' ? 1 : draft.order.indexOf(r.id) + 2), line: 1 },
    {
      id: 'place',
      header: W.colPlace,
      kind: 'grow',
      line: 1,
      cell: (r) =>
        r.kind === 'machines' ? (
          W.machines
        ) : (
          <Switch
            label={PLACE_NAME[r.id]}
            on={draft.enabled[r.id]}
            disabledReason={blocked}
            onChange={(on) => set({ enabled: { ...draft.enabled, [r.id]: on } })}
          />
        ),
    },
    {
      id: 'runs',
      header: W.colRuns,
      line: 2,
      cell: (r) =>
        r.kind === 'machines'
          ? W.machinesRuns(saved.machines.count, saved.machines.slots)
          : systemsText(r.id === 'other' ? draft.other.systems : placeOf(saved, r.id).systems),
    },
    {
      id: 'money',
      header: W.colMoney,
      line: 2,
      cell: (r) => {
        if (r.kind === 'machines') return W.machinesMoney;
        const p = placeOf(saved, r.id);
        if (!draft.enabled[r.id]) return W.off;
        const limit = r.id === 'other' ? draft.other.limit : p.limit_usd;
        const pct = limit > 0 ? Math.round((p.spent_usd / limit) * 100) : 0;
        return (
          <Meter
            label={`${PLACE_NAME[r.id]}, money this month`}
            value={p.spent_usd}
            max={limit > 0 ? limit : 1}
            text={limit > 0 ? W.ofLimit(money(p.spent_usd), money(limit), pct) : W.noLimit(money(p.spent_usd))}
          />
        );
      },
    },
    {
      id: 'move',
      header: W.colMove,
      line: 3,
      cell: (r) =>
        r.kind === 'machines' ? (
          <Text tone="muted">{W.alwaysFirst}</Text>
        ) : (
          <Cluster>
              <Button
                title={W.moveUp(PLACE_NAME[r.id])}
                disabled={Boolean(blocked) || draft.order.indexOf(r.id) === 0}
                onPress={() => move(r.id, -1)}
              >
                ↑
              </Button>
              <Button
                title={W.moveDown(PLACE_NAME[r.id])}
                disabled={Boolean(blocked) || draft.order.indexOf(r.id) === draft.order.length - 1}
                onPress={() => move(r.id, 1)}
              >
                ↓
              </Button>
          </Cluster>
        ),
    },
  ];
  /** The link of a row to its own tab: only a place that is on and saved on opens it (D743). */
  const open = (r: Row) => {
    if (r.kind !== 'place' || r.id === 'other') return null;
    if (!placeOf(saved, r.id).enabled) return null;
    return {
      label: r.id === 'aws' && !awsConnected ? W.setUp : W.change,
      onPress: () => void navigate(r.id === 'aws' ? AWS_PATH : HOSTED_PATH),
    };
  };

  const t = draft.triggers;
  const d = PLACES_DEFAULTS;
  const noMachineSame = same(t.no_machine, d.noMachine);
  const waitedSame = same(t.waited, d.waited);
  const o = draft.other;
  return (
    <Stack>
      <Text tone="muted">{W.lead}</Text>
      <Pane title={W.leaveTitle}>
        <SettingRows>
          <SettingRow
            name={W.noMachineCheck}
            defaultText={W.noMachineDefault}
            same={noMachineSame}
            locked={blocked}
            onUseDefault={() => set({ triggers: { ...t, no_machine: { ...d.noMachine } } })}
            control={
              <Stack>
                <CheckRow
                  label={W.noMachineCheck}
                  checked={t.no_machine.on}
                  changed={t.no_machine.on !== start.triggers.no_machine.on}
                  disabledReason={blocked}
                  onChange={(on) => set({ triggers: { ...t, no_machine: { ...t.no_machine, on } } })}
                />
                <NumberField
                  label={W.noMachineMinutes}
                  value={t.no_machine.minutes}
                  unit="min"
                  min={1}
                  max={240}
                  disabled={!t.no_machine.on || Boolean(blocked)}
                  changed={t.no_machine.minutes !== start.triggers.no_machine.minutes}
                  onChange={(minutes) => set({ triggers: { ...t, no_machine: { ...t.no_machine, minutes } } })}
                />
              </Stack>
            }
          />
          <SettingRow
            name={W.waitedCheck}
            defaultText={W.waitedDefault}
            same={waitedSame}
            locked={blocked}
            onUseDefault={() => set({ triggers: { ...t, waited: { ...d.waited } } })}
            control={
              <Stack>
                <CheckRow
                  label={W.waitedCheck}
                  checked={t.waited.on}
                  changed={t.waited.on !== start.triggers.waited.on}
                  disabledReason={blocked}
                  onChange={(on) => set({ triggers: { ...t, waited: { ...t.waited, on } } })}
                />
                <NumberField
                  label={W.waitedMinutes}
                  help={W.waitedHelp}
                  value={t.waited.minutes}
                  unit="min"
                  min={1}
                  max={240}
                  disabled={!t.waited.on || Boolean(blocked)}
                  changed={t.waited.minutes !== start.triggers.waited.minutes}
                  onChange={(minutes) => set({ triggers: { ...t, waited: { ...t.waited, minutes } } })}
                />
              </Stack>
            }
          />
          <SettingRow
            name={W.missingLabel}
            defaultText={W.missingDefault}
            same={draft.missing === d.missing}
            locked={blocked}
            onUseDefault={() => set({ missing: d.missing })}
            control={
              <ChoiceField
                label={W.missingLabel}
                value={draft.missing}
                changed={draft.missing !== start.missing}
                onChange={(v) => set({ missing: v === 'send' ? 'send' : 'fail' })}
                choices={[
                  { value: 'fail', label: W.missingFail, description: W.missingFailHelp },
                  { value: 'send', label: W.missingSend, description: W.missingSendHelp },
                ]}
              />
            }
          />
        </SettingRows>
      </Pane>

      <Pane title={W.placesTitle} count={rows.length}>
        <Stack>
          <Text tone="muted">{W.placesLead}</Text>
          <Table
            caption={W.placesCaption}
            columns={columns}
            rows={rows}
            rowKey={(r) => (r.kind === 'machines' ? 'machines' : r.id)}
            fold="lines"
            action={{
              label: W.change,
              name: (r) => (r.kind === 'place' ? PLACE_NAME[r.id] : W.machines),
              press: (r) => open(r),
            }}
          />
        </Stack>
      </Pane>

      {draft.enabled.other ? (
        <Pane title={W.otherTitle} id="other">
          <Stack>
            <Text tone="muted">{W.otherLead}</Text>
            <TextField
              label={W.otherLabel}
              help={W.otherLabelHelp}
              value={o.label}
              mono
              changed={o.label !== start.other.label}
              onChange={(v) => set({ other: { ...o, label: v } })}
            />
            <FieldGrid>
              <NumberField
                label={W.otherPrice}
                help={W.otherPriceHelp}
                value={o.price}
                unit="USD"
                min={0}
                max={1000}
                decimals={4}
                changed={o.price !== start.other.price}
                onChange={(v) => set({ other: { ...o, price: v } })}
              />
              <NumberField
                label={W.limitLabel}
                help={W.limitHelp}
                value={o.limit}
                unit="USD"
                min={0}
                max={1000000}
                decimals={2}
                changed={o.limit !== start.other.limit}
                onChange={(v) => set({ other: { ...o, limit: v } })}
              />
            </FieldGrid>
            {SYSTEMS.map((s) => (
              <CheckRow
                key={s}
                label={`${W.otherSystems} ${SYSTEM_NAME[s]}`}
                checked={o.systems.includes(s)}
                onChange={(v) =>
                  set({ other: { ...o, systems: SYSTEMS.filter((x) => (x === s ? v : o.systems.includes(x))) } })
                }
              />
            ))}
          </Stack>
        </Pane>
      ) : null}

      <Pane title={W.nowTitle}>
        <Going rows={saved.going} />
      </Pane>

      <ErrorSummary errors={errors} />
      {done && !pending ? <Message tone="done">{W.saved}</Message> : null}
      {save.error ? <Message tone="problem">Could not save. {save.error}</Message> : null}
      <ActionBar
        label={W.barLabel}
        status={save.busy ? 'Saving' : pending ? 'Unsaved change' : done ? 'Saved' : ''}
        secondary={
          <Button disabled={!pending || save.busy} onPress={cancel}>
            Cancel
          </Button>
        }
        primary={
          <Button
            kind="primary"
            busy={save.busy}
            busyLabel="Saving"
            disabled={!pending || Boolean(blocked)}
            reason={blocked}
            reasonQuiet
            onPress={() => void save.run()}
          >
            Save
          </Button>
        }
      />
    </Stack>
  );
}

export function WherePage() {
  const client = useClient();
  const { result, reload } = useLoad(
    async () => ({
      places: await placesGet(client),
      aws: await awsGet<AwsCatalog>(client, '/api/v1/aws/catalog'),
    }),
    [client],
  );
  return (
    <Load result={result} what="where jobs run" reload={reload}>
      {({ places, aws }) => <WhereForm saved={places} awsConnected={aws.connected} reload={reload} />}
    </Load>
  );
}
