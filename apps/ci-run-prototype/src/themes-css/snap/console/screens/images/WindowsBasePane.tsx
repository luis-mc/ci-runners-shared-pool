// CRSP938 (owner 02 Jan): the Windows bases on the Images page: the ISOs the Windows golden images are built from. One
// table row per ISO (evaluation and the person's own side by side), one row marked Default (the one jobs use), and
// "Add a base". Shared parts only: Pane, Table, Status, Progress, Code, DateTime, ChoiceChips, FileField, Facts,
// Message, ActionBar.
import {
  ActionBar,
  Button,
  ChoiceChips,
  Code,
  DateTime,
  Empty,
  Facts,
  FileField,
  Message,
  Pane,
  Progress,
  Stack,
  Status,
  Table,
  Text,
  formatSize,
  useNow,
  type Column,
  type StatusKind,
} from '@snap/ui';
import { useEffect, useState } from 'react';
import { useClient } from '../../api/api';
import { useCommand, useLoad } from '../../api/hooks';
import { useSession } from '../../auth/session';
import { Load } from '../common';
import { awsGet, awsPost } from '../setup/awsApi';
import type {
  BaseState,
  WindowsBase,
  WindowsBases,
} from '../../../../demo/proto/winbase';

export const WINDOWS_BASE_WORDS = {
  title: 'Windows bases',
  lead: 'The ISOs that crsp builds Windows VM images from. Jobs use the default one.',
  none: 'No Windows base yet. Windows VM runners cannot start until there is one.',
  base: 'Base',
  file: 'ISO file',
  ends: 'Evaluation ends',
  state: 'State',
  action: 'Action',
  isDefault: 'Default',
  sourceName: { evaluation: 'Evaluation download', own: 'Own ISO' },
  unread: 'Edition read after the import',
  daysLeft: (n: number) => (n === 1 ? '1 day left' : `${n} days left`),
  daysAgo: (n: number) => (n === 1 ? 'ended 1 day ago' : `ended ${n} days ago`),
  noEnd: 'No end date (your licence)',
  endsLater: 'Set when built',
  states: {
    missing: 'Missing',
    downloading: 'Downloading',
    importing: 'Importing',
    building: 'Building',
    built: 'Built',
    expiring: 'Expires soon',
    expired: 'Expired',
    failed: 'Error',
  },
  progress: (done: string, total: string) => `${done} of ${total} downloaded`,
  imported: (done: string, total: string) =>
    `${done} of ${total} copied to the controller`,
  building: 'Takes 45 to 90 minutes. You can leave this page.',
  expiring: 'Download a new one; jobs move to it after it passes a test.',
  expired: 'Jobs on this image may stop partway.',
  failed: (why: string) => `Could not download. ${why}`,
  download: 'Download',
  downloadNew: 'Download a new evaluation',
  rebuild: 'Rebuild with a new evaluation',
  retry: 'Try again',
  makeDefault: 'Make default',
  used: 'Used by jobs',
  stop: 'Stop download',
  stopImport: 'Stop import',
  stopBuild: 'Stop build',
  stopping: 'Stopping',
  add: 'Add a base',
  adding: 'Where the ISO comes from',
  evaluation: 'Download evaluation',
  own: 'Use my ISO',
  have: 'You already have the evaluation.',
  evaluationNote:
    'crsp downloads the evaluation from Microsoft, about 5.6 GB. It works for 180 days and needs no key.',
  ownNote:
    "For a licensed copy. crsp imports the file: it copies it to the controller's disk, 5 to 9 GB.",
  fileLabel: 'Your ISO file',
  choose: 'Choose ISO file',
  hash: 'Short hash',
  use: 'Use this ISO',
  importing: 'Importing',
  downloading: 'Downloading',
  needFile: 'Choose an .iso file first.',
  cancel: 'Cancel',
} as const;

const KIND: Record<BaseState, StatusKind> = {
  missing: 'off',
  downloading: 'running',
  importing: 'running',
  building: 'running',
  built: 'ok',
  expiring: 'waiting',
  expired: 'failed',
  failed: 'failed',
};

const BUSY: readonly BaseState[] = ['downloading', 'importing', 'building'];

export function WindowsBasePane() {
  const client = useClient();
  const { result, reload } = useLoad(
    () => awsGet<WindowsBases>(client, '/api/v1/windows/bases'),
    [client],
  );
  // Downloads and builds move while the page is open.
  useEffect(() => {
    const t = setInterval(reload, 1000);
    return () => clearInterval(t);
  }, [reload]);
  return (
    <Pane title={WINDOWS_BASE_WORDS.title}>
      <Load result={result} what="the Windows bases" reload={reload}>
        {(d) => <Body data={d} onChanged={reload} />}
      </Load>
    </Pane>
  );
}

function Body({ data, onChanged }: { data: WindowsBases; onChanged: () => void }) {
  const W = WINDOWS_BASE_WORDS;
  const client = useClient();
  const session = useSession();
  const now = useNow();
  const admin = session.can('admin');
  const why = admin ? undefined : session.whyNot('admin');
  const [adding, setAdding] = useState(false);
  const [choice, setChoice] = useState<string | undefined>(undefined);
  const [file, setFile] = useState<File | null>(null);
  /** The row and action of the last press, so only its button says it runs. */
  const [pressed, setPressed] = useState('');
  const close = () => {
    setAdding(false);
    setChoice(undefined);
    setFile(null);
  };
  const add = useCommand(async () => {
    await awsPost(
      client,
      '/api/v1/windows/bases',
      source === 'own' ? { source, name: file?.name, size: file?.size } : { source },
    );
    close();
    onChanged();
  });
  const act = useCommand(async (id: string, what: string) => {
    setPressed(`${id}/${what}`);
    await awsPost(client, `/api/v1/windows/bases/${id}/${what}`);
    onChanged();
  });
  const hasEval = data.items.some((b) => b.source === 'evaluation');
  const source = choice ?? (hasEval ? 'own' : 'evaluation');

  const press = (b: WindowsBase, what: string, label: string, busyLabel: string) => ({
    label,
    busy: act.busy && pressed === `${b.id}/${what}`,
    busyLabel,
    disabled: !admin,
    reason: why,
    onPress: () => void act.run(b.id, what),
  });

  const rowPress = (b: WindowsBase) => {
    const isDefault = data.default_id === b.id;
    if (BUSY.includes(b.state))
      return {
        label: W.states[b.state],
        busy: true,
        busyLabel: W.states[b.state],
        onPress: () => undefined,
        then: press(
          b,
          'stop',
          b.state === 'downloading'
            ? W.stop
            : b.state === 'importing'
              ? W.stopImport
              : W.stopBuild,
          W.stopping,
        ),
      };
    const makeDefault = press(b, 'default', W.makeDefault, W.makeDefault);
    if (b.state === 'expiring' || b.state === 'expired') {
      const renew = press(
        b,
        'download',
        b.state === 'expired' ? W.rebuild : W.downloadNew,
        W.downloading,
      );
      return isDefault || b.state === 'expired' ? renew : { ...renew, then: makeDefault };
    }
    if (b.state === 'failed') return press(b, 'download', W.retry, W.downloading);
    if (b.state === 'missing') return press(b, 'download', W.download, W.downloading);
    return isDefault ? { text: W.used, onPress: () => undefined } : makeDefault;
  };

  const ends = (b: WindowsBase) => {
    if (b.source === 'own') return W.noEnd;
    if (!b.eval_ends_at) return W.endsLater;
    const left = Math.round((Date.parse(b.eval_ends_at) - now) / 86_400_000);
    return (
      <>
        <DateTime value={b.eval_ends_at} />,{' '}
        {left < 0 ? W.daysAgo(-left) : W.daysLeft(left)}
      </>
    );
  };

  const state = (b: WindowsBase) => {
    const done = b.done_bytes ?? 0;
    const total = b.total_bytes ?? 1;
    const moving = b.state === 'downloading' || b.state === 'importing';
    const note =
      b.state === 'building'
        ? W.building
        : b.state === 'expiring'
          ? W.expiring
          : b.state === 'expired'
            ? W.expired
            : b.state === 'failed' && b.error
              ? W.failed(b.error)
              : moving
                ? (b.state === 'downloading' ? W.progress : W.imported)(
                    formatSize(done),
                    formatSize(total),
                  )
                : undefined;
    return (
      <Stack>
        <Status kind={KIND[b.state]} word={W.states[b.state]} />
        {moving ? (
          <Progress
            label={W.states[b.state]}
            value={Math.round((done / total) * 100)}
            max={100}
          />
        ) : null}
        {b.state === 'building' ? <Progress label={W.states.building} /> : null}
        {note ? <Text tone="muted">{note}</Text> : null}
      </Stack>
    );
  };

  const cols: Column<WindowsBase>[] = [
    {
      id: 'base',
      header: W.base,
      grow: 3,
      cell: (b) => (
        <Stack>
          <Text>{b.edition ?? W.unread}</Text>
          <Text tone="muted">{W.sourceName[b.source]}</Text>
          {data.default_id === b.id ? <Status kind="ok" word={W.isDefault} /> : null}
        </Stack>
      ),
      line: 1,
      wrap: true,
    },
    {
      id: 'file',
      header: W.file,
      grow: 2,
      cell: (b) => (
        <>
          {b.iso_name} <Code>{b.iso_hash}</Code>
        </>
      ),
      line: 2,
      wrap: true,
    },
    { id: 'ends', header: W.ends, grow: 2, cell: ends, line: 2, wrap: true },
    { id: 'state', header: W.state, grow: 3, cell: state, line: 2, wrap: true },
  ];

  return (
    <Stack>
      <Text tone="muted">{W.lead}</Text>
      {data.items.length === 0 ? (
        <Empty title={W.none} />
      ) : (
        <Table
          caption={W.title}
          columns={cols}
          rows={data.items}
          rowKey={(b) => b.id}
          fold="lines"
          rowLabel={(b) => b.edition ?? b.iso_name}
          action={{
            label: W.action,
            wide: true,
            name: (b) => b.edition ?? b.iso_name,
            press: rowPress,
          }}
        />
      )}
      {act.error ? <Message tone="problem">{act.error}</Message> : null}
      {adding ? (
        <Stack>
          <ChoiceChips
            label={W.adding}
            value={source}
            choices={[
              {
                value: 'evaluation',
                label: W.evaluation,
                disabledReason: hasEval ? W.have : undefined,
              },
              { value: 'own', label: W.own },
            ]}
            onChange={setChoice}
          />
          {source === 'own' ? (
            <Stack>
              <FileField
                label={W.fileLabel}
                accept=".iso"
                chooseLabel={W.choose}
                onChange={setFile}
              />
              {file ? (
                <Facts items={[{ name: W.hash, value: <Code>b71f9c2e</Code> }]} />
              ) : null}
              <Text tone="muted">{W.ownNote}</Text>
            </Stack>
          ) : (
            <Text tone="muted">{W.evaluationNote}</Text>
          )}
          {add.error ? <Message tone="problem">{add.error}</Message> : null}
          <ActionBar
            label={W.add}
            sticky={false}
            status=""
            secondary={<Button onPress={close}>{W.cancel}</Button>}
            primary={
              <Button
                kind="primary"
                busy={add.busy}
                busyLabel={source === 'own' ? W.importing : W.downloading}
                disabled={!admin || (source === 'own' && !file)}
                reason={why ?? W.needFile}
                onPress={() => void add.run()}
              >
                {source === 'own' ? W.use : W.evaluation}
              </Button>
            }
          />
        </Stack>
      ) : (
        <ActionBar
          label={W.title}
          sticky={false}
          status=""
          primary={
            <Button disabled={!admin} reason={why} onPress={() => setAdding(true)}>
              {W.add}
            </Button>
          }
        />
      )}
    </Stack>
  );
}
