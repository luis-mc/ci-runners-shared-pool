// LOOK-compare112 (prototype `AwsScreen`): Setup > Pool configuration > AWS. The place's own setup, like GitHub-hosted runners: a
// Note while the place is off in Where jobs run, then the AWS pane (is it on, its label, the money it cost this month), the Limits
// pane (the label, the price of a minute, the money limit and the systems it runs; Save and Cancel) and the AWS machines now. Whether
// the place is on, and where it stands in the order, is set once in Where jobs run. The account, the region and the instance
// types of the prototype are not in the controller's contract yet: they are listed in the report as gaps. Shared parts only.
import {
  ActionBar,
  Button,
  CheckRow,
  Facts,
  FieldGrid,
  Message,
  NumberField,
  Pane,
  Stack,
  Status,
  Table,
  Text,
  TextField,
  type Column,
} from '@crsp/ui';
import { useState } from 'react';
import { unwrap, useClient } from '../../../../api/api';
import { useCommand, useLoad } from '../../../../api/hooks';
import { useSession } from '../../../../auth/session';
import { Load } from '../../../common';
import { AwsCachePane } from './AwsCache';
import { AwsConnect, type AwsConnection } from './AwsConnect';
import { AwsMachines } from './AwsMachines';
import { AWS_CONNECT_WORDS as CW } from './awsConnectWords';
import { PlaceSwitch } from './PlaceSwitch';
import {
  PLACE_NAME,
  SYSTEMS,
  SYSTEM_NAME,
  money,
  placeOf,
  placesGet,
  placesPut,
  type GoingRow,
  type PlaceSystem,
  type PlacesAnswer,
} from './placesApi';
import { AWS_WORDS as W } from './whereWords';
import { POOL_WORDS } from './words';

interface Draft {
  label: string;
  price: number;
  limit: number;
  repoMinutes: number;
  totalMinutes: number;
  systems: PlaceSystem[];
}
const startOf = (a: PlacesAnswer): Draft => {
  const p = placeOf(a, 'aws');
  return {
    label: p.label,
    price: p.price_usd_per_minute,
    limit: p.limit_usd,
    repoMinutes: p.cap_minutes,
    totalMinutes: p.total_cap_minutes,
    systems: [...p.systems],
  };
};
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

function Now({ rows }: { rows: readonly GoingRow[] }) {
  const cols: Column<GoingRow>[] = [
    { id: 'repo', header: W.colRepo, cell: (r) => r.repo, kind: 'grow', line: 1 },
    {
      id: 'goes',
      header: W.colState,
      cell: (r) => (
        <Status kind={r.kind === 'fail' ? 'failed' : 'waiting'} word={r.goes_to} />
      ),
      line: 1,
    },
    { id: 'why', header: W.colWhy, cell: (r) => r.why, wrap: true, line: 3 },
  ];
  return rows.length === 0 ? (
    <Text tone="muted">{W.nowEmpty}</Text>
  ) : (
    <Table
      caption={W.nowTitle}
      columns={cols}
      rows={rows}
      rowKey={(r) => `${r.repo}|${r.goes_to}`}
      fold="lines"
    />
  );
}

function AwsForm({
  saved,
  connected,
  reload,
}: {
  saved: PlacesAnswer;
  /** The S3 cache shows only while AWS is connected (CRSP929). */
  connected: boolean;
  reload: () => void;
}) {
  const client = useClient();
  const session = useSession();
  const place = placeOf(saved, 'aws');
  const start = startOf(saved);
  const [draft, setDraft] = useState<Draft>(start);
  const [errors, setErrors] = useState<string | undefined>();
  const [done, setDone] = useState(false);
  const pending = !same(draft, start);
  const blocked = session.can('owner') ? undefined : session.whyNot('owner');
  const set = (patch: Partial<Draft>) => {
    setDone(false);
    setDraft({ ...draft, ...patch });
  };
  const save = useCommand(async () => {
    const label = draft.label.trim();
    if (/[\s,"\\]/.test(label) || label.length > 100) {
      setErrors(W.labelProblem);
      return false;
    }
    if (place.enabled && !label) {
      setErrors(W.labelNeeded);
      return false;
    }
    setErrors(undefined);
    await placesPut(client, {
      places: {
        aws: {
          label,
          price_usd_per_minute: draft.price,
          limit_usd: draft.limit,
          cap_minutes: draft.repoMinutes,
          total_cap_minutes: draft.totalMinutes,
          systems: draft.systems,
        },
      },
    });
    setDone(true);
    reload();
    return true;
  });
  const going = saved.going.filter((g) => g.goes_to.toLowerCase().includes('aws'));
  return (
    <Stack>
      <Text tone="muted">{W.lead}</Text>
      <Pane title={W.awsTitle}>
        <Facts
          items={[
            {
              name: W.status,
              value: place.enabled ? (
                <Status kind="ok" word={W.on} />
              ) : (
                <Status kind="off" word={W.off} />
              ),
            },
            { name: W.label, value: place.label || W.noLabel },
            { name: W.spent, value: money(place.spent_usd) },
          ]}
        />
      </Pane>
      <Pane title={W.limitsTitle}>
        <Stack>
          <TextField
            label={W.label}
            help={W.labelHelp}
            value={draft.label}
            mono
            readOnly={Boolean(blocked)}
            changed={draft.label !== start.label}
            onChange={(label) => set({ label })}
          />
          <FieldGrid>
            <NumberField
              label={W.price}
              help={W.priceHelp}
              value={draft.price}
              unit="USD"
              min={0}
              max={1000}
              decimals={4}
              changed={draft.price !== start.price}
              onChange={(price) => set({ price })}
            />
            <NumberField
              label={W.limit}
              help={W.limitHelp}
              value={draft.limit}
              unit="USD"
              min={0}
              max={1000000}
              decimals={2}
              changed={draft.limit !== start.limit}
              onChange={(limit) => set({ limit })}
            />
            <NumberField
              label={W.repoMinutes}
              help={W.repoMinutesHelp}
              value={draft.repoMinutes}
              unit=" min"
              min={0}
              max={1000000}
              changed={draft.repoMinutes !== start.repoMinutes}
              onChange={(repoMinutes) => set({ repoMinutes })}
            />
            <NumberField
              label={W.totalMinutes}
              help={W.totalMinutesHelp}
              value={draft.totalMinutes}
              unit=" min"
              min={0}
              max={1000000}
              changed={draft.totalMinutes !== start.totalMinutes}
              onChange={(totalMinutes) => set({ totalMinutes })}
            />
          </FieldGrid>
          {SYSTEMS.map((s) => (
            <CheckRow
              key={s}
              label={`${W.runs} ${SYSTEM_NAME[s]}`}
              checked={draft.systems.includes(s)}
              changed={draft.systems.includes(s) !== start.systems.includes(s)}
              disabledReason={blocked}
              onChange={(v) =>
                set({
                  systems: SYSTEMS.filter((x) =>
                    x === s ? v : draft.systems.includes(x),
                  ),
                })
              }
            />
          ))}
        </Stack>
      </Pane>
      {connected ? <AwsCachePane onChanged={reload} /> : null}
      <Pane title={W.nowTitle}>
        <Now rows={going} />
      </Pane>
      {errors ? <Message tone="problem">{errors}</Message> : null}
      {done && !pending ? <Message tone="done">{W.saved}</Message> : null}
      {save.error ? <Message tone="problem">Could not save. {save.error}</Message> : null}
      <ActionBar
        label={W.barLabel}
        status={save.busy ? 'Saving' : pending ? 'Unsaved change' : done ? 'Saved' : ''}
        secondary={
          <Button
            disabled={!pending || save.busy}
            onPress={() => {
              setDraft(start);
              setErrors(undefined);
              setDone(false);
              save.clear();
            }}
          >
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

export function AwsPage() {
  const client = useClient();
  // CRSP882: the connection is read with the places. A controller that cannot answer it (no backend) reads as "cannot start AWS
  // machines"; a controller that answers not_connected reads "Connect AWS first." The switch turns on only when connected.
  const { result, reload } = useLoad(async () => {
    const places = await placesGet(client);
    const conn: AwsConnection | undefined = await unwrap(
      client.GET('/api/v1/aws/connection'),
    ).catch(() => undefined);
    const fleet = await unwrap(client.GET('/api/v1/aws/machines')).catch(() => undefined);
    // The disconnect question names the bucket that stays while the S3 cache is on (CRSP929).
    const cache =
      conn?.state === 'connected' || conn?.state === 'expiring'
        ? await unwrap(client.GET('/api/v1/aws/cache')).catch(() => undefined)
        : undefined;
    return { places, conn, fleet, cache };
  }, [client]);
  return (
    <Load result={result} what={PLACE_NAME.aws} reload={reload}>
      {({ places, conn, fleet, cache }) => {
        const connected = conn?.state === 'connected' || conn?.state === 'expiring';
        const why = connected ? undefined : conn ? CW.connectFirst : W.unavailable;
        return (
          <Stack>
            {/* LOOK497 (owner 22 Dec): the tab of an Off place opens, and starts with its On switch. */}
            <PlaceSwitch
              id="aws"
              saved={places}
              offText={POOL_WORDS.awsOff}
              cannotTurnOn={why}
              reload={reload}
            />
            {conn ? (
              <AwsConnect
                initial={conn}
                cacheOn={Boolean(cache?.enabled)}
                reload={reload}
              />
            ) : null}
            {connected && fleet ? <AwsMachines fleet={fleet} /> : null}
            <AwsForm saved={places} connected={connected} reload={reload} />
          </Stack>
        );
      }}
    </Load>
  );
}
