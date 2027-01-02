// Setup > Pool > AWS: one machine for each waiting job (LOOK380, owner decision D669; spec docs/features/aws-overflow). LOOK407
// (D743): its own tab of Pool configuration, open only while AWS is on in Where jobs run; the order is set there once and the
// money limit of the place is the one field here (D738). The other way, a machine that stays, is Add a machine > Persistent AWS machine
// (AWS), which links to this tab. Shared parts only (UX-2, UX-22, UX-71); the words are in
// design system `next-version/content.md` (AWS overflow words, Where jobs run LOOK407).
import {
  ActionBar,
  Button,
  CodeBlock,
  Empty,
  Facts,
  FieldGrid,
  LinkButton,
  Message,
  NumberField,
  Pane,
  SelectField,
  Stack,
  Status,
  Steps,
  Table,
  Text,
  TextField,
  TextLink,
  formatDuration,
  type Column,
} from '@snap/ui';
import { useEffect, useState } from 'react';
import { useClient } from '../../api/api';
import { useCommand, useLoad } from '../../api/hooks';
import { useSession } from '../../auth/session';
import { Ask, Load } from '../common';
import { AwsCachePane } from './AwsCache';
import { WHERE_PATH } from '../crsp/common/paths';
import { placeOf, placesGet, placesPut, usePlaces } from '../crsp/setup/configuration/placesApi';
import {
  awsDelete,
  awsGet,
  awsPost,
  awsPut,
  keepAwsConnected,
  typeWords,
  type AwsCatalog,
  type AwsInstance,
  type AwsOverflow,
  type AwsOverflowSettings,
  type OverflowSize,
} from './awsApi';

export const AWS_OVERFLOW_WORDS = {
  title: 'AWS',
  lead: 'When a job leaves your machines and AWS is the next place, crsp starts one AWS machine for that job. The machine takes the job, then it is ended: nothing is kept and nothing runs while there is no job. You pay AWS for the minutes it ran.',
  stepsLabel: 'How to connect AWS',
  steps: [
    'In AWS, open IAM and create a role that trusts crsp. Use the external ID below.',
    'Give the role the permission to start and end EC2 instances that carry the tag crsp-controller.',
    'Paste the role ARN below and press Connect AWS.',
  ],
  externalId: 'External ID',
  roleArn: 'Role ARN',
  roleArnHelp: 'It looks like arn:aws:iam::123456789012:role/crsp-overflow, with your own 12 digit account number.',
  connect: 'Connect AWS',
  connecting: 'Connecting',
  disconnect: 'Disconnect AWS',
  settingsTitle: 'Limits',
  region: 'Region',
  regionHelp: 'Where the machines start. Pick the region nearest to your repositories.',
  typeOf: (size: string) => `Machine for ${size} jobs`,
  typeHelp: 'The instance type that runs a job of this size.',
  maxAtOnce: 'Most machines at once',
  maxHelp: 'When this many are running, a job goes to the next place.',
  monthlyCap: 'Most money a month',
  repoMinutes: 'Minutes for one repository a month',
  repoMinutesHelp:
    '0 means no limit. When a repository has used them, the next place is tried.',
  totalMinutes: 'Minutes for all repositories a month',
  totalMinutesHelp:
    '0 means no limit. Counted over all repositories together. When they are used, the next place is tried.',
  capHelp: 'In dollars. 0 means no limit. At the limit crsp starts no new machine and tries the next place, then waits. It warns at 75 and 90 percent.',
  nowTitle: 'AWS machines now',
  empty: 'No AWS machine is running.',
  emptyHelp: 'A machine appears here when a job leaves your machines and AWS takes it.',
  off: 'AWS is off and no account is connected. Connect one from Add a machine > Persistent AWS machine, or turn AWS on in Where jobs run.',
  offLink: 'Open Where jobs run',
  // LOOK408 (D746): an account is connected while AWS is off as a place.
  persistent: 'To keep a machine in the pool, add a Persistent AWS machine.',
  persistentLink: 'Add a Persistent AWS machine',
  offConnected: 'AWS is off in Where jobs run, so no job goes to it. The account stays connected.',
  kept: 'Each one is a virtual machine for one job. Nothing is kept between jobs.',
} as const;

const SIZES: readonly OverflowSize[] = ['small', 'medium', 'large'];
const SIZE_NAME: Record<OverflowSize, string> = { small: 'small', medium: 'medium', large: 'large' };
const STATE: Record<AwsInstance['state'], { kind: 'waiting' | 'running' | 'off'; word: string }> = {
  starting: { kind: 'waiting', word: 'starting' },
  running: { kind: 'running', word: 'running' },
  ending: { kind: 'off', word: 'ending' },
};

const columns: Column<AwsInstance>[] = [
  { id: 'job', header: 'Job', cell: (i) => i.job, kind: 'grow' },
  { id: 'size', header: 'Size', cell: (i) => SIZE_NAME[i.size] },
  { id: 'type', header: 'Instance type', cell: (i) => i.instance_type, secondary: true },
  {
    id: 'state',
    header: 'State',
    cell: (i) => <Status kind={STATE[i.state].kind} word={STATE[i.state].word} />,
  },
  { id: 'age', header: 'Age', cell: (i) => formatDuration(i.age_seconds) },
  { id: 'cost', header: 'Cost so far', cell: (i) => `$${i.cost_usd.toFixed(2)}` },
];

export function Connection({ data, onChanged }: { data: AwsOverflow; onChanged: () => void }) {
  const client = useClient();
  const session = useSession();
  const [arn, setArn] = useState('');
  const [asking, setAsking] = useState(false);
  const connect = useCommand(async () => {
    await awsPost(client, '/api/v1/aws/overflow/connect', { role_arn: arn });
    keepAwsConnected(true);
    setArn('');
    onChanged();
  });
  const disconnect = useCommand(async () => {
    await awsDelete(client, '/api/v1/aws/overflow/connect');
    keepAwsConnected(false);
    setAsking(false);
    onChanged();
  });
  const blocked = session.can('owner') ? undefined : session.whyNot('owner');
  if (data.connected)
    return (
      <Stack>
        <Facts
          items={[
            { name: 'Status', value: <Status kind="ok" word="connected" /> },
            { name: 'Account', value: data.account_id ?? '' },
            { name: AWS_OVERFLOW_WORDS.roleArn, value: data.role_arn ?? '' },
            { name: 'Spent this month', value: `$${data.spent_usd.toFixed(2)}` },
          ]}
        />
        <Button
          disabled={Boolean(blocked)}
          reason={blocked}
          reasonQuiet
          onPress={() => setAsking(true)}
        >
          {AWS_OVERFLOW_WORDS.disconnect}
        </Button>
        <Ask
          title="Disconnect AWS?"
          action={AWS_OVERFLOW_WORDS.disconnect}
          busyLabel="Disconnecting"
          q={
            asking
              ? {
                  items: [
                    'crsp ends every AWS machine it started for jobs and forgets the role.',
                    'Jobs then go to the next place. The role stays in your AWS account until you delete it there.',
                  ],
                  waitsFor: [],
                }
              : undefined
          }
          busy={disconnect.busy}
          error={disconnect.error}
          onCancel={() => setAsking(false)}
          onConfirm={() => void disconnect.run()}
        />
      </Stack>
    );
  return (
    <Stack>
      <Status kind="info" word="not connected" />
      <Steps label={AWS_OVERFLOW_WORDS.stepsLabel} steps={AWS_OVERFLOW_WORDS.steps} />
      <CodeBlock label={AWS_OVERFLOW_WORDS.externalId} text={data.external_id} />
      <TextField
        label={AWS_OVERFLOW_WORDS.roleArn}
        help={AWS_OVERFLOW_WORDS.roleArnHelp}
        value={arn}
        mono
        width="full"
        onChange={setArn}
      />
      {connect.error ? <Message tone="problem">{connect.error}</Message> : null}
      <Button
        kind="primary"
        busy={connect.busy}
        busyLabel={AWS_OVERFLOW_WORDS.connecting}
        disabled={!arn.trim() || Boolean(blocked)}
        reason={blocked}
        reasonQuiet
        onPress={() => void connect.run()}
      >
        {AWS_OVERFLOW_WORDS.connect}
      </Button>
    </Stack>
  );
}

function Limits({
  saved,
  savedCap,
  savedMinutes,
  catalog,
  onSaved,
}: {
  saved: AwsOverflowSettings;
  /** The money limit of the AWS place, in dollars a month (the place's, set here; D738). */
  savedCap: number;
  /** Minutes a month for one repository and for all together; 0 means no limit. */
  savedMinutes: { repo: number; total: number };
  catalog: AwsCatalog;
  onSaved: () => void;
}) {
  const client = useClient();
  const session = useSession();
  const [draft, setDraft] = useState<AwsOverflowSettings>(saved);
  const [cap, setCap] = useState(savedCap);
  const [repoMin, setRepoMin] = useState(savedMinutes.repo);
  const [totalMin, setTotalMin] = useState(savedMinutes.total);
  const [done, setDone] = useState(false);
  const pending = JSON.stringify(draft) !== JSON.stringify(saved) ||
    cap !== savedCap ||
    repoMin !== savedMinutes.repo ||
    totalMin !== savedMinutes.total;
  const blocked = session.can('owner') ? undefined : session.whyNot('owner');
  const save = useCommand(async () => {
    setDone(false);
    await awsPut(client, '/api/v1/aws/overflow', draft);
    await placesPut(client, {
      places: { aws: { limit_usd: cap, cap_minutes: repoMin, total_cap_minutes: totalMin } },
    });
    setDone(true);
    onSaved();
  });
  const changed = <K extends keyof AwsOverflowSettings>(k: K) =>
    JSON.stringify(draft[k]) !== JSON.stringify(saved[k]);
  return (
    <Stack>
      <FieldGrid>
        <SelectField
          label={AWS_OVERFLOW_WORDS.region}
          help={AWS_OVERFLOW_WORDS.regionHelp}
          value={draft.region}
          changed={changed('region')}
          choices={catalog.regions.map((r) => ({ value: r.id, label: `${r.name}, ${r.id}` }))}
          onChange={(v) => setDraft({ ...draft, region: v })}
        />
        {SIZES.map((s) => (
          <SelectField
            key={s}
            label={AWS_OVERFLOW_WORDS.typeOf(SIZE_NAME[s])}
            help={AWS_OVERFLOW_WORDS.typeHelp}
            value={draft.types[s]}
            changed={draft.types[s] !== saved.types[s]}
            choices={catalog.types.map((t) => ({ value: t.id, label: typeWords(t) }))}
            onChange={(v) => setDraft({ ...draft, types: { ...draft.types, [s]: v } })}
          />
        ))}
        <NumberField
          label={AWS_OVERFLOW_WORDS.maxAtOnce}
          help={AWS_OVERFLOW_WORDS.maxHelp}
          value={draft.max_instances}
          changed={changed('max_instances')}
          min={1}
          max={50}
          onChange={(v) => setDraft({ ...draft, max_instances: v })}
        />
        <NumberField
          label={AWS_OVERFLOW_WORDS.monthlyCap}
          help={AWS_OVERFLOW_WORDS.capHelp}
          value={cap}
          changed={cap !== savedCap}
          unit=" USD"
          min={0}
          max={100000}
          decimals={2}
          onChange={setCap}
        />
        <NumberField
          label={AWS_OVERFLOW_WORDS.repoMinutes}
          help={AWS_OVERFLOW_WORDS.repoMinutesHelp}
          value={repoMin}
          changed={repoMin !== savedMinutes.repo}
          unit=" min"
          min={0}
          max={1000000}
          onChange={setRepoMin}
        />
        <NumberField
          label={AWS_OVERFLOW_WORDS.totalMinutes}
          help={AWS_OVERFLOW_WORDS.totalMinutesHelp}
          value={totalMin}
          changed={totalMin !== savedMinutes.total}
          unit=" min"
          min={0}
          max={1000000}
          onChange={setTotalMin}
        />
      </FieldGrid>
      {done && !pending ? <Message tone="done">AWS saved.</Message> : null}
      {save.error ? <Message tone="problem">Could not save. {save.error}</Message> : null}
      <ActionBar
        label={AWS_OVERFLOW_WORDS.title}
        sticky={false}
        status={save.busy ? 'Saving' : pending ? 'Unsaved change' : ''}
        secondary={
          <Button
            disabled={!pending || save.busy}
            onPress={() => {
              setDraft(saved);
              setCap(savedCap);
              setRepoMin(savedMinutes.repo);
              setTotalMin(savedMinutes.total);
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

export function AwsOverflowSection() {
  const client = useClient();
  const places = usePlaces();
  const { result, reload } = useLoad(
    async () => ({
      data: await awsGet<AwsOverflow>(client, '/api/v1/aws/overflow'),
      catalog: await awsGet<AwsCatalog>(client, '/api/v1/aws/catalog'),
      places: await placesGet(client),
    }),
    [client],
  );
  // The machines come and go while the page is open.
  useEffect(() => {
    const t = setInterval(reload, 4000);
    return () => clearInterval(t);
  }, [reload]);
  const off = places !== undefined && !placeOf(places, 'aws').enabled;
  const connected = result.state === 'ready' ? result.data.data.connected : undefined;
  useEffect(() => {
    if (connected !== undefined) keepAwsConnected(connected);
  }, [connected]);
  // The place is off and no account is connected (the address was opened by hand): the tab says so and points to the switch
  // (D743). LOOK408 (D746): with an account connected the tab opens, and a note says the place is off.
  if (off && connected === false)
    return (
      <Message tone="note" action={<LinkButton to={WHERE_PATH}>{AWS_OVERFLOW_WORDS.offLink}</LinkButton>}>
        {AWS_OVERFLOW_WORDS.off}
      </Message>
    );
  return (
    <Stack>
      {off ? (
        <Message tone="note" action={<LinkButton to={WHERE_PATH}>{AWS_OVERFLOW_WORDS.offLink}</LinkButton>}>
          {AWS_OVERFLOW_WORDS.offConnected}
        </Message>
      ) : null}
      <Text tone="muted">{AWS_OVERFLOW_WORDS.lead}</Text>
      <Text tone="muted">
        {AWS_OVERFLOW_WORDS.persistent}{' '}
        <TextLink to="/pool/machines/add">{AWS_OVERFLOW_WORDS.persistentLink}</TextLink>
      </Text>
      <Load result={result} what="AWS" reload={reload}>
        {({ data, catalog, places: p }) => (
          <Stack>
            <Pane title={AWS_OVERFLOW_WORDS.title}>
              <Connection data={data} onChanged={reload} />
            </Pane>
            {data.connected ? (
              <>
                <Pane title={AWS_OVERFLOW_WORDS.settingsTitle}>
                  <Limits
                    saved={data.settings}
                    savedCap={placeOf(p, 'aws').limit_usd}
                    savedMinutes={{
                      repo: placeOf(p, 'aws').cap_minutes ?? 0,
                      total: placeOf(p, 'aws').total_cap_minutes ?? 0,
                    }}
                    catalog={catalog}
                    onSaved={reload}
                  />
                </Pane>
                <AwsCachePane />
                <Pane title={AWS_OVERFLOW_WORDS.nowTitle}>
                  {data.instances.length === 0 ? (
                    <Stack>
                      <Empty title={AWS_OVERFLOW_WORDS.empty} />
                      <Text tone="muted">{AWS_OVERFLOW_WORDS.emptyHelp}</Text>
                    </Stack>
                  ) : (
                    <Stack>
                      <Table
                        caption={AWS_OVERFLOW_WORDS.nowTitle}
                        columns={columns}
                        rows={data.instances}
                        rowKey={(i) => i.id}
                      />
                      <Text tone="muted">{AWS_OVERFLOW_WORDS.kept}</Text>
                    </Stack>
                  )}
                </Pane>
              </>
            ) : null}
          </Stack>
        )}
      </Load>
    </Stack>
  );
}
