// CRSP906 (owner 31 Dec): Setup > Pool configuration > AWS > Cache in S3. An opt-in switch, off by default. When on, the git
// copies, downloaded dependencies and build caches of AWS machines live in a bucket in the connected account and region, so a
// new machine copies them in instead of building them again. The page says what it stores, what it costs, how the bucket is
// named, and (when on) its size and its last refresh. Shared parts only: Pane, CheckRow, FieldGrid, NumberField, Facts,
// MeterList + LevelBar, Message, ActionBar, Ask. The words are in `AWS_CACHE_WORDS` (design system content, CRSP906).
import {
  ActionBar,
  Button,
  CheckRow,
  DateTime,
  Facts,
  FieldGrid,
  LevelBar,
  Message,
  MeterList,
  NumberField,
  Pane,
  Stack,
  Status,
  Text,
  formatSize,
} from '@snap/ui';
import { useEffect, useState } from 'react';
import { useClient } from '../../api/api';
import { useCommand, useLoad } from '../../api/hooks';
import { useSession } from '../../auth/session';
import { Ask, Load } from '../common';
import { awsGet, awsPost, awsPut } from './awsApi';
import type { AwsCache } from '../../../../demo/proto/awscache';

/** S3 Standard, a GB kept for a month (about; the page says "about"). */
const USD_PER_GB_MONTH = 0.023;

export const AWS_CACHE_WORDS = {
  title: 'Cache in S3',
  lead: 'Off: each AWS machine starts with no caches and downloads and builds everything again. On: crsp keeps the caches in a bucket in your AWS account. A new machine copies them in when it starts, and copies changes back when its job ends.',
  switchLabel: 'Keep caches in an S3 bucket',
  switchHelp: 'Off until you turn it on.',
  keeps:
    'It keeps git copies of your repositories, downloaded dependencies and build caches. It keeps no job logs, no secrets and no artifacts.',
  bucket: 'Bucket',
  bucketNote:
    'crsp makes it in your account and the region above, private and encrypted, with the tag crsp-controller.',
  cap: 'Size limit',
  capHelp:
    'When the bucket is bigger, crsp deletes the oldest files first. 0 is not allowed.',
  expire: 'Delete files not used for',
  expireHelp: 'Files nobody read for this many days are deleted by S3.',
  cost: (cap: number) =>
    `About $${USD_PER_GB_MONTH.toFixed(3)} for each GB kept for a month. At the size limit of ${cap} GB that is about $${(cap * USD_PER_GB_MONTH).toFixed(2)} a month. Copying between the bucket and a machine in the same region costs nothing; requests cost a few cents a month.`,
  turnOnTitle: 'Turn on the S3 cache?',
  turnOnItems: (bucket: string, region: string, cost: string) => [
    `crsp makes the bucket ${bucket} in ${region} in your AWS account, private and encrypted.`,
    'crsp gives its AWS role read and write on this one bucket and nothing else.',
    `It costs about ${cost} a month at most. You can turn it off any time; the files stay until you empty the cache.`,
  ],
  turnOn: 'Turn on',
  turningOn: 'Turning on',
  turnOffTitle: 'Turn off the S3 cache?',
  turnOffItems: (bucket: string) => [
    'AWS machines start with no caches again, so jobs on them take longer.',
    `The bucket ${bucket} and its files stay in your account, and you keep paying for them, until you empty the cache.`,
  ],
  turnOff: 'Turn off',
  turningOff: 'Turning off',
  making: 'Making the bucket',
  ready: 'Ready',
  emptying: 'Emptying the cache',
  used: 'Size',
  partsTitle: 'What is in it',
  lastBack: 'Last copied back',
  lastIn: 'Last copied in',
  none: 'Not yet',
  noneHelp: 'The first AWS machine that ends a job copies its caches into the bucket.',
  empty: 'Empty the cache',
  emptyTitle: 'Empty the S3 cache?',
  emptyItems: (size: string) => [
    `Deletes every file in the bucket. About ${size} is freed.`,
    'The next AWS machine starts with no caches and copies them back when its job ends.',
  ],
  emptyAction: 'Empty the cache',
  emptyBusy: 'Emptying',
  keptNote: (bucket: string, size: string) =>
    `The cache is off. The bucket ${bucket} still holds ${size}. Empty the cache to stop paying for it.`,
  saved: 'Cache in S3 saved.',
} as const;

const blockedOf = (can: boolean, whyNot: string | undefined): string | undefined =>
  can ? undefined : whyNot;

export function AwsCachePane() {
  const client = useClient();
  const { result, reload } = useLoad(
    () => awsGet<AwsCache>(client, '/api/v1/aws/cache'),
    [client],
  );
  // The bucket is made and emptied while the page is open.
  useEffect(() => {
    const t = setInterval(reload, 2000);
    return () => clearInterval(t);
  }, [reload]);
  return (
    <Pane title={AWS_CACHE_WORDS.title}>
      <Load result={result} what="the S3 cache" reload={reload}>
        {(c) => <CacheBody saved={c} onChanged={reload} />}
      </Load>
    </Pane>
  );
}

function CacheBody({ saved, onChanged }: { saved: AwsCache; onChanged: () => void }) {
  const W = AWS_CACHE_WORDS;
  const client = useClient();
  const session = useSession();
  const blocked = blockedOf(
    session.can('owner'),
    session.can('owner') ? undefined : session.whyNot('owner'),
  );
  const [on, setOn] = useState(saved.enabled);
  const [cap, setCap] = useState(saved.cap_gb);
  const [days, setDays] = useState(saved.expire_days);
  const [asking, setAsking] = useState<'on' | 'off' | 'empty' | undefined>(undefined);
  const [done, setDone] = useState(false);
  // Follow what is saved when it changes under the page (not an effect that undoes an early click).
  const [seen, setSeen] = useState(
    `${saved.enabled}|${saved.cap_gb}|${saved.expire_days}`,
  );
  const now = `${saved.enabled}|${saved.cap_gb}|${saved.expire_days}`;
  if (seen !== now) {
    setSeen(now);
    setOn(saved.enabled);
    setCap(saved.cap_gb);
    setDays(saved.expire_days);
  }
  const pending =
    on !== saved.enabled || cap !== saved.cap_gb || days !== saved.expire_days;
  const busyState = saved.state === 'making' || saved.state === 'emptying';
  const save = useCommand(async () => {
    setDone(false);
    await awsPut(client, '/api/v1/aws/cache', {
      enabled: on,
      cap_gb: cap,
      expire_days: days,
    });
    setAsking(undefined);
    setDone(true);
    onChanged();
  });
  const empty = useCommand(async () => {
    await awsPost(client, '/api/v1/aws/cache/empty');
    setAsking(undefined);
    onChanged();
  });
  const total = saved.size_bytes;
  const capBytes = Math.max(1, saved.cap_gb) * 1024 ** 3;
  const kept = !saved.enabled && saved.size_bytes > 0;
  // Turning on or off asks once; a change of the limits alone saves at once.
  const press = () => {
    if (on !== saved.enabled) setAsking(on ? 'on' : 'off');
    else void save.run();
  };
  return (
    <Stack>
      <Text tone="muted">{W.lead}</Text>
      <CheckRow
        label={W.switchLabel}
        help={W.switchHelp}
        checked={on}
        changed={on !== saved.enabled}
        onChange={setOn}
        {...(blocked ? { disabledReason: blocked } : {})}
      />
      {on ? (
        <Stack>
          <Text tone="muted">{W.keeps}</Text>
          <Facts
            items={[
              { name: W.bucket, value: <code>{saved.bucket}</code> },
              { name: 'Region', value: saved.region },
            ]}
          />
          <Text tone="muted">{W.bucketNote}</Text>
          <FieldGrid>
            <NumberField
              label={W.cap}
              help={W.capHelp}
              value={cap}
              changed={cap !== saved.cap_gb}
              unit=" GB"
              min={1}
              max={1000}
              onChange={setCap}
            />
            <NumberField
              label={W.expire}
              help={W.expireHelp}
              value={days}
              changed={days !== saved.expire_days}
              unit=" days"
              min={1}
              max={365}
              onChange={setDays}
            />
          </FieldGrid>
          <Message tone="note">{W.cost(cap)}</Message>
        </Stack>
      ) : null}
      {kept ? (
        <Message tone="note">
          {W.keptNote(saved.bucket, formatSize(saved.size_bytes))}
        </Message>
      ) : null}
      {saved.enabled && saved.state !== 'off' ? (
        <Stack>
          <Facts
            items={[
              {
                name: 'Status',
                value:
                  saved.state === 'making' ? (
                    <Status kind="running" word={W.making} />
                  ) : saved.state === 'emptying' ? (
                    <Status kind="running" word={W.emptying} />
                  ) : (
                    <Status kind="ok" word={W.ready} />
                  ),
              },
              {
                name: W.lastBack,
                value: saved.last_push_at ? (
                  <DateTime value={saved.last_push_at} />
                ) : (
                  W.none
                ),
              },
              {
                name: W.lastIn,
                value: saved.last_pull_at ? (
                  <DateTime value={saved.last_pull_at} />
                ) : (
                  W.none
                ),
              },
            ]}
          />
          {!saved.last_push_at && saved.state === 'ready' ? (
            <Text tone="muted">{W.noneHelp}</Text>
          ) : null}
          <MeterList label={W.partsTitle}>
            <LevelBar
              label={W.used}
              value={total}
              max={capBytes}
              text={`${formatSize(total)} of ${saved.cap_gb} GB`}
            />
            {saved.parts.map((p) => (
              <LevelBar
                key={p.name}
                label={p.name}
                value={p.bytes}
                max={Math.max(total, 1)}
                text={formatSize(p.bytes)}
              />
            ))}
          </MeterList>
        </Stack>
      ) : null}
      {done && !pending ? <Message tone="done">{W.saved}</Message> : null}
      {save.error ? <Message tone="problem">Could not save. {save.error}</Message> : null}
      <ActionBar
        label={W.title}
        sticky={false}
        status={save.busy ? 'Saving' : pending ? 'Unsaved change' : ''}
        secondary={
          saved.size_bytes > 0 ? (
            <Button
              disabled={busyState || Boolean(blocked)}
              reason={blocked}
              reasonQuiet
              onPress={() => setAsking('empty')}
            >
              {W.empty}
            </Button>
          ) : (
            <Button
              disabled={!pending || save.busy}
              onPress={() => {
                setOn(saved.enabled);
                setCap(saved.cap_gb);
                setDays(saved.expire_days);
                setDone(false);
                save.clear();
              }}
            >
              Cancel
            </Button>
          )
        }
        primary={
          <Button
            kind="primary"
            busy={save.busy}
            busyLabel="Saving"
            disabled={!pending || busyState || Boolean(blocked)}
            reason={blocked}
            reasonQuiet
            onPress={press}
          >
            Save
          </Button>
        }
      />
      <Ask
        title={asking === 'off' ? W.turnOffTitle : W.turnOnTitle}
        action={asking === 'off' ? W.turnOff : W.turnOn}
        busyLabel={asking === 'off' ? W.turningOff : W.turningOn}
        q={
          asking === 'on'
            ? {
                items: W.turnOnItems(
                  saved.bucket,
                  saved.region,
                  `$${(cap * USD_PER_GB_MONTH).toFixed(2)}`,
                ),
                waitsFor: [],
              }
            : asking === 'off'
              ? { items: W.turnOffItems(saved.bucket), waitsFor: [] }
              : undefined
        }
        busy={save.busy}
        error={save.error}
        onCancel={() => setAsking(undefined)}
        onConfirm={() => void save.run()}
      />
      <Ask
        title={W.emptyTitle}
        action={W.emptyAction}
        busyLabel={W.emptyBusy}
        q={
          asking === 'empty'
            ? { items: W.emptyItems(formatSize(saved.size_bytes)), waitsFor: [] }
            : undefined
        }
        busy={empty.busy}
        error={empty.error}
        onCancel={() => setAsking(undefined)}
        onConfirm={() => void empty.run()}
      />
    </Stack>
  );
}
