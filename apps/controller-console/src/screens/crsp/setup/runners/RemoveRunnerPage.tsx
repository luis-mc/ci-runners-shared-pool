// CRSP809 (owner D626, prototype LOOK363): Remove a runner as a wizard. Confirm lists what goes (the items the controller
// names when it asks for a yes); Removing walks the controller's fixed plan (n steps from the start, each with its own
// state, Stop after the current step); Done says the runner is removed, and says it again after a reload because the
// controller keeps the plan after the runner is gone (runners R5.218). The page reads and presses; the step, lock, Stop
// and busy state come from the shared `Wizard`.
import {
  BulletList,
  Message,
  Page,
  PageHeader,
  Stack,
  Text,
  Wizard,
  formatSize,
  type WizardPhase,
  type WizardProgressRow,
} from '@crsp/ui';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ApiError,
  errorText,
  unwrap,
  useClient,
  type Schemas,
} from '../../../../api/api';
import { useSession } from '../../../../auth/session';
import { usePageCrumbs } from '../../../../shell/pageCrumbs';
import { TIMING } from '../../../../timing';
import { RUNNERS_PATH } from '../../common/paths';
import { REMOVE_WORDS as W } from './words';

type Plan = Schemas['RemovalPlan'];
type Step = Schemas['RemovalStep'];
type Runner = Schemas['Runner'];

const ROW: Record<Step['state'], WizardProgressRow['status']> = {
  waiting: 'later',
  running: 'active',
  done: 'done',
  failed: 'failed',
  skipped: 'skipped',
};

/** The words of one step of the plan: what it does to which registration or runner. */
export function stepName(s: Pick<Step, 'kind' | 'target'>): string {
  return W[s.kind](s.target);
}

/** The phase of the shared wizard for a plan that is not confirmed yet (`undefined`) or on its way. */
export function phaseOfRemoval(plan: Plan | undefined, ranHere: boolean): WizardPhase {
  if (!plan) return 'ready-to-review';
  switch (plan.state) {
    case 'running':
    case 'stopping':
      return 'running';
    case 'stopped':
      return 'paused';
    case 'failed':
      return 'failed';
    default:
      return ranHere ? 'done' : 'done-after-reload';
  }
}

type Read =
  | { state: 'loading' }
  | { state: 'lost' }
  | { state: 'gone' }
  | {
      state: 'ready';
      plan: Plan | undefined;
      runner: Runner | undefined;
      items: string[];
    };

export function RemoveRunnerPage() {
  const { id = '' } = useParams();
  const client = useClient();
  const navigate = useNavigate();
  const session = useSession();
  const admin = session.can('admin');
  const why = session.whyNot('admin');
  const [read, setRead] = useState<Read>({ state: 'loading' });
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | undefined>(undefined);
  // Done on this page (the person watched it) or found done when the page opened (after a reload).
  const ranHere = useRef(false);
  const mounted = useRef(true);
  const itemsRef = useRef<string[]>([]);

  const plan = read.state === 'ready' ? read.plan : undefined;
  const readPlan = useCallback(async (): Promise<Plan | undefined> => {
    try {
      return await unwrap(
        client.GET('/api/v1/runners/{runnerId}/removal', {
          params: { path: { runnerId: id } },
        }),
      );
    } catch (e) {
      if (e instanceof ApiError && e.code === 'not_found') return undefined;
      throw e;
    }
  }, [client, id]);

  // First read: the plan when there is one; otherwise the runner and what its removal takes away.
  const load = useCallback(async () => {
    try {
      const p = await readPlan();
      if (!mounted.current) return;
      if (p) {
        setRead({ state: 'ready', plan: p, runner: undefined, items: itemsRef.current });
        return;
      }
      let runner: Runner;
      try {
        runner = await unwrap(
          client.GET('/api/v1/runners/{runnerId}', {
            params: { path: { runnerId: id } },
          }),
        );
      } catch (e) {
        if (e instanceof ApiError && e.code === 'not_found') {
          if (mounted.current) setRead({ state: 'gone' });
          return;
        }
        throw e;
      }
      // Without `confirm` the controller changes nothing and names what goes (409 needs_confirmation).
      let items: string[] = [];
      try {
        await unwrap(
          client.DELETE('/api/v1/runners/{runnerId}', {
            params: { path: { runnerId: id }, query: { confirm: false } },
          }),
        );
      } catch (e) {
        if (e instanceof ApiError && e.code === 'needs_confirmation')
          items = e.details.map((d) => d.text ?? '').filter(Boolean);
        else throw e;
      }
      itemsRef.current = items;
      if (mounted.current) setRead({ state: 'ready', plan: undefined, runner, items });
    } catch {
      if (mounted.current)
        setRead((r) => (r.state === 'loading' ? { state: 'lost' } : r));
    }
  }, [client, id, readPlan]);
  useEffect(() => {
    mounted.current = true;
    void load();
    return () => {
      mounted.current = false;
    };
  }, [load]);

  // Live: while the plan runs, read it again every poll interval; a failed read keeps what is on screen.
  const live = plan?.state === 'running' || plan?.state === 'stopping';
  useEffect(() => {
    if (!live) return;
    const t = setInterval(() => {
      void readPlan().then(
        (p) => {
          if (mounted.current && p)
            setRead((r) => (r.state === 'ready' ? { ...r, plan: p } : r));
        },
        () => undefined,
      );
    }, TIMING.planPollMs);
    return () => clearInterval(t);
  }, [live, readPlan]);

  usePageCrumbs([
    { label: 'Pool', to: '/repositories' },
    { label: 'Runners', to: RUNNERS_PATH },
    {
      label:
        plan?.runner_name ??
        (read.state === 'ready' ? read.runner?.name : undefined) ??
        id,
    },
  ]);

  const act = async (what: 'start' | 'stop') => {
    setBusy(true);
    setProblem(undefined);
    try {
      if (what === 'start') {
        ranHere.current = true;
        // Start and retry are one call: DELETE with a yes starts the plan or goes on from the failed step.
        await unwrap(
          client.DELETE('/api/v1/runners/{runnerId}', {
            params: { path: { runnerId: id }, query: { confirm: true } },
          }),
        );
      } else {
        await unwrap(
          client.POST('/api/v1/runners/{runnerId}/removal/stop', {
            params: { path: { runnerId: id } },
          }),
        );
      }
      const p = await readPlan();
      if (mounted.current && p)
        setRead((r) => (r.state === 'ready' ? { ...r, plan: p } : r));
    } catch (e) {
      if (mounted.current) setProblem(errorText(e));
    } finally {
      if (mounted.current) setBusy(false);
    }
  };
  const toRunners = () => void navigate(RUNNERS_PATH);
  const toRunner = () => void navigate(`${RUNNERS_PATH}/${encodeURIComponent(id)}`);

  if (read.state === 'gone')
    return (
      <Page>
        <PageHeader title={W.title} />
        <Message tone="note" dismissible={false}>
          {W.gone}
        </Message>
      </Page>
    );

  const phase: WizardPhase =
    read.state === 'ready' ? phaseOfRemoval(plan, ranHere.current) : 'loading';
  const name =
    plan?.runner_name ?? (read.state === 'ready' ? read.runner?.name : undefined) ?? id;
  const steps = plan?.steps ?? [];
  const n = plan?.total ?? steps.length;
  const k = plan?.current ?? 0;
  const failedIndex = steps.findIndex((s) => s.state === 'failed');
  const at = steps[Math.max(0, k - 1)];
  const rows: WizardProgressRow[] = steps.map((s) => ({
    name: stepName(s),
    status: ROW[s.state],
    ...(s.reason ? { detail: s.reason } : {}),
  }));

  let body = null;
  if (read.state === 'ready' && phase === 'ready-to-review') {
    const cache = read.runner?.dependency_cache_bytes;
    body = (
      <Stack>
        <Text>{W.intro(name, read.runner?.machine_name ?? '')}</Text>
        <BulletList
          items={[...read.items, ...(cache ? [W.cache(formatSize(cache))] : [])]}
        />
        <Text>{W.kept}</Text>
      </Stack>
    );
  } else if (plan && phase === 'paused') {
    body = (
      <Message tone="note" dismissible={false}>
        {W.stoppedNote(k || steps.findIndex((s) => s.state === 'waiting') + 1, n, name)}
      </Message>
    );
  } else if (plan && phase === 'failed') {
    body = (
      <Message tone="problem" dismissible={false}>
        {W.failedNote(
          failedIndex + 1,
          n,
          failedIndex >= 0 && steps[failedIndex] ? stepName(steps[failedIndex]) : '',
          plan.reason ?? steps[failedIndex]?.reason ?? W.noReason,
        )}
      </Message>
    );
  } else if (plan && (phase === 'done' || phase === 'done-after-reload')) {
    body = (
      <Stack>
        <Message tone="done" dismissible={false}>
          {W.done(name)}
        </Message>
        <Text>{W.doneNote}</Text>
      </Stack>
    );
  } else if (read.state === 'lost') {
    body = (
      <Message tone="problem" dismissible={false}>
        {W.lost}
      </Message>
    );
  }

  const confirm = phase === 'ready-to-review';
  return (
    <Page>
      <PageHeader title={W.title} lead={name} />
      <Wizard
        name={W.title}
        steps={W.steps}
        current={confirm ? 0 : 1}
        firstStep={0}
        phase={phase}
        reading="Reading the runner"
        guide={
          confirm ? W.guideConfirm : phase === 'running' ? W.guideRunning : undefined
        }
        progress={
          phase === 'running'
            ? {
                text:
                  plan?.state === 'stopping'
                    ? W.stopping
                    : W.stepOf(k, n, at ? stepName(at) : ''),
                value: Math.max(0, k - 1),
                max: n,
              }
            : undefined
        }
        progressList={confirm ? undefined : rows}
        canStop={phase === 'running' && plan?.can_stop === true}
        stopping={plan?.state === 'stopping'}
        onStop={() => void act('stop')}
        failedAt={1}
        review={confirm}
        backLabel={confirm ? W.cancel : W.close}
        onBack={
          confirm || phase === 'paused' || phase === 'failed' ? toRunner : toRunners
        }
        primary={{
          label: W.remove,
          busyLabel: W.removing,
          kind: 'danger',
          onPress: () => void act('start'),
          disabled: !admin || busy || read.state !== 'ready',
          reason: admin ? undefined : why,
        }}
        endPrimary={{ label: W.resume, onPress: () => void act('start') }}
        onTryAgain={() => void act('start')}
        donePrimary={{ label: W.toRunners, onPress: toRunners }}
      >
        {body}
        {problem ? (
          <Message tone="problem" dismissible={false}>
            {problem}
          </Message>
        ) : null}
      </Wizard>
    </Page>
  );
}
