// Runners of one machine, on the machine's setup page (LOOK185, prototype `RunnersScreen` row and `AddRunners` pane).
// LOOK388: the list is the Runners list part. LOOK393 (owner D712 to D717): runners are made here, not in a stand-alone wizard:
// the Add runners form sits under the list (no machine to pick), a row offers Change size (D716) and Remove, and a Linux machine
// has no Add form (its jobs run in a fresh container each time); the kept Linux runners crsp placed for Keep caches are read only (D717).
// The runner page `/pool/runners/:id` stays for what the row does not hold (Q-S9).
import { Button, ChoiceField, Cluster, Message, Pane, Stack, Text, type RowActionSpec } from '@snap/ui';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { errorText, unwrap, useClient, type Schemas } from '../../api/api';
import { useCommand, useLoad } from '../../api/hooks';
import { useSession } from '../../auth/session';
import { useVersion } from '../../live/LiveProvider';
import { Load } from '../common';
import { useJobsModel } from '../runnermodel/MachineJobsPane';
import { KEPT_WORDS as K, SIZE_WORD, type SizeName } from '../runnermodel/words';
import { AddRunnersInline } from './AddRunnersInline';
import { KEPT_SIZES, overBudgetText, useRunnerFit } from './KeptRunners';
import { RunnerListTable, canPause, forKeepCaches, resizeOf } from './Runners';

type Machine = Schemas['Machine'];
type Runner = Schemas['Runner'];

/** Pause or resume, drain and remove one runner; Remove opens the removal wizard (LOOK363, D626). */
export function RunnerActions({
  r,
  admin,
  why,
  onChanged,
}: {
  r: Runner;
  admin: boolean;
  why: string | undefined;
  onChanged: () => void;
}) {
  const client = useClient();
  // CRSP712: a paused runner has the state `paused`; `stopped` is a stopped service, a different state.
  const paused = r.state === 'paused';
  const mayPause = r.managed && r.kind === 'persistent';
  const leaving = r.state === 'draining' || r.state === 'removing';
  const act = useCommand(async (what: 'pause' | 'resume' | 'drain') => {
    const path = {
      pause: '/api/v1/runners/{runnerId}/pause',
      resume: '/api/v1/runners/{runnerId}/resume',
      drain: '/api/v1/runners/{runnerId}/drain',
    } as const;
    await unwrap(client.POST(path[what], { params: { path: { runnerId: r.id } } }));
    onChanged();
  });
  const navigate = useNavigate();
  const off = !admin;
  const error = act.error;
  return (
    <Stack gap="tight">
      <Cluster>
          {paused ? (
            <Button
              onPress={() => void act.run('resume')}
              busy={act.busy}
              busyLabel="Resuming"
              disabled={off}
              reason={why}
            >
              Resume
            </Button>
          ) : mayPause ? (
            <Button
              onPress={() => void act.run('pause')}
              busy={act.busy}
              busyLabel="Pausing"
              disabled={off || !canPause(r)}
              reason={
                off ? why : !canPause(r) ? 'It is not online.' : undefined
              }
            >
              Pause
            </Button>
          ) : null}
          <Button
            onPress={() => void act.run('drain')}
            disabled={off || leaving}
            reason={off ? why : leaving ? 'It is already draining.' : undefined}
          >
            Drain
          </Button>
          <Button
            onPress={() => void navigate(`/pool/runners/${encodeURIComponent(r.id)}/remove`)}
            disabled={off || r.state === 'removing'}
            reason={
              off ? why : r.state === 'removing' ? 'It is being removed.' : undefined
            }
          >
            Remove
          </Button>
      </Cluster>
      {error ? (
        <Message tone="problem">{`Could not change ${r.name}. ${error}`}</Message>
      ) : null}
    </Stack>
  );
}

/** The size a kept runner has now (the controller names it on the row). */
const sizeNow = (r: Runner): SizeName =>
  r.size_class === 'small' || r.size_class === 'large' ? r.size_class : 'medium';

/** The Change size form of one runner (D716): pick a size, Save. The row then says it drains and is recycled at the new size. */
function ChangeSize({ r, onDone, onCancel }: { r: Runner; onDone: () => void; onCancel: () => void }) {
  const client = useClient();
  const [size, setSize] = useState<SizeName>(sizeNow(r));
  const save = useCommand(async () => {
    // The size route is not in the contract types yet (LOOK393), so the call goes through an untyped view of the client.
    const ask = client as unknown as { POST: (path: string, init: unknown) => never };
    await unwrap(
      ask.POST('/api/v1/runners/{runnerId}/size', {
        params: { path: { runnerId: r.id } },
        body: { size },
      }),
    );
    onDone();
  });
  const same = size === sizeNow(r);
  // D718: the one refusal is a Largest job above the whole CI budget of the machine.
  const fit = useRunnerFit({ machineId: r.machine_id }, r.os, size);
  const over = overBudgetText(fit, size, r.machine_name);
  // The form opens below the list: it scrolls into view when a row asks for it.
  const top = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    top.current?.scrollIntoView({ block: 'center' });
  }, []);
  return (
    <div ref={top}>
    <Pane title={K.sizeTitle(r.name)}>
      <Stack>
        <ChoiceField
          label={K.sizeLabel}
          help={K.sizeHelp}
          value={size}
          onChange={(v) => setSize(v as SizeName)}
          choices={KEPT_SIZES.map((x) => ({ value: x, label: SIZE_WORD[x] }))}
        />
        {save.error ? <Message tone="problem">{`Could not change the largest job. ${save.error}`}</Message> : null}
        <Cluster>
          <Button
            kind="primary"
            onPress={() => void save.run()}
            busy={save.busy}
            busyLabel={K.saving}
            disabled={same || Boolean(over)}
            reason={over ?? (same ? K.sizeSame : undefined)}
          >
            {K.save}
          </Button>
          <Button onPress={onCancel} disabled={save.busy}>
            {K.cancel}
          </Button>
        </Cluster>
      </Stack>
    </Pane>
    </div>
  );
}

/**
 * The runners of one machine. LOOK388 (owner D687): the list is the Setup > Runners list part (`RunnerListTable`), filtered to
 * this machine, so both pages look the same. Windows and macOS: the list, its row actions and the Add runners form. Linux: the
 * fresh-container line, and only the kept runners crsp placed for Keep caches (read only).
 */
export function MachineRunners({ m }: { m: Machine }) {
  const client = useClient();
  const navigate = useNavigate();
  const session = useSession();
  const admin = session.can('admin');
  const why = session.whyNot('admin');
  const v = useVersion('runners');
  const model = useJobsModel(m.id).result;
  const { result, reload } = useLoad(
    (signal) =>
      unwrap(
        client.GET('/api/v1/runners', {
          params: { query: { machine_id: m.id } },
          signal,
        }),
      ),
    [m.id],
    [v],
  );
  const [sizing, setSizing] = useState<string | undefined>(undefined);
  // A runner that drains to change size is read again every few seconds, so its row changes without a reload.
  const changing = result.state === 'ready' && result.data.items.some((r) => Boolean(resizeOf(r)));
  useEffect(() => {
    if (!changing) return;
    const t = setInterval(reload, 2000);
    return () => clearInterval(t);
  }, [changing, reload]);
  const kept = m.os === 'windows' || m.os === 'macos';
  // Every row is a kept Linux runner crsp placed: the action column says so instead of Change size.
  const cachesOnlyTab =
    result.state === 'ready' &&
    result.data.items.length > 0 &&
    result.data.items.every(forKeepCaches);
  const slots = model.state === 'ready' ? model.data.slots : undefined;
  const action: RowActionSpec<Runner> = {
    label: cachesOnlyTab ? K.placedHeader : K.changeSize,
    wide: true,
    name: (r) => r.name,
    press: (r) => {
      // D717: a kept Linux runner crsp placed for Keep caches has no Add, Change size or Remove.
      if (forKeepCaches(r)) return { text: K.placed, onPress: () => undefined };
      const leaving = r.state === 'removing' || r.state === 'draining';
      return {
        label: K.changeSize,
        onPress: () => setSizing(r.id),
        disabled: !admin || leaving || Boolean(resizeOf(r)),
        reason: !admin ? why : leaving ? K.removing : resizeOf(r) ? K.changingSize : undefined,
        then: {
          label: K.remove,
          kind: 'danger',
          onPress: () => void navigate(`/pool/runners/${encodeURIComponent(r.id)}/remove`),
          disabled: !admin || r.state === 'removing',
          reason: !admin ? why : r.state === 'removing' ? K.removing : undefined,
        },
      };
    },
  };
  return (
    <Load result={result} what="the runners" reload={reload}>
      {(data) => {
        const rows = data.items.filter((r) => r.machine_id === m.id);
        const editing = rows.find((r) => r.id === sizing);
        const cachesOnly = rows.length > 0 && rows.every(forKeepCaches);
        return (
          <Stack>
            <Pane title="Runners" count={rows.length}>
              {!kept ? (
                <Text>{slots !== undefined ? K.linuxFresh(slots) : K.linuxFreshPlain}</Text>
              ) : null}
              {rows.length === 0 ? (
                kept ? (
                  <Text>{K.noRunnersYet(m.os === 'windows' ? 'Windows' : 'macOS')}</Text>
                ) : null
              ) : (
                <>
                  {!kept ? <Text tone="muted">{cachesOnly ? K.linuxKept : K.linuxNoDocker}</Text> : null}
                  <RunnerListTable rows={rows} caption={`Runners on ${m.name}`} action={action} />
                </>
              )}
            </Pane>
            {editing ? (
              <ChangeSize
                key={editing.id}
                r={editing}
                onCancel={() => setSizing(undefined)}
                onDone={() => {
                  setSizing(undefined);
                  reload();
                }}
              />
            ) : null}
            {kept ? <AddRunnersInline m={m} onChanged={reload} defaultSize={rows[0] ? sizeNow(rows[0]) : undefined} /> : null}
          </Stack>
        );
      }}
    </Load>
  );
}
