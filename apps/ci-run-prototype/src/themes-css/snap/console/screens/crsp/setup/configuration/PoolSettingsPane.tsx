// CRSP767 (prototype `pool11.PoolSettingsPane`, LOOK215): the pool-wide values that left Settings, as shared setting rows,
// as plain fields (LOOK402, D730): a value that differs from crsp's own default gets one quiet line with Reset. Pool name (a field; the page's Save starts the rename, LOOK324),
// Public repositories (a switch that asks first), Job timeout (minutes) and Queue order. A number or a choice saves
// on its own, as the prototype does (a typed number a moment after the last key). Each value lives here only; the old
// Settings addresses (`/settings/timeout`, `/settings/order`, `/settings/public`) open this page.
import {
  Message,
  NumberField,
  Pane,
  SelectField,
  SettingRow,
  SettingRows,
  Switch,
  TextField,
} from '@snap/ui';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { unwrap, useClient, type Schemas } from '../../../../api/api';
import { useCommand, useLoad } from '../../../../api/hooks';
import { useSession } from '../../../../auth/session';
import {
  usePublicRepositories,
  usePublicSwitch,
} from '../../../repositories/publicRepositories';
import { queueBodyOf, queueChoiceOf } from '../../../settings/SettingFields';
import { withQuery } from '../../common/paths';
import { GITHUB_PATH } from '../../common/links';
import { MODEL_WORDS } from '../../../runnermodel/words';

type Queue = Schemas['QueueSettings'];

/** What the pool starts with (the controller's own defaults), as the right-hand side of each row says it. */
export const POOL_DEFAULTS = {
  name: 'crsp-home',
  publicRepositories: false,
  jobMinutes: 30,
  queue: 'fair',
} as const;

const QUEUE_CHOICES = [
  { value: 'oldest', label: 'Oldest first' },
  { value: 'short', label: 'Shortest first' },
  { value: 'fair', label: 'Fair share' },
] as const;
const queueLabel = (v: string): string =>
  QUEUE_CHOICES.find((c) => c.value === v)?.label ?? v;

export const JOB_MINUTES = { min: 1, max: 1440 } as const;

/** A typed number: the draft shows at once and is saved a moment after the last key; a value out of range is not saved. */
function useInPlace(saved: number, save: (n: number) => void) {
  const [draft, setDraft] = useState<number | null>(null);
  const bad = draft !== null && (draft < JOB_MINUTES.min || draft > JOB_MINUTES.max);
  useEffect(() => {
    if (draft === null || bad) return;
    if (draft === saved) {
      setDraft(null);
      return;
    }
    const id = window.setTimeout(() => {
      save(draft);
      setDraft(null);
    }, 700);
    return () => window.clearTimeout(id);
  }, [draft, bad, saved]);
  return {
    value: draft ?? saved,
    changed: draft !== null && draft !== saved,
    bad,
    set: setDraft,
  };
}

/** `onName` tells the page the typed pool name when it differs from the stored one (undefined when it does not, or
    cannot be renamed), so the bottom bar's Save starts the rename (LOOK324: no Rename button in the row). */
export function PoolSettingsPane({ onName }: { onName?: (to: string | undefined) => void } = {}) {
  const client = useClient();
  const session = useSession();
  const navigate = useNavigate();
  const admin = session.can('admin');
  const owner = session.can('owner');
  const viewer = admin ? undefined : session.whyNot('admin');

  const pool = useLoad(() => unwrap(client.GET('/api/v1/pool/name')), []);
  const timer = useLoad(() => unwrap(client.GET('/api/v1/timer-settings')), []);
  const queue = useLoad(() => unwrap(client.GET('/api/v1/settings/queue')), []);
  const pub = usePublicRepositories();
  const sw = usePublicSwitch(pub.setting, pub.reload);

  const poolName = pool.result.state === 'ready' ? pool.result.data : undefined;
  const [name, setName] = useState<string | undefined>(undefined);
  const nameValue = name ?? poolName?.name ?? '';
  const rename = (to: string) =>
    void navigate(withQuery(`${GITHUB_PATH}/rename`, { name: to }));
  const typed = nameValue.trim();
  const pendingName =
    admin && poolName && poolName.env_override !== true && typed && typed !== poolName.name
      ? typed
      : undefined;
  useEffect(() => onName?.(pendingName), [pendingName, onName]);

  const jobMinutes =
    timer.result.state === 'ready' ? timer.result.data.job_minutes : undefined;
  const saveMinutes = useCommand(async (n: number) => {
    await unwrap(client.PUT('/api/v1/timer-settings', { body: { job_minutes: n } }));
    timer.reload();
  });
  const enforce =
    timer.result.state === 'ready' ? timer.result.data.enforce === true : undefined;
  const saveEnforce = useCommand(async (on: boolean) => {
    await unwrap(client.PUT('/api/v1/timer-settings', { body: { enforce: on } }));
    timer.reload();
  });
  const minutes = useInPlace(
    jobMinutes ?? POOL_DEFAULTS.jobMinutes,
    (n) => void saveMinutes.run(n),
  );

  const q: Queue | undefined =
    queue.result.state === 'ready' ? queue.result.data : undefined;
  const queueNow = q ? queueChoiceOf(q) : undefined;
  const saveQueue = useCommand(async (choice: string) => {
    if (!q) return;
    await unwrap(
      client.PUT('/api/v1/settings/queue', { body: { ...q, ...queueBodyOf(choice) } }),
    );
    queue.reload();
  });

  const publicOn = pub.setting?.enabled;
  const error = saveMinutes.error ?? saveEnforce.error ?? saveQueue.error ?? sw.error;
  return (
    <Pane title="Pool" count={4}>
      <SettingRows>
        <SettingRow
          name="Pool name"
          defaultText={POOL_DEFAULTS.name}
          same={poolName === undefined || poolName.name === POOL_DEFAULTS.name}
          locked={
            viewer ??
            (poolName?.env_override ? 'Set by CRSP_POOL_NAME on the service.' : undefined)
          }
          onUseDefault={() => rename(POOL_DEFAULTS.name)}
          control={
            <TextField
              label="Pool name"
              value={nameValue}
              onChange={setName}
              width="short"
              readOnly={!admin || poolName?.env_override === true}
            />
          }
        />
        <SettingRow
          name="Public repositories"
          toggle
          defaultText="Off"
          same={publicOn !== true}
          locked={owner ? undefined : session.whyNot('owner')}
          onUseDefault={() => sw.ask(false)}
          control={
            <Switch
              label="Public repositories"
              on={publicOn === true}
              busy={sw.busy || publicOn === undefined}
              disabledReason={owner ? undefined : session.whyNot('owner')}
              onChange={sw.ask}
            />
          }
        />
        <SettingRow
          name="Job timeout"
          defaultText={`${POOL_DEFAULTS.jobMinutes} minutes`}
          same={(jobMinutes ?? POOL_DEFAULTS.jobMinutes) === POOL_DEFAULTS.jobMinutes}
          locked={viewer}
          onUseDefault={() => void saveMinutes.run(POOL_DEFAULTS.jobMinutes)}
          control={
            <>
              <NumberField
                label="Job timeout"
                value={minutes.value}
                unit="min"
                min={JOB_MINUTES.min}
                max={JOB_MINUTES.max}
                changed={minutes.changed}
                error={
                  minutes.bad
                    ? `Use a value from ${JOB_MINUTES.min} to ${JOB_MINUTES.max} min.`
                    : undefined
                }
                onChange={minutes.set}
              />
              {/* LOOK403 (D733): what crsp does at the time, and the switch that makes it stop the job. */}
              <p className="ds-setting-row__note">
                {enforce ? MODEL_WORDS.timeoutStops : MODEL_WORDS.timeoutReports}
              </p>
              <Switch
                label={MODEL_WORDS.timeoutSwitch}
                on={enforce === true}
                busy={saveEnforce.busy || enforce === undefined}
                disabledReason={viewer}
                onChange={(on) => void saveEnforce.run(on)}
              />
            </>
          }
        />
        <SettingRow
          name="Queue order"
          defaultText={queueLabel(POOL_DEFAULTS.queue)}
          same={(queueNow ?? POOL_DEFAULTS.queue) === POOL_DEFAULTS.queue}
          locked={viewer}
          onUseDefault={() => void saveQueue.run(POOL_DEFAULTS.queue)}
          control={
            <SelectField
              label="Queue order"
              value={queueNow ?? POOL_DEFAULTS.queue}
              choices={QUEUE_CHOICES}
              onChange={(v) => void saveQueue.run(v)}
            />
          }
        />
      </SettingRows>
      {error ? <Message tone="problem">{`Could not save. ${error}`}</Message> : null}
      {sw.stopped !== undefined && sw.stopped > 0 ? (
        <Message tone="done">
          {`The pool was switched off for ${sw.stopped} public ${sw.stopped === 1 ? 'repository' : 'repositories'}. Their settings are kept.`}
        </Message>
      ) : null}
      {sw.dialog}
    </Pane>
  );
}
