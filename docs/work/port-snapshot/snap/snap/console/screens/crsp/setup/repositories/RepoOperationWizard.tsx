// CRSP734 (prototype `wizards213.tsx` OpWizard): the one short wizard of Add a repository and Remove a repository. Three
// steps each (the choice, the work, Done) and few words. The step, lock, Stop and busy state come from the shared
// `Wizard`; the work is drawn as the shared `JobLog` (one log step per step of the operation), never a hand-made list.
// The work is the console's real one: the repository plan (`/repository-plans`, apply, read, stop) and, for Add, the
// runs-on pull request (`/runs-on-pr`). The plan's id stays in the address, so a reload shows the log again (done after
// reload). States: first run, running, paused, stopped, failed, done, done after reload. A viewer sees the start button
// disabled with its reason.
import {
  ChoiceField,
  ExternalButton,
  JobLog,
  Message,
  Text,
  Wizard,
  type JobLogStepData,
} from '@snap/ui';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ApiError,
  errorText,
  unwrap,
  useClient,
  type Schemas,
} from '../../../../api/api';
import { useMounted } from '../../../../api/mounted';
import { useSession } from '../../../../auth/session';
import { TIMING } from '../../../../timing';
import { needsYes, type Plan, type Repository } from '../../../repositories/plans';
import { repoShort } from '../../common/format';
import { REPOSITORIES_PATH, repositoryPath } from '../../common/links';
import {
  OP_STEPS,
  PHASE_KIND,
  PHASE_WORD,
  PR_STEP_ID,
  PR_STEP_NAME,
  logOf,
  phaseOfPlan,
  prStep,
  progressOf,
  stepAt,
  stepsOfPlan,
  wizardPhase,
  type OpKind,
  type OpPhase,
  type OpStep,
} from './operation';
import { SETUP_WORDS as W } from './words';

type PrResult = Schemas['RunsOnPullRequestResult'];

/** An error value of a request that was kept as data: thrown again where the work is read. */
const raise = (e: unknown): never => {
  if (e instanceof Error) throw e;
  throw new Error(errorText(e));
};

export interface RepoOperationWizardProps {
  kind: OpKind;
  /** The repository the work is about: Remove has it from the address, Add from the choice. */
  repository: Repository | undefined;
  /** Add: the repositories to choose from, each with the reason it cannot be chosen. */
  choices?: readonly { repository: Repository; why: string | undefined }[] | undefined;
  onChoose?: ((id: number) => void) | undefined;
  /** Why the work cannot start for this repository (not on the pool, no rights), or undefined. */
  blocked?: string | undefined;
}

export function RepoOperationWizard(p: RepoOperationWizardProps) {
  const { kind } = p;
  const w = kind === 'add';
  const client = useClient();
  const session = useSession();
  const navigate = useNavigate();
  const { mounted, sleep } = useMounted();
  const [params, setParams] = useSearchParams();
  const storedPlan = useRef(params.get('plan')).current;
  const storedPr = useRef(params.get('pr')).current;

  const [phase, setPhase] = useState<OpPhase>('first-run');
  const [plan, setPlan] = useState<Plan | undefined>(undefined);
  const [planMade, setPlanMade] = useState(false);
  const [pr, setPr] = useState<
    | {
        state: 'planned' | 'running' | 'done' | 'failed' | 'skipped';
        result?: PrResult;
        error?: string;
      }
    | undefined
  >(undefined);
  const [stopping, setStopping] = useState(false);
  const [problem, setProblem] = useState<string | undefined>(undefined);
  const [reloaded, setReloaded] = useState(false);
  const stamps = useRef(new Map<string, string>());
  const stamp = useCallback((key: string) => {
    let t = stamps.current.get(key);
    if (!t) {
      t = new Date().toISOString();
      stamps.current.set(key, t);
    }
    return t;
  }, []);

  const repo = p.repository;
  const short = repo ? repoShort(repo.full_name) : 'The repository';

  const keep = (id: string | undefined, prNumber?: number) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (id) next.set('plan', id);
        else next.delete('plan');
        if (prNumber !== undefined) next.set('pr', String(prNumber));
        else if (!id) next.delete('pr');
        return next;
      },
      { replace: true },
    );

  /** The step of the pull request, from what this page knows of it. */
  const prRow = (): OpStep | undefined => {
    if (!w) return undefined;
    if (pr === undefined) return prStep(undefined, 'planned');
    if (pr.state === 'skipped' && storedPr === null && reloaded)
      return { id: PR_STEP_ID, name: PR_STEP_NAME, state: 'skipped', lines: [W.noPr] };
    return prStep(pr.result, pr.state === 'skipped' ? 'skipped' : pr.state, pr.error);
  };

  const steps = useMemo<OpStep[]>(() => {
    const own: OpStep = {
      id: 'plan',
      name: W.planStep,
      state: planMade ? 'done' : phase === 'failed' && !plan ? 'failed' : 'running',
      lines: [W.planLine],
      ...(phase === 'failed' && !plan && problem ? { error: problem } : {}),
    };
    const row = prRow();
    return [own, ...stepsOfPlan(plan), ...(row ? [row] : [])];
  }, [plan, planMade, phase, problem, pr, reloaded]);
  const at = stepAt(steps, phase);
  const log: JobLogStepData[] = useMemo(
    () => logOf(steps, phase, stamp),
    [steps, phase, stamp],
  );

  /** Read the plan until it ends; `posted` is the apply request still in flight, if this page sent it. */
  const follow = async (
    first: Plan,
    posted: Promise<{ plan?: Plan; error?: unknown }> | undefined,
  ): Promise<Plan | undefined> => {
    let cur = first;
    while (cur.state === 'applying' || cur.state === 'planned') {
      if (!(await sleep(TIMING.planPollMs))) return undefined;
      const sent = posted
        ? await Promise.race([posted, Promise.resolve(undefined)])
        : undefined;
      if (sent?.error) raise(sent.error);
      try {
        cur = await unwrap(
          client.GET('/api/v1/repository-plans/{planId}', {
            params: { path: { planId: cur.id } },
          }),
        );
      } catch (e) {
        // Lost touch while the plan runs on: paused, and Continue reads it again.
        if (!(e instanceof ApiError) || (e.status !== 0 && e.status < 500)) throw e;
        if (mounted.current) setPhase('paused');
        return undefined;
      }
      if (!mounted.current) return undefined;
      setPlan(cur);
    }
    const sent = posted ? await posted : undefined;
    if (sent?.error) raise(sent.error);
    return sent?.plan && sent.plan.state !== 'applying' ? sent.plan : cur;
  };

  /** The plan ended: the wizard's state, then (Add) the pull request. */
  const settle = async (ended: Plan, afterReload: boolean) => {
    setPlan(ended);
    setPlanMade(true);
    setStopping(false);
    const next = phaseOfPlan(ended, afterReload);
    if (next === 'failed') {
      setProblem(
        ended.state === 'stale'
          ? 'The plan went out of date.'
          : (ended.steps.find((s) => s.state === 'failed')?.error ?? 'A step failed.'),
      );
      setPhase('failed');
      return;
    }
    if (next === 'stopped') {
      setPhase('stopped');
      return;
    }
    if (afterReload) {
      setPr(
        storedPr !== null
          ? {
              state: 'done',
              result: { state: 'existing', number: Number(storedPr) } as PrResult,
            }
          : { state: 'skipped' },
      );
      setReloaded(true);
      setPhase('done-after-reload');
      return;
    }
    if (!w || !repo) {
      setPhase('done');
      return;
    }
    setPr({ state: 'running' });
    try {
      const r = (
        await unwrap(
          client.POST('/api/v1/runs-on-pr', { body: { repository_id: repo.id } }),
        )
      ).items[0];
      if (!mounted.current) return;
      if (r?.state === 'error') {
        setPr({
          state: 'failed',
          ...(r ? { result: r } : {}),
          error: r.message ?? 'GitHub refused the pull request.',
        });
        setProblem(r.message ?? 'GitHub refused the pull request.');
        setPhase('failed');
        return;
      }
      const n = r?.number ?? r?.pr?.number;
      setPr({
        state: r?.state === 'needs_mode' || r?.state === 'not_owned' ? 'skipped' : 'done',
        ...(r ? { result: r } : {}),
      });
      if (n !== undefined) keep(ended.id, n);
      setPhase('done');
    } catch (e) {
      if (!mounted.current) return;
      setPr({ state: 'failed', error: errorText(e) });
      setProblem(errorText(e));
      setPhase('failed');
    }
  };

  const run = async () => {
    if (!repo) return;
    setPhase('running');
    setProblem(undefined);
    setPlan(undefined);
    setPlanMade(false);
    setPr(undefined);
    setStopping(false);
    setReloaded(false);
    stamps.current.clear();
    try {
      const planned = await unwrap(
        client.POST('/api/v1/repository-plans', {
          body: { changes: [{ repository_id: repo.id, pool: w ? 'on' : 'off' }] },
        }),
      );
      if (!mounted.current) return;
      setPlan(planned);
      setPlanMade(true);
      if (planned.state === 'done') {
        await settle(planned, false);
        return;
      }
      keep(planned.id);
      const posted = unwrap(
        client.POST('/api/v1/repository-plans/{planId}/apply', {
          params: { path: { planId: planned.id } },
          body: { approved_steps: needsYes(planned) },
        }),
      ).then(
        (x) => ({ plan: x }),
        (error: unknown) => ({ error }),
      );
      const ended = await follow({ ...planned, state: 'applying' }, posted);
      if (ended) await settle(ended, false);
    } catch (e) {
      if (!mounted.current) return;
      setProblem(errorText(e));
      setPhase('failed');
    }
  };

  /** Paused: read the stored plan again; a plan that ended is settled, one that runs on is followed. */
  const resume = async () => {
    if (!plan) return void run();
    setPhase('running');
    try {
      const cur = await unwrap(
        client.GET('/api/v1/repository-plans/{planId}', {
          params: { path: { planId: plan.id } },
        }),
      );
      if (!mounted.current) return;
      setPlan(cur);
      const ended =
        cur.state === 'applying' || cur.state === 'planned'
          ? await follow(cur, undefined)
          : cur;
      if (ended) await settle(ended, false);
    } catch (e) {
      if (!mounted.current) return;
      setProblem(errorText(e));
      setPhase('failed');
    }
  };

  // A page opened on a stored plan shows it: a plan that still applies is followed, an ended one is the log kept.
  useEffect(() => {
    if (!storedPlan) return;
    void (async () => {
      try {
        const cur = await unwrap(
          client.GET('/api/v1/repository-plans/{planId}', {
            params: { path: { planId: storedPlan } },
          }),
        );
        if (!mounted.current) return;
        setPlan(cur);
        setPlanMade(true);
        if (cur.state === 'applying') {
          setPhase('running');
          const ended = await follow(cur, undefined);
          if (ended) await settle(ended, false);
        } else if (cur.state === 'planned') {
          keep(undefined);
        } else await settle(cur, true);
      } catch {
        if (mounted.current) keep(undefined);
      }
    })();
    // The stored run is read once, when the page opens.
  }, [client]);

  const stop = async () => {
    if (!plan) return;
    setStopping(true);
    try {
      await unwrap(
        client.POST('/api/v1/repository-plans/{planId}/stop', {
          params: { path: { planId: plan.id } },
        }),
      );
    } catch (e) {
      // 409: the plan has already ended; the next read shows how.
      if (!(e instanceof ApiError && e.status === 409)) {
        setStopping(false);
        setProblem(errorText(e));
      }
    }
  };

  const toFirst = () => {
    keep(undefined);
    setPlan(undefined);
    setPlanMade(false);
    setPr(undefined);
    setProblem(undefined);
    setStopping(false);
    setReloaded(false);
    stamps.current.clear();
    setPhase('first-run');
  };

  const first = phase === 'first-run';
  const name = w ? `Add ${short} to the pool` : `Remove ${short} from the pool`;
  const canStop = phase === 'running' && plan?.state === 'applying' && !stopping;
  const roleWhy = session.whyNot('admin');
  const unavailable = w && (p.choices ?? []).every((c) => c.why !== undefined);
  const startWhy = roleWhy ?? p.blocked ?? (unavailable ? W.addNone : undefined);
  const url = pr?.result?.url ?? pr?.result?.pr?.url;
  const needsYou =
    pr?.result?.state === 'needs_mode' || pr?.result?.state === 'not_owned'
      ? pr.result.message
      : undefined;

  return (
    <Wizard
      name={name}
      steps={OP_STEPS[kind]}
      current={first ? 0 : 1}
      phase={wizardPhase(phase)}
      firstStep={-1}
      {...(phase === 'failed' ? { failedAt: 1 } : {})}
      guide={first ? (w ? W.addGuide : W.removeGuide) : undefined}
      stateNote={phase === 'done-after-reload' ? W.reloadNote : undefined}
      progress={progressOf(steps, at)}
      canStop={canStop}
      stopping={stopping}
      onStop={() => void stop()}
      backLabel={first ? W.cancel : undefined}
      onBack={() => (first ? void navigate(REPOSITORIES_PATH) : toFirst())}
      primary={{
        label: w ? W.addStart : W.removeStart,
        busyLabel: w ? 'Adding' : 'Turning off',
        onPress: () => void run(),
        disabled: startWhy !== undefined || !repo,
        reason: startWhy ?? (repo ? undefined : 'Pick a repository first.'),
      }}
      endPrimary={{
        label: W.continue,
        onPress: () => void (phase === 'paused' ? resume() : run()),
      }}
      onTryAgain={() => void run()}
      donePrimary={{
        label: w && repo ? `Open ${short}` : W.back,
        onPress: () =>
          void navigate(w && repo ? repositoryPath(repo.full_name) : REPOSITORIES_PATH),
      }}
      onStartAgain={toFirst}
    >
      {first ? (
        w ? (
          <ChoiceField
            label={W.addRepo}
            value={repo ? String(repo.id) : ''}
            onChange={(v) => p.onChoose?.(Number(v))}
            choices={(p.choices ?? []).map((c) => ({
              value: String(c.repository.id),
              label: c.repository.full_name,
              disabledReason: c.why,
            }))}
          />
        ) : (
          <Text>{W.removeFacts}</Text>
        )
      ) : (
        <>
          {phase === 'paused' ? (
            <Message tone="note" dismissible={false}>
              {W.pausedNote}
            </Message>
          ) : null}
          {phase === 'stopped' ? (
            <Message tone="note" dismissible={false}>
              {W.stoppedNote}
            </Message>
          ) : null}
          {phase === 'failed' ? (
            <Message tone="problem">{`${problem ?? ''} ${W.failedNote}`.trim()}</Message>
          ) : null}
          {phase === 'done' || phase === 'done-after-reload' ? (
            <Message
              tone="done"
              dismissible={false}
              action={
                url ? (
                  <ExternalButton href={url}>Review it on GitHub</ExternalButton>
                ) : undefined
              }
            >
              {short} {w ? W.addDone : W.removeDone}
            </Message>
          ) : null}
          {needsYou && (phase === 'done' || phase === 'done-after-reload') ? (
            <Message tone="needs-you">{needsYou}</Message>
          ) : null}
          <JobLog
            jobId={w ? 1 : 2}
            name={name}
            kind={PHASE_KIND[phase]}
            stateWord={PHASE_WORD[phase]}
            sub={PHASE_WORD[phase]}
            steps={log}
            emptyText={W.logEmpty}
          />
        </>
      )}
    </Wizard>
  );
}
