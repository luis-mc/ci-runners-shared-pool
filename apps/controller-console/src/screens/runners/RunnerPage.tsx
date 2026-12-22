// One runner (runners R5.89, R5.90): its kind, and for a persistent runner the setting "Keep downloaded
// dependencies" (saved at once), the size of its own dependency cache with "Clear now", and why it is not clean.
import {
  ActionBar,
  Button,
  CheckRow,
  Cluster,
  DateTime,
  Facts,
  FactGrid,
  Message,
  Page,
  PageHeader,
  Section,
  Stack,
  Text,
  TextLink,
  formatSize,
} from '@crsp/ui';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { unwrap, useClient, type Schemas } from '../../api/api';
import { useCommand, useLoad, useQuestion } from '../../api/hooks';
import { useSession } from '../../auth/session';
import { useVersion } from '../../live/LiveProvider';
import { RUNNERS_PATH } from '../crsp/common/paths';
import { Ask, Load } from '../common';
import {
  GATE_OBSERVE_NOTE,
  GATE_SECTION,
  GATE_WAKE_HELP,
  gateRowOf,
  listenerText,
} from './gateWords';
import { REMOVE_WORDS as RW } from '../crsp/setup/runners/words';
import { stateWord, typeText } from './kinds';
import { RunnerActions } from './MachineRunners';
import { WAITING_WORDS, GRACE_MS, waitingMs } from './waiting';

type Runner = Schemas['Runner'];

/** A persistent runner says whether it keeps downloaded dependencies; an ephemeral runner has nothing to keep. */
export function keepsText(
  r: Pick<Runner, 'kind' | 'keep_dependencies'>,
): string | undefined {
  if (r.kind !== 'persistent') return undefined;
  return `Keeps dependencies: ${r.keep_dependencies === false ? 'no' : 'yes'}`;
}

/** The runner's problem when its clean-up failed (R5.90). */
export function uncleanText(reason: string): string {
  const t = reason.trim().replace(/[.!?]$/, '');
  return `Not clean: ${t}. It takes no new job until it is clean.`;
}

/** The end of a Clean up now (CRSP786): clean, or still not clean with what holds the folder, or no answer in time. */
export function cleanOutcomeText(
  uncleanReason: string | undefined,
  timedOut: boolean,
): { tone: 'done' | 'problem'; text: string } {
  if (timedOut) {
    return {
      tone: 'problem',
      text: 'Clean up did not finish in 4 minutes. A job may still run, or the machine did not answer. The runner stays not clean.',
    };
  }
  const t = uncleanReason?.trim().replace(/[.!?]$/, '');
  if (t) return { tone: 'problem', text: `Could not clean up. ${t}.` };
  return { tone: 'done', text: 'Cleaned up. The runner takes jobs again.' };
}

/** How long Clean up now may stay pending before the page says it did not finish: a little over the three minutes the controller gives it (CRSP798). */
export const CLEAN_WAIT_MS = 240_000;

export const TEMP_LINE = 'Temporary files of each job are always removed.';

/** What the new page (crsp/setup/runners/RunnerPage) gets to place: the runner, the notes that need the person, the
 * "Keep downloaded dependencies" setting as one control with its draft and explicit save (LOOK335), the cache part with
 * Clear now, the actions and the listener gate. */
export interface RunnerParts {
  r: Runner;
  reload: () => void;
  admin: boolean;
  why: string | undefined;
  problems: ReactNode;
  /** The CheckRow of the dependency setting, with its Saved and error notes (a persistent runner only). */
  keepControl: ReactNode;
  /** The value of the dependency setting as shown now, and a save of it. */
  keeps: boolean;
  saveKeeps: (next: boolean) => void;
  /** LOOK335: the draft of the setting and its explicit save (the page's bar), and the parts the page places. */
  keepSaved: boolean;
  setKeeps: (next: boolean) => void;
  saveDraft: () => void;
  saving: boolean;
  saveError: string | undefined;
  /** The measured cache size (only when measured) and Clear now, with its one confirmation (persistent runner only). */
  cache: ReactNode;
  /** The Runner actions section (Pause or Resume, Drain, Remove). */
  actions: ReactNode;
  /** The listener gate section; null when the gate does not hold this runner. */
  gate: ReactNode;
}

export function RunnerPage() {
  return <RunnerDetail />;
}

export function RunnerDetail({
  compose,
}: {
  compose?: ((p: RunnerParts) => ReactNode) | undefined;
}) {
  const { id = '' } = useParams();
  const client = useClient();
  const v = useVersion('runners');
  const { result, reload } = useLoad(
    () =>
      unwrap(
        client.GET('/api/v1/runners/{runnerId}', { params: { path: { runnerId: id } } }),
      ),
    [id, v],
  );
  if (compose)
    return (
      <Page>
        {result.state === 'ready' ||
        (result.state === 'failed' && result.data !== undefined) ? null : (
          <PageHeader title="Runner" />
        )}
        <Load result={result} what="the runner" reload={reload}>
          {(r) => <RunnerBody r={r} onChanged={reload} compose={compose} />}
        </Load>
      </Page>
    );
  return (
    <Page>
      {result.state === 'ready' ||
      (result.state === 'failed' && result.data !== undefined) ? null : (
        <PageHeader title="Runner" />
      )}
      <Load result={result} what="the runner" reload={reload}>
        {(r) => <RunnerBody r={r} onChanged={reload} />}
      </Load>
    </Page>
  );
}

function RunnerBody({
  r,
  onChanged,
  compose,
}: {
  r: Runner;
  onChanged: () => void;
  compose?: ((p: RunnerParts) => ReactNode) | undefined;
}) {
  const client = useClient();
  const session = useSession();
  const admin = session.can('admin');
  const why = session.whyNot('admin');
  const navigate = useNavigate();
  const persistent = r.kind === 'persistent';
  const saved = r.keep_dependencies !== false;
  const [keeps, setKeeps] = useState(saved);
  // Follow the saved value when it changes. Not an effect: a mount effect ran after an early click and undid it.
  const [seenSaved, setSeenSaved] = useState(saved);
  if (seenSaved !== saved) {
    setSeenSaved(saved);
    setKeeps(saved);
  }

  // The listener gate of a persistent runner on the machine itself; a runner it does not gate shows nothing.
  const { result: gateResult } = useLoad(
    () =>
      persistent
        ? unwrap(client.GET('/api/v1/listener-gate'))
        : Promise.resolve(undefined),
    [persistent, r.id],
  );
  const gate = gateResult.state === 'ready' ? gateResult.data : undefined;
  const gateRow = gateRowOf(gate, r.name);

  // One setting, saved when it is clicked (CRSP654): the box shows the new value at once, "Saved" says it is stored,
  // and a failed save puts the box back.
  const [justSaved, setJustSaved] = useState(false);
  const save = useCommand(async (next: boolean) => {
    setJustSaved(false);
    setKeeps(next);
    try {
      await unwrap(
        client.PATCH('/api/v1/runners/{runnerId}/settings', {
          params: { path: { runnerId: r.id } },
          body: { keep_dependencies: next },
        }),
      );
    } catch (e) {
      setKeeps(saved);
      throw e;
    }
    setJustSaved(true);
    onChanged();
  });
  const again = useCommand(async () => {
    await unwrap(
      client.POST('/api/v1/runners/{runnerId}/reregister', {
        params: { path: { runnerId: r.id } },
      }),
    );
    onChanged();
  });
  const start = useCommand(async () => {
    await unwrap(
      client.POST('/api/v1/runners/{runnerId}/start', {
        params: { path: { runnerId: r.id } },
      }),
    );
    onChanged();
  });
  // A Clean up now always ends with a message (CRSP786): when the agent has reported, the reason it left is the
  // result; when it does not report in time, the page says so.
  const [cleanAsked, setCleanAsked] = useState(false);
  const [cleanDone, setCleanDone] = useState<
    ReturnType<typeof cleanOutcomeText> | undefined
  >(undefined);
  const cleanNow = useCommand(async () => {
    setCleanDone(undefined);
    setCleanAsked(true);
    try {
      await unwrap(
        client.POST('/api/v1/runners/{runnerId}/cleanup', {
          params: { path: { runnerId: r.id } },
        }),
      );
    } catch (e) {
      setCleanAsked(false);
      throw e;
    }
    onChanged();
  });
  const sawPending = useRef(false);
  useEffect(() => {
    if (!cleanAsked) {
      sawPending.current = false;
      return;
    }
    if (r.cleanup_pending) {
      sawPending.current = true;
      return;
    }
    if (sawPending.current) {
      setCleanDone(cleanOutcomeText(r.unclean_reason, false));
      setCleanAsked(false);
    }
  }, [cleanAsked, r.cleanup_pending, r.unclean_reason]);
  useEffect(() => {
    if (!cleanAsked) return;
    const t = setTimeout(() => {
      setCleanDone(cleanOutcomeText(r.unclean_reason, true));
      setCleanAsked(false);
    }, CLEAN_WAIT_MS);
    return () => clearTimeout(t);
    // The timer runs once per ask; a changed reason does not restart it.
  }, [cleanAsked]);
  // The result of a Clean up now is the reason above; read the runner again until it is in (CRSP717).
  useEffect(() => {
    if (!r.cleanup_pending) return;
    const t = setInterval(onChanged, 3000);
    return () => clearInterval(t);
  }, [r.cleanup_pending, onChanged]);
  const clear = useCommand(async () => {
    await unwrap(
      client.POST('/api/v1/runners/{runnerId}/clear-cache', {
        params: { path: { runnerId: r.id } },
      }),
    );
    onChanged();
  });

  // LOOK335: the setting is a draft saved by the page's one Save; Clear now asks once and says what it removes.
  const saveDraft = useCommand(async () => {
    await unwrap(
      client.PATCH('/api/v1/runners/{runnerId}/settings', {
        params: { path: { runnerId: r.id } },
        body: { keep_dependencies: keeps },
      }),
    );
    onChanged();
  });
  const clearAsk = useQuestion(
    () =>
      unwrap(
        client.POST('/api/v1/runners/{runnerId}/clear-cache', {
          params: { path: { runnerId: r.id } },
        }),
      ),
    onChanged,
  );

  // CRSP809: while a removal is on its way the page says so in one line and points to the wizard. No banner that asks
  // for a press, no Start: the removal owns the runner until it is done, stopped or failed (runners R5.218).
  const removal = r.removal && r.removal.state !== 'done' ? r.removal : undefined;
  // LOOK498: a runner that GitHub has not seen yet is waiting; Remove is offered as the fix only after the grace.
  const waiting = waitingMs(r);
  const problems = removal ? (
    <Message tone={removal.state === 'failed' ? 'problem' : 'note'} dismissible={false}>
      {removal.state === 'failed'
        ? RW.statusFailed(removal.current, removal.total)
        : removal.state === 'stopped'
          ? RW.statusStopped(removal.current, removal.total)
          : RW.statusRunning(removal.current, removal.total)}
      {' · '}
      <TextLink to={`${RUNNERS_PATH}/${encodeURIComponent(r.id)}/remove`}>
        {RW.open}
      </TextLink>
    </Message>
  ) : (
    <>
      {waiting !== undefined ? (
        <Message
          tone={waiting >= GRACE_MS ? 'needs-you' : 'note'}
          dismissible={false}
          {...(waiting >= GRACE_MS
            ? {
                action: (
                  <Button
                    onPress={() =>
                      void navigate(`${RUNNERS_PATH}/${encodeURIComponent(r.id)}/remove`)
                    }
                    disabled={!admin}
                    reason={why}
                  >
                    Remove
                  </Button>
                ),
              }
            : {})}
        >
          {waiting >= GRACE_MS
            ? WAITING_WORDS.late(r.name, waiting)
            : WAITING_WORDS.line(r.name, waiting)}
        </Message>
      ) : null}
      {r.unclean_reason ? (
        <Message
          tone="problem"
          action={
            <Button
              onPress={() => void cleanNow.run()}
              busy={cleanNow.busy || r.cleanup_pending === true}
              busyLabel="Cleaning up"
              disabled={!admin}
              reason={why}
            >
              Clean up now
            </Button>
          }
        >
          {uncleanText(r.unclean_reason)}
        </Message>
      ) : null}
      {cleanDone ? <Message tone={cleanDone.tone}>{cleanDone.text}</Message> : null}
      {cleanNow.error ? (
        <Message tone="problem">{`Could not clean up. ${cleanNow.error}`}</Message>
      ) : null}
      {r.can_reregister && r.reason ? (
        <Message
          tone="needs-you"
          action={
            <Button
              onPress={() => void again.run()}
              busy={again.busy}
              busyLabel="Registering"
              disabled={!admin}
              reason={why}
            >
              Register again
            </Button>
          }
        >
          {r.reason}
        </Message>
      ) : null}
      {again.error ? (
        <Message tone="problem">{`Could not register again. ${again.error}`}</Message>
      ) : null}
      {r.can_start && !r.can_reregister ? (
        <Message
          tone="needs-you"
          action={
            <Button
              onPress={() => void start.run()}
              busy={start.busy}
              busyLabel="Starting"
              disabled={!admin}
              reason={why}
            >
              Start
            </Button>
          }
        >
          {r.reason ?? 'The service of this runner is stopped.'}
        </Message>
      ) : null}
      {start.error ? (
        <Message tone="problem">{`Could not start. ${start.error}`}</Message>
      ) : null}
    </>
  );
  if (compose) {
    const gateSection =
      gate && gateRow ? (
        <Section title={GATE_SECTION}>
          <Stack>
            {!gate.enforce ? <Message tone="note">{GATE_OBSERVE_NOTE}</Message> : null}
            <FactGrid
              items={[
                { name: 'Listener', value: listenerText(gateRow) },
                { name: 'Weekly wake-up', value: <DateTime value={gateRow.next_wake} /> },
              ]}
            />
            <Text tone="muted">{GATE_WAKE_HELP}</Text>
          </Stack>
        </Section>
      ) : null;
    const cache = persistent ? (
      <Stack gap="tight">
        {r.dependency_cache_bytes !== undefined ? (
          <Facts
            items={[
              {
                name: 'Dependency cache size',
                value: formatSize(r.dependency_cache_bytes),
              },
            ]}
          />
        ) : null}
        <Cluster>
          <Button
            onPress={() =>
              clearAsk.ask([
                `Removes the downloaded dependencies of ${r.name} now.${
                  r.dependency_cache_bytes !== undefined
                    ? ` About ${formatSize(r.dependency_cache_bytes)} is freed.`
                    : ''
                } The next job downloads them again.`,
              ])
            }
            disabled={!admin}
            reason={why}
          >
            Clear now
          </Button>
        </Cluster>
        <Ask
          title="Clear the dependencies?"
          action="Clear now"
          busyLabel="Clearing"
          q={clearAsk.question}
          busy={clearAsk.busy}
          error={clearAsk.error}
          onCancel={clearAsk.cancel}
          onConfirm={() => void clearAsk.confirm()}
        />
      </Stack>
    ) : null;
    return compose({
      r,
      reload: onChanged,
      admin,
      why,
      problems,
      keepControl: (
        <CheckRow
          label="Keep downloaded dependencies"
          checked={keeps}
          changed={keeps !== saved}
          onChange={setKeeps}
          {...(!admin ? { disabledReason: why } : {})}
        />
      ),
      keeps,
      saveKeeps: () => setKeeps(true),
      keepSaved: saved,
      setKeeps,
      saveDraft: () => void saveDraft.run(),
      saving: saveDraft.busy,
      saveError: saveDraft.error,
      cache,
      gate: gateSection,
      actions: (
        <Section title="Runner actions">
          <Stack>
            <Text tone="muted">
              Pause stops new jobs and keeps the runner. Drain lets its job finish, then
              stops. Remove deletes it from the machine and GitHub; crsp can make it
              again.
            </Text>
            <RunnerActions r={r} admin={admin} why={why} onChanged={onChanged} />
          </Stack>
        </Section>
      ),
    });
  }
  return (
    <Stack>
      <PageHeader title={r.name} />
      {problems}
      <Section title="Runner">
        <FactGrid
          items={[
            { name: 'Type', value: typeText(r) },
            { name: 'State', value: stateWord(r.state) },
            {
              name: 'Machine',
              value: (
                <TextLink to={`/pool/machines/${r.machine_id}`}>
                  {r.machine_name}
                </TextLink>
              ),
            },
            { name: 'System', value: `${r.os} ${r.arch}` },
            { name: 'Labels', value: r.labels.join(', ') },
            ...(r.created_at
              ? [{ name: 'Created', value: <DateTime value={r.created_at} /> }]
              : []),
          ]}
        />
      </Section>
      <Section title="Runner actions">
        <Stack>
          <Text tone="muted">
            Pause stops new jobs and keeps the runner. Drain lets its job finish, then
            stops. Remove deletes it from the machine and GitHub; crsp can make it again.
          </Text>
          <RunnerActions r={r} admin={admin} why={why} onChanged={onChanged} />
        </Stack>
      </Section>
      {gate && gateRow ? (
        <Section title={GATE_SECTION}>
          <Stack>
            {!gate.enforce ? <Message tone="note">{GATE_OBSERVE_NOTE}</Message> : null}
            <FactGrid
              items={[
                { name: 'Listener', value: listenerText(gateRow) },
                { name: 'Weekly wake-up', value: <DateTime value={gateRow.next_wake} /> },
              ]}
            />
            <Text tone="muted">{GATE_WAKE_HELP}</Text>
          </Stack>
        </Section>
      ) : null}
      {persistent ? (
        <Section title="Dependencies">
          <Stack>
            <CheckRow
              label="Keep downloaded dependencies"
              checked={keeps}
              onChange={(next) => void save.run(next)}
              {...(!admin ? { disabledReason: why } : {})}
            />
            <Text>
              {keeps
                ? `${TEMP_LINE} Downloaded dependencies stay for the next job.`
                : `${TEMP_LINE} Downloaded dependencies are removed after each job too.`}
            </Text>
            {justSaved && !save.busy && !save.error ? (
              <Message tone="done">Saved</Message>
            ) : null}
            {save.error ? (
              <Message tone="problem">Could not save. {save.error}</Message>
            ) : null}
            <Facts
              items={[
                {
                  name: 'Dependency cache size',
                  value:
                    r.dependency_cache_bytes === undefined
                      ? 'Not measured yet'
                      : formatSize(r.dependency_cache_bytes),
                },
              ]}
            />
            {/* UX-4: the page's one primary sits in the sticky action bar (CRSP654 removed Save). */}
            <ActionBar
              primary={
                <Button
                  kind="primary"
                  onPress={() => void clear.run()}
                  busy={clear.busy}
                  busyLabel="Clearing"
                  disabled={!admin}
                  reason={why}
                >
                  Clear now
                </Button>
              }
            />
            {r.state === 'busy' ? (
              <Text tone="muted">A job is running. Clearing waits for it to finish.</Text>
            ) : null}
            {clear.error ? (
              <Message tone="problem">Could not clear. {clear.error}</Message>
            ) : null}
          </Stack>
        </Section>
      ) : null}
    </Stack>
  );
}
