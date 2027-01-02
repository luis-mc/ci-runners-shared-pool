// LOOK363 (owner D626): Remove a runner as a wizard. Confirm lists what goes; Removing walks the fixed plan (n steps from
// the start, each with its own state, Stop after the current step); Done says the runner is removed, and says it again
// after a reload. The controller keeps the plan (GET /api/v1/runners/{id}/removal), so the page only reads it and
// presses Remove, Stop, Resume. The shared wizard owns the steps, the locks, Stop and the busy state.
import {
  BulletList,
  Facts,
  Message,
  Page,
  PageHeader,
  Stack,
  Text,
  Wizard,
  formatSize,
  type WizardPhase,
  type WizardProgressRow,
} from '@snap/ui';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useSession } from '../../../../auth/session';
import { TIMING } from '../../../../timing';
import { usePageCrumbs } from '../../common/crumbs';
import { RUNNERS_PATH } from '../../common/paths';
import { REMOVE_WORDS as W } from './words';

export interface RemovalStepData {
  name: string;
  state: 'waiting' | 'running' | 'done' | 'failed' | 'skipped';
  detail?: string;
}
export interface RemovalPlan {
  name: string;
  machine_name: string;
  status: 'confirm' | 'running' | 'stopped' | 'failed' | 'done';
  stopping?: boolean;
  registrations: { repository: string; service: string }[];
  files: { path: string };
  cache_bytes: number;
  steps: RemovalStepData[];
  total: number;
  step: number;
  reason?: string;
}

const base = (id: string) => `/api/v1/runners/${encodeURIComponent(id)}/removal`;

/** The removal plan of a runner, or undefined when the controller knows no such runner. */
export async function readRemoval(id: string): Promise<RemovalPlan | undefined> {
  const r = await fetch(base(id));
  if (r.status === 404) return undefined;
  if (!r.ok) throw new Error(`The controller answered ${r.status}.`);
  return (await r.json()) as RemovalPlan;
}
async function press(id: string, what: '' | '/stop' | '/resume'): Promise<void> {
  const r = await fetch(base(id) + what, { method: 'POST' });
  if (!r.ok) throw new Error(`The controller answered ${r.status}.`);
}

const ROW: Record<RemovalStepData['state'], WizardProgressRow['status']> = {
  waiting: 'later',
  running: 'active',
  done: 'done',
  failed: 'failed',
  skipped: 'skipped',
};

export function RemoveRunnerPage() {
  const { id = '' } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const session = useSession();
  const admin = session.can('admin');
  const why = session.whyNot('admin');
  const [plan, setPlan] = useState<RemovalPlan | undefined>(undefined);
  const [state, setState] = useState<'loading' | 'ready' | 'gone' | 'lost'>('loading');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | undefined>(undefined);
  // Done on this page (the person watched it) or found done when the page opened (after a reload).
  const ranHere = useRef(params.get('removal') === 'done');
  const mounted = useRef(true);

  const read = useCallback(async () => {
    try {
      const p = await readRemoval(id);
      if (!mounted.current) return;
      setPlan(p);
      setState(p ? 'ready' : 'gone');
    } catch {
      if (mounted.current) setState((s) => (s === 'loading' ? 'lost' : s));
    }
  }, [id]);
  useEffect(() => {
    mounted.current = true;
    void read();
    return () => {
      mounted.current = false;
    };
  }, [read]);
  const live = plan?.status === 'running';
  useEffect(() => {
    if (!live) return;
    const t = setInterval(() => void read(), TIMING.planPollMs);
    return () => clearInterval(t);
  }, [live, read]);

  usePageCrumbs([
    { label: 'Pool', to: '/repositories' },
    { label: 'Runners', to: RUNNERS_PATH },
    { label: plan?.name ?? id },
  ]);

  const act = async (what: '' | '/stop' | '/resume') => {
    setBusy(true);
    setProblem(undefined);
    try {
      if (what === '') ranHere.current = true;
      await press(id, what);
      await read();
    } catch (e) {
      setProblem(e instanceof Error ? e.message : 'The controller did not answer.');
    } finally {
      setBusy(false);
    }
  };
  const toRunners = () => void navigate(RUNNERS_PATH);
  const toRunner = () => void navigate(`${RUNNERS_PATH}/${encodeURIComponent(id)}`);

  if (state === 'gone')
    return (
      <Page>
        <PageHeader title={W.title} />
        <Message tone="note" dismissible={false}>
          {W.gone}
        </Message>
      </Page>
    );

  let phase: WizardPhase = 'loading';
  if (plan) {
    phase =
      plan.status === 'confirm'
        ? 'ready-to-review'
        : plan.status === 'running'
          ? 'running'
          : plan.status === 'stopped'
            ? 'paused'
            : plan.status === 'failed'
              ? 'failed'
              : ranHere.current
                ? 'done'
                : 'done-after-reload';
  }
  const name = plan?.name ?? id;
  const steps = plan?.steps ?? [];
  const n = plan?.total ?? steps.length;
  const k = plan?.step ?? 0;
  const failedIndex = steps.findIndex((s) => s.state === 'failed');
  const currentStep = steps[Math.max(0, k - 1)];
  const rows: WizardProgressRow[] = steps.map((s) => ({
    name: s.name,
    status: ROW[s.state],
    ...(s.detail ? { detail: s.detail } : {}),
  }));

  let body = null;
  if (plan && phase === 'ready-to-review') {
    body = (
      <Stack>
        <Text>{W.intro(plan.name, plan.machine_name)}</Text>
        <BulletList
          items={[
            ...plan.registrations.map((r) => W.registration(r.repository)),
            ...plan.registrations.map((r) => W.service(r.service)),
            W.files(plan.files.path, formatSize(plan.cache_bytes)),
            W.record,
          ]}
        />
        <Text>{W.kept}</Text>
      </Stack>
    );
  } else if (plan && phase === 'paused') {
    body = (
      <Message tone="note" dismissible={false}>
        {W.stoppedNote(k, n, plan.name)}
      </Message>
    );
  } else if (plan && phase === 'failed') {
    body = (
      <Message tone="problem" dismissible={false}>
        {W.failedNote(
          failedIndex + 1,
          n,
          steps[failedIndex]?.name ?? '',
          plan.reason ?? 'The controller gave no reason.',
        )}
      </Message>
    );
  } else if (plan && (phase === 'done' || phase === 'done-after-reload')) {
    body = (
      <Stack>
        <Message tone="done" dismissible={false}>
          {W.done(plan.name)}
        </Message>
        <Text>{W.doneNote}</Text>
        <Facts
          items={[
            { name: 'GitHub registrations', value: String(plan.registrations.length) },
            { name: 'Steps', value: `${n} of ${n} done` },
          ]}
        />
      </Stack>
    );
  } else if (state === 'lost') {
    body = (
      <Message tone="problem" dismissible={false}>
        The console did not answer. Close this and open the runner again.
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
                text: plan?.stopping
                  ? W.stopping
                  : W.stepOf(k, n, currentStep?.name ?? ''),
                value: Math.max(0, k - 1),
                max: n,
              }
            : undefined
        }
        progressList={confirm ? undefined : rows}
        canStop={phase === 'running'}
        stopping={plan?.stopping === true}
        onStop={() => void act('/stop')}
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
          onPress: () => void act(''),
          disabled: !admin || busy,
          reason: admin ? undefined : why,
        }}
        endPrimary={{ label: W.resume, onPress: () => void act('/resume') }}
        onTryAgain={() => void act('/resume')}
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
