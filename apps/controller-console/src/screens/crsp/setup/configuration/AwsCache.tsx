// CRSP929 (port of the CRSP906 prototype): Setup > Pool configuration > AWS > Cache in S3. A switch, off by default. Turning
// it on makes a bucket in the connected account and region; turning it off deletes the bucket and its files, and asks
// first. The page shows it only while AWS is connected. Shared parts only.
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
} from '@crsp/ui';
import { useEffect, useState } from 'react';
import { unwrap, useClient, type Schemas } from '../../../../api/api';
import { useCommand, useLoad } from '../../../../api/hooks';
import { useSession } from '../../../../auth/session';
import { Ask, Load } from '../../../common';
import { AWS_CACHE_WORDS as W } from './awsCacheWords';

export type AwsCache = Schemas['AwsCache'];

const CACHE = '/api/v1/aws/cache' as const;
const CHANGING: Record<string, string> = {
  making: W.making,
  emptying: W.emptying,
  removing: W.removing,
};

export function AwsCachePane({ onChanged }: { onChanged: () => void }) {
  const client = useClient();
  const { result, reload } = useLoad(() => unwrap(client.GET(CACHE)), [client]);
  return (
    <Pane title={W.title}>
      <Load result={result} what={W.what} reload={reload}>
        {(c) => (
          <CacheBody
            saved={c}
            reload={reload}
            onChanged={() => {
              reload();
              onChanged();
            }}
          />
        )}
      </Load>
    </Pane>
  );
}

function CacheBody({
  saved,
  reload,
  onChanged,
}: {
  saved: AwsCache;
  reload: () => void;
  onChanged: () => void;
}) {
  const client = useClient();
  const session = useSession();
  const blocked = session.can('owner') ? undefined : session.whyNot('owner');
  const [on, setOn] = useState(saved.enabled);
  const [cap, setCap] = useState(saved.cap_gb);
  const [days, setDays] = useState(saved.expire_days);
  const [asking, setAsking] = useState<'on' | 'off' | 'empty' | undefined>(undefined);
  const [done, setDone] = useState(false);
  // Follow what is saved when it changes under the page (not an effect that undoes an early click).
  const now = `${saved.enabled}|${saved.cap_gb}|${saved.expire_days}`;
  const [seen, setSeen] = useState(now);
  if (seen !== now) {
    setSeen(now);
    setOn(saved.enabled);
    setCap(saved.cap_gb);
    setDays(saved.expire_days);
  }
  const pending =
    on !== saved.enabled || cap !== saved.cap_gb || days !== saved.expire_days;
  const save = useCommand(async () => {
    setDone(false);
    await unwrap(
      client.PUT(CACHE, { body: { enabled: on, cap_gb: cap, expire_days: days } }),
    );
    setAsking(undefined);
    setDone(true);
    onChanged();
  });
  const empty = useCommand(async () => {
    await unwrap(client.POST('/api/v1/aws/cache/empty'));
    setAsking(undefined);
    onChanged();
  });
  const changing = CHANGING[saved.state];
  // The bucket is made, emptied and deleted while the page is open: the state is read again until it is done.
  const watch = Boolean(changing) || save.busy || empty.busy;
  useEffect(() => {
    if (!watch) return undefined;
    const t = setInterval(reload, 2000);
    return () => clearInterval(t);
  }, [watch, reload]);
  const total = saved.size_bytes;
  // Turning on or off asks once; a change of the limits alone saves at once.
  const press = () => {
    save.clear();
    if (on !== saved.enabled) setAsking(on ? 'on' : 'off');
    else void save.run();
  };
  const cancelAsk = () => {
    setAsking(undefined);
    save.clear();
    empty.clear();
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
              { name: W.region, value: saved.region },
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
      {saved.state !== 'off' ? (
        <Stack>
          <Facts
            items={[
              {
                name: W.status,
                value: changing ? (
                  <Status kind="running" word={changing} />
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
              max={Math.max(1, saved.cap_gb) * 1_000_000_000}
              text={W.usedText(formatSize(total), saved.cap_gb)}
            />
            {saved.parts.map((p) => (
              <LevelBar
                key={p.id}
                label={W.parts[p.id] ?? p.id}
                value={p.bytes}
                max={Math.max(total, 1)}
                text={formatSize(p.bytes)}
              />
            ))}
          </MeterList>
        </Stack>
      ) : null}
      {done && !pending ? <Message tone="done">{W.saved}</Message> : null}
      {save.error && !asking ? (
        <Message tone="problem">{W.saveFailed(save.error)}</Message>
      ) : null}
      <ActionBar
        label={W.title}
        sticky={false}
        status={save.busy ? W.saving : pending ? W.unsaved : ''}
        secondary={
          total > 0 && !pending ? (
            <Button
              disabled={Boolean(changing) || Boolean(blocked)}
              reason={blocked}
              reasonQuiet
              onPress={() => {
                empty.clear();
                setAsking('empty');
              }}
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
              {W.cancel}
            </Button>
          )
        }
        primary={
          <Button
            kind="primary"
            busy={save.busy}
            busyLabel={W.saving}
            disabled={!pending || Boolean(changing) || Boolean(blocked)}
            reason={blocked}
            reasonQuiet
            onPress={press}
          >
            {W.save}
          </Button>
        }
      />
      <Ask
        title={asking === 'off' ? W.turnOffTitle : W.turnOnTitle}
        action={asking === 'off' ? W.turnOff : W.turnOn}
        busyLabel={asking === 'off' ? W.turningOff : W.turningOn}
        q={
          asking === 'on'
            ? { items: W.turnOnItems(saved.bucket, saved.region, cap), waitsFor: [] }
            : asking === 'off'
              ? { items: W.turnOffItems(saved.bucket), waitsFor: [] }
              : undefined
        }
        busy={save.busy}
        error={save.error}
        onCancel={cancelAsk}
        onConfirm={() => void save.run()}
      />
      <Ask
        title={W.emptyTitle}
        action={W.empty}
        busyLabel={W.emptyBusy}
        q={
          asking === 'empty'
            ? { items: W.emptyItems(formatSize(total)), waitsFor: [] }
            : undefined
        }
        busy={empty.busy}
        error={empty.error}
        onCancel={cancelAsk}
        onConfirm={() => void empty.run()}
      />
    </Stack>
  );
}
