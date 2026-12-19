// The "Add runners" wizard (web-console 4.5, R5.23, R5.19): Runners, Review, Registering,
// Done. Only machines whose system matches the chosen one can be picked; the others are greyed with the reason
// (UX-38). The stored plan id is in the address (?plan=).
import {
  BulletList,
  Button,
  CheckRow,
  ChoiceField,
  Facts,
  LinkButton,
  Message,
  NumberField,
  Page,
  PageHeader,
  Section,
  Stack,
  Text,
  TextField,
  Wizard,
  type WizardPhase,
} from '@crsp/ui';
import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { TIMING } from '../../timing';
import { ApiError, errorText, unwrap, useClient, type Schemas } from '../../api/api';
import { withDeadline } from '../../api/hooks';
import { useMounted } from '../../api/mounted';
import {
  allRepositories,
  needsYes,
  planProgress,
  type Plan,
  type Repository,
} from '../repositories/plans';
import { SIZE_WORD, type SizeName } from '../runnermodel/words';
import { PullingStep, ReadyMadeLine } from '../registry/PullingStep';
import { planNotes, planPhases, useLiveLog } from '../liveLog';
import { ReadyDoor, needsEngine } from '../dependencies/ReadyDoor';
import {
  chooseKind,
  isStorageProblem,
  KIND_HELP,
  KIND_NAMES,
  plainProblem,
  sentence,
  type Kind,
} from './kinds';
import {
  FIT_HELP,
  FIT_LABEL,
  FIT_NO_ROOM,
  FIT_POOL_CONFIGURATION,
  FIT_SIZE,
  FIT_SIZE_HELP,
  FIT_SIZE_LABEL,
  FIT_UNKNOWN,
  fullText,
  overText,
  roomLine,
} from './fitWords';

const STEPS = ['Runners', 'Review', 'Registering', 'Done'] as const;

/** What each step does and what it does not touch (CRSP497 A; content.md Setup guidance words). */
export const ADD_RUNNERS_GUIDE = [
  'Choose the machine, the system and how many runners. Nothing changes yet.',
  'Check the runners that will be added, then say yes.',
  'crsp starts the runners on the machine and registers them with GitHub. Your code and workflows are not touched.',
] as const;
type OS = Schemas['OS'];

/** A machine takes runners of its own system, and Linux runners too when its
 * container engine runs Linux containers (Docker Desktop on WSL2; runners R5.47). */
export function machineSupports(m: Schemas['Machine'], os: OS): boolean {
  return (
    m.os === os || (os === 'linux' && m.os === 'windows' && m.container_os === 'linux')
  );
}

/** A Linux runner on a Windows machine runs in the container backend, which a machine allows by itself (R5.27). */
export function containerBackendAllowed(m: Schemas['Machine']): boolean {
  return m.backends.some((b) => b.name === 'docker' && b.usable && b.allowed);
}

export { sentence };

const NOT_ALLOWED =
  'The container backend is not allowed on this machine. Linux runners here need it.';
const NO_STEPS = 'Nothing would be added with these choices. Change them and try again.';

function crossesTo(m: Schemas['Machine'], os: OS): boolean {
  return m.os !== os && machineSupports(m, os);
}

const CRSP_RUNS_ON: Record<OS, string> = {
  linux: 'CRSP_RUNS_ON_LINUX',
  windows: 'CRSP_RUNS_ON_WINDOWS',
  macos: 'CRSP_RUNS_ON_MACOS',
};

/**
 * The labels a repository's workflows ask for on this system: the CRSP_RUNS_ON_* variable the pool wrote (it holds
 * the pool label too, such as crsp-home), else the labels of its policy, else the plain self-hosted label.
 */
export function defaultLabels(
  repo: Pick<Repository, 'variables' | 'policy'> | undefined,
  os: OS,
): string {
  const v = repo?.variables.find((x) => x.name === CRSP_RUNS_ON[os] && x.value);
  if (v?.value) {
    try {
      const list: unknown = JSON.parse(v.value);
      if (Array.isArray(list)) {
        const labels = list.filter((x): x is string => typeof x === 'string');
        if (labels.length > 0) return labels.join(', ');
      }
    } catch {
      // A value that is not a list falls through to the policy.
    }
  }
  const policy = repo?.policy.labels ?? [];
  return policy.length > 0 ? policy.join(', ') : 'self-hosted';
}

export function AddRunnersWizard() {
  const client = useClient();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const storedPlan = useRef(params.get('plan')).current;
  // Opened from the Needs step of Turn on the pool (CRSP506): Done goes back there, where the needs are read again.
  const askedReturn = params.get('return');
  const returnTo =
    askedReturn && /^\/(?:pool|setup)\/[A-Za-z0-9_./#?=&-]*$/.test(askedReturn)
      ? askedReturn
      : undefined;

  const [phase, setPhase] = useState<WizardPhase>('loading');
  const [step, setStep] = useState(1);
  const [machines, setMachines] = useState<Schemas['Machine'][]>([]);
  const [repos, setRepos] = useState<Repository[]>([]);
  const [os, setOs] = useState<OS>('linux');
  const [machineId, setMachineId] = useState('');
  const [count, setCountValue] = useState(1);
  // The count follows the recommendation until the person (or the address) sets it (CRSP813).
  const countSet = useRef(false);
  const setCount = (n: number) => {
    countSet.current = true;
    setCountValue(n);
  };
  // The room of the chosen machine, system and type; `key` says which of them it answers.
  const [fit, setFit] = useState<
    { key: string; answer: Schemas['RunnerFit'] } | undefined
  >(undefined);
  const [fitReads, setFitReads] = useState(0);
  // The size of each runner (OPS143 D5); medium until the person picks another.
  const [size, setSize] = useState<SizeName>(FIT_SIZE);
  // The kind the user picked; until then the D94(b) default stands. Keep dependencies is for a persistent runner.
  const [kindPick, setKindPick] = useState<Kind | undefined>(undefined);
  const [keepDeps, setKeepDeps] = useState(true);
  const [labels, setLabelsText] = useState('self-hosted');
  // Labels follow the repository's own variables until the user writes their own (finding 12).
  const [labelsEdited, setLabelsEdited] = useState(false);
  const setLabels = (v: string) => {
    setLabelsEdited(true);
    setLabelsText(v);
  };
  const [plan, setPlan] = useState<Plan | undefined>(undefined);
  const [problem, setProblem] = useState<string | undefined>(undefined);
  // The step that failed (index), and the reason a plan was refused, shown on step 1.
  const [failedAt, setFailedAt] = useState<number | undefined>(undefined);
  const [refusal, setRefusal] = useState<string | undefined>(undefined);
  const [stopping, setStopping] = useState(false);
  const [repairing, setRepairing] = useState(false);
  const [repairError, setRepairError] = useState<string | undefined>(undefined);
  const [stopError, setStopError] = useState<string | undefined>(undefined);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // The live run (UX-88): the terminal, the download line and the weighted bar read what the plan's steps do.
  const seenSteps = useRef(new Map<string, string>());
  const live = useLiveLog(planPhases(plan));
  const record = (p: Plan, where?: Schemas['Machine']) => {
    const side = where
      ? {
          name: where.name,
          role: where.is_controller ? ('controller' as const) : ('agent' as const),
          os: where.os,
        }
      : undefined;
    for (const n of planNotes(p, seenSteps.current, side)) live.say(n, planPhases(p));
  };

  const settle = (p: Plan, afterReload: boolean) => {
    setPlan(p);
    record(
      p,
      machines.find((m) => m.id === machineId),
    );
    setStopping(false);
    setStep(4);
    if (p.state === 'done') setPhase(afterReload ? 'done-after-reload' : 'done');
    else if (p.state === 'stopped') setPhase('stopped');
    else {
      setProblem(p.steps.find((s) => s.state === 'failed')?.error ?? 'A step failed.');
      setFailedAt(2);
      setPhase('failed');
    }
  };

  // The first read (machines, repositories, a stored plan) has the 30 s load deadline: past it the wizard shows its
  // failed state, and Try again reads again (CRSP657).
  const [reads, setReads] = useState(0);
  useEffect(() => {
    let on = true;
    const gone = new AbortController();
    void (async () => {
      try {
        const [m, r] = await withDeadline(
          (signal) =>
            Promise.all([
              unwrap(client.GET('/api/v1/machines', { signal })),
              allRepositories(client, { pool: 'on' }, signal),
            ]),
          gone.signal,
        );
        if (!on) return;
        setMachines(m.items);
        setRepos(r.items);
        // Coming back from "Get this machine ready" keeps the machine, system, type and count (DEP13).
        const kept = m.items.find((x) => x.id === params.get('machine'));
        // A need that names a system and no machine takes the first machine that runs that system (CRSP498).
        const askedOs = ['linux', 'windows', 'macos'].find((x) => x === params.get('os'));
        const first =
          kept ??
          (askedOs
            ? m.items.find((x) => machineSupports(x, askedOs as OS))
            : undefined) ??
          m.items.find((x) => machineSupports(x, 'linux')) ??
          m.items[0];
        if (first) {
          const keptOs = ['linux', 'windows', 'macos'].find(
            (x) => x === params.get('os'),
          );
          setOs(
            kept && keptOs
              ? (keptOs as OS)
              : !kept && keptOs && machineSupports(first, keptOs as OS)
                ? (keptOs as OS)
                : machineSupports(first, 'linux')
                  ? 'linux'
                  : first.os,
          );
          setMachineId(first.id);
          // A need from the repository page opens this wizard with its system, machine, count and labels as first
          // values; the user changes any of them (CRSP498).
          const askedLabels = params.get('labels')?.trim();
          if (askedLabels) {
            setLabelsText(askedLabels);
            setLabelsEdited(true);
          }
          const keptKind = params.get('kind');
          if (kept && (keptKind === 'persistent' || keptKind === 'ephemeral'))
            setKindPick(keptKind);
          const keptCount = Number(params.get('count'));
          if (kept && Number.isInteger(keptCount) && keptCount >= 1) {
            countSet.current = true;
            setCountValue(keptCount);
          }
        }
        if (storedPlan) {
          const p = await withDeadline(
            (signal) =>
              unwrap(
                client.GET('/api/v1/runner-plans/{planId}', {
                  params: { path: { planId: storedPlan } },
                  signal,
                }),
              ),
            gone.signal,
          );
          if (!on) return;
          if (p.state === 'applying') {
            setPlan(p);
            setStep(3);
            setPhase('paused');
          } else settle(p, true);
          return;
        }
        setStep(1);
        setPhase('first-run');
      } catch (e) {
        if (!on) return;
        setProblem(e instanceof Error ? e.message : 'The controller did not answer.');
        setFailedAt(0);
        setStep(4);
        setPhase('failed');
      }
    })();
    return () => {
      on = false;
      gone.abort();
    };
  }, [client, storedPlan, reads]);

  // No repository is asked for (D31): the server serves the pool, so the labels follow the repository it will
  // take, the first with the pool on, or the plain self-hosted label while none has it.
  const wanted = defaultLabels(repos[0], os);
  useEffect(() => {
    if (!labelsEdited) setLabelsText(wanted);
  }, [wanted, labelsEdited]);
  const supports = (m: Schemas['Machine']) => machineSupports(m, os);
  const picked = machines.find((m) => m.id === machineId);
  const choice = chooseKind(picked, os, repos, kindPick);
  // Read again when the machine, the system or the type changes, and after a refusal (runners R5.218).
  const fitKey = `${machineId}|${os}|${choice.kind}|${size}`;
  const fitAsked = picked !== undefined && supports(picked);
  useEffect(() => {
    if (!machineId || !fitAsked) {
      setFit(undefined);
      return;
    }
    let on = true;
    void unwrap(
      client.GET('/api/v1/machines/{machineId}/runner-fit', {
        params: {
          path: { machineId },
          query: { os, kind: choice.kind, size },
        },
      }),
    )
      .then((answer) => {
        if (!on) return;
        setFit({ key: fitKey, answer });
        if (!countSet.current)
          setCountValue(Math.max(1, answer.known ? (answer.recommended ?? 1) : 1));
      })
      .catch(() => {
        if (on) setFit(undefined);
      });
    return () => {
      on = false;
    };
  }, [client, fitKey, fitAsked, fitReads]);
  const answer = fit?.key === fitKey ? fit.answer : undefined;
  const room = answer?.known ? answer.fits_more : undefined;
  const overRoom = room !== undefined && count > room;
  const over =
    overRoom && room >= 1 && picked
      ? overText(picked.name, room, answer?.size ?? size, count)
      : undefined;
  const labelList = labels
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean);

  const toReview = async () => {
    const e: Record<string, string> = {};
    if (!machineId || !machines.some((m) => m.id === machineId && supports(m)))
      e.machine = 'Pick a machine that runs this system.';
    if (count < 1) e.count = 'Add at least 1 runner.';
    if (over) e.count = over;
    setErrors(e);
    setRefusal(undefined);
    if (Object.keys(e).length) return;
    if (containerOff) {
      setRefusal(NOT_ALLOWED);
      return;
    }
    setStep(2);
    setPhase('planning');
    try {
      const p = await unwrap(
        client.POST('/api/v1/runner-plans', {
          body: {
            os,
            kind: choice.kind,
            machine_id: machineId,
            count,
            size,
            labels: labelList,
            ...(choice.kind === 'persistent' ? { keep_dependencies: keepDeps } : {}),
          },
        }),
      );
      if (p.steps.length === 0) {
        // Review never lists nothing: with no step there is nothing to review.
        setRefusal(NO_STEPS);
        setStep(1);
        setPhase('first-run');
        return;
      }
      setPlan(p);
      setPhase('ready-to-review');
    } catch (err) {
      // A refusal of the controller is shown on step 1 with its reason; the user changes the choices there.
      setRefusal(sentence(errorText(err)));
      setStep(1);
      setPhase('first-run');
      // The room may have changed since it was read: read it again (runners_do_not_fit).
      setFitReads((n) => n + 1);
    }
  };

  const { mounted, sleep } = useMounted();
  const apply = async (target?: Plan) => {
    const toApply = target ?? plan;
    if (!toApply) return;
    setStep(3);
    setPhase('running');
    try {
      let p = await unwrap(
        client.POST('/api/v1/runner-plans/{planId}/apply', {
          params: { path: { planId: toApply.id } },
          body: { approved_steps: needsYes(toApply) },
        }),
      );
      const next = new URLSearchParams(params);
      next.set('plan', p.id);
      setParams(next, { replace: true });
      setPlan(p);
      record(p, picked);
      while (p.state === 'applying' || p.state === 'planned') {
        if (!(await sleep(TIMING.planPollMs))) {
          return;
        }
        p = await unwrap(
          client.GET('/api/v1/runner-plans/{planId}', {
            params: { path: { planId: p.id } },
          }),
        );
        if (!mounted.current) {
          return;
        }
        setPlan(p);
        record(p, picked);
      }
      settle(p, false);
    } catch (err) {
      setProblem(err instanceof Error ? err.message : 'Could not register the runners.');
      setFailedAt(2);
      setStep(4);
      setPhase('failed');
    }
  };

  // Stop (web-console 11, UX-30): the step that runs finishes, no later step starts, and the wizard ends
  // at Done saying what was done and what is left. The plan's own state tells when it has ended.
  const stop = async () => {
    if (!plan) return;
    setStopping(true);
    setStopError(undefined);
    try {
      await unwrap(
        client.POST('/api/v1/runner-plans/{planId}/stop', {
          params: { path: { planId: plan.id } },
        }),
      );
    } catch (e) {
      // 409: the plan has already ended; the next read shows how.
      if (!(e instanceof ApiError && e.status === 409)) {
        setStopError(errorText(e));
        setStopping(false);
      }
    }
  };

  // Repair and try again (CRSP635): the failed runner records of this add are removed with the existing remove
  // call, then the same request is planned and applied again. The repair itself is the add: crsp gives the
  // storage back to its user and sets aside what is damaged, so no step is left to the owner.
  const repair = async () => {
    if (!plan) return;
    setRepairing(true);
    setRepairError(undefined);
    try {
      const names = new Set(
        plan.steps.flatMap((s) => {
          const m = /runner (\S+) was added but is failed/.exec(s.error ?? '');
          return m?.[1] ? [m[1]] : [];
        }),
      );
      const list = await unwrap(
        client.GET('/api/v1/runners', { params: { query: { machine_id: machineId } } }),
      );
      for (const r of list.items) {
        if (!names.has(r.name) && r.state !== 'failed') continue;
        await unwrap(
          client.DELETE('/api/v1/runners/{runnerId}', {
            params: { path: { runnerId: r.id }, query: { confirm: true } },
          }),
        );
      }
      const p = await unwrap(
        client.POST('/api/v1/runner-plans', {
          body: {
            os,
            kind: choice.kind,
            machine_id: machineId,
            count,
            size,
            labels: labelList,
            ...(choice.kind === 'persistent' ? { keep_dependencies: keepDeps } : {}),
          },
        }),
      );
      setProblem(undefined);
      setFailedAt(undefined);
      setPlan(p);
      await apply(p);
    } catch (err) {
      setRepairError(plainProblem(errorText(err), picked?.name).what);
    } finally {
      setRepairing(false);
    }
  };

  // Try again never sends the same request: the user goes back to step 1 with the reason, to change a choice.
  const tryAgain = () => {
    // The first read failed (nothing was sent): read again, with the reading state.
    if (failedAt === 0 && !plan) {
      setProblem(undefined);
      setFailedAt(undefined);
      setStep(1);
      setPhase('loading');
      setReads((n) => n + 1);
      return;
    }
    const why = problem;
    startAgain();
    if (why) setRefusal(plainProblem(why, picked?.name).what);
  };

  const startAgain = () => {
    seenSteps.current.clear();
    live.clear();
    setParams(new URLSearchParams(), { replace: true });
    setPlan(undefined);
    setProblem(undefined);
    setFailedAt(undefined);
    setRefusal(undefined);
    setStep(1);
    setPhase('first-run');
  };

  const containerRunner = picked !== undefined && crossesTo(picked, os);
  const containerOff = picked !== undefined && choice.none;
  const ephemeral = choice.kind === 'ephemeral';
  const backendReason =
    picked !== undefined &&
    Object.values(choice.reasons).some((r) => r?.includes('container backend'));

  const prog = plan ? planProgress(plan) : { done: 0, total: 0 };

  let body;
  if (step <= 1) {
    body = (
      <Stack>
        {machines.length === 0 ? (
          <Message
            tone="needs-you"
            action={<LinkButton to="/pool/machines/add">Add a machine</LinkButton>}
          >
            Add a machine first. Runners live on a machine.
          </Message>
        ) : null}
        <ChoiceField
          label="System"
          value={os}
          onChange={(v) => {
            setOs(v as OS);
            const m = machines.find((x) => machineSupports(x, v as OS));
            setMachineId(m?.id ?? '');
          }}
          choices={[
            { value: 'linux', label: 'Linux' },
            { value: 'windows', label: 'Windows' },
            { value: 'macos', label: 'macOS' },
          ]}
        />
        <ChoiceField
          label="Machine"
          value={machineId}
          error={errors.machine}
          onChange={setMachineId}
          choices={machines.map((m) => ({
            value: m.id,
            label: m.name,
            ...(supports(m)
              ? {}
              : { disabledReason: `This machine runs ${m.os}, not ${os}.` }),
          }))}
        />
        {picked && (ephemeral || containerRunner) && needsEngine(picked, os) ? (
          <ReadyDoor
            machine={picked}
            os={os}
            kind={choice.kind}
            back={`/pool/runners/add?${new URLSearchParams({ machine: picked.id, os, kind: choice.kind, count: String(count) }).toString()}`}
          />
        ) : null}
        {picked && containerOff ? (
          <Message
            tone="needs-you"
            action={
              <LinkButton to={`/pool/machines/${picked.id}`}>
                Allow it on the machine
              </LinkButton>
            }
          >
            {NOT_ALLOWED}
          </Message>
        ) : null}
        {refusal ? <Message tone="problem">{refusal}</Message> : null}
        <ChoiceField
          label="Type"
          value={choice.kind}
          onChange={(v) => setKindPick(v as Kind)}
          choices={(['persistent', 'ephemeral'] as const).map((k) => ({
            value: k,
            label: KIND_NAMES[k],
            description: KIND_HELP[k],
            ...(choice.reasons[k] ? { disabledReason: choice.reasons[k] } : {}),
          }))}
        />
        {choice.line ? <Text tone="muted">{choice.line}</Text> : null}
        {picked && backendReason && !containerOff ? (
          <Message
            tone="note"
            action={
              <LinkButton to={`/pool/machines/${picked.id}`}>
                Allow it on the machine
              </LinkButton>
            }
          >
            The container backend decides which runner types this machine offers.
          </Message>
        ) : null}
        {containerRunner && !containerOff && !ephemeral ? (
          <Message tone="note">
            Linux runners on this Windows machine run in containers, through Docker. The
            container backend must be allowed on the machine.
          </Message>
        ) : null}
        <ChoiceField
          label={FIT_SIZE_LABEL}
          help={FIT_SIZE_HELP}
          value={size}
          onChange={(v) => setSize(v as SizeName)}
          choices={(['small', 'medium', 'large'] as const).map((k) => ({
            value: k,
            label: SIZE_WORD[k],
          }))}
        />
        <NumberField
          label={FIT_LABEL[choice.kind]}
          help={FIT_HELP[choice.kind]}
          value={count}
          min={1}
          max={room !== undefined && room >= 1 ? room : 32}
          disabled={room === 0}
          onChange={setCount}
          {...(errors.count || over ? { error: errors.count ?? over } : {})}
        />
        {answer && picked ? (
          answer.known ? (
            (answer.fits_more ?? 0) >= 1 ? (
              <Text tone="muted">{roomLine(picked.name, answer)}</Text>
            ) : (
              <Message
                tone="note"
                action={
                  <LinkButton to="/pool/configuration">
                    {FIT_POOL_CONFIGURATION}
                  </LinkButton>
                }
              >
                {fullText(picked.name, answer)}
              </Message>
            )
          ) : (
            <Text tone="muted">{FIT_UNKNOWN}</Text>
          )
        ) : null}
        {ephemeral ? null : (
          <CheckRow
            label="Keep downloaded dependencies"
            checked={keepDeps}
            onChange={setKeepDeps}
            help="Temporary files of each job are always removed."
          />
        )}
        <TextField
          label="Labels"
          help="Separate labels with commas."
          value={labels}
          onChange={setLabels}
          width="full"
        />
        <Text tone="muted">Runners serve every repository that uses the pool.</Text>
      </Stack>
    );
  } else if (step === 2) {
    body = (
      <Stack>
        <Text>
          {ephemeral
            ? `Up to ${count} ephemeral ${count === 1 ? 'runner' : 'runners'} at once`
            : `${count} persistent ${count === 1 ? 'runner' : 'runners'}`}{' '}
          on {picked?.name ?? 'the machine'}.{' '}
          {ephemeral
            ? 'Each job gets a fresh container.'
            : keepDeps
              ? 'Downloaded dependencies are kept between jobs. Temporary files of each job are always removed.'
              : 'Downloaded dependencies are removed after each job too. Temporary files of each job are always removed.'}{' '}
          These steps run:
        </Text>
        <BulletList items={(plan?.steps ?? []).map((s) => s.text)} />
        {picked ? <ReadyMadeLine arch={picked.arch} /> : null}
      </Stack>
    );
  } else if (step === 3) {
    body = (
      <Stack>
        {phase === 'paused' ? (
          <Message tone="needs-you">
            Paused. The page closed while runners were registering. Start again to plan
            what is left.
          </Message>
        ) : null}
        {stopError ? <Message tone="problem">Could not stop. {stopError}</Message> : null}
        {picked ? (
          <PullingStep
            machineId={picked.id}
            machineName={picked.name}
            active={phase === 'running'}
          />
        ) : null}
        <Facts
          items={(plan?.steps ?? []).map((s) => ({ name: s.text, value: s.state }))}
        />
      </Stack>
    );
  } else {
    const done = plan?.steps.filter((s) => s.state === 'done') ?? [];
    const failed = plan?.steps.filter((s) => s.state === 'failed') ?? [];
    const left =
      plan?.steps.filter((s) => s.state !== 'done' && s.state !== 'failed') ?? [];
    body = (
      <Stack>
        {phase === 'failed' ? (
          <Message
            tone="problem"
            action={
              isStorageProblem(problem) ? (
                <Button
                  onPress={() => void repair()}
                  busy={repairing}
                  busyLabel="Repairing"
                >
                  Repair and try again
                </Button>
              ) : undefined
            }
          >
            {failed.length} failed, {done.length} done.{' '}
            {plainProblem(problem, picked?.name).what}{' '}
            {plainProblem(problem, picked?.name).next}
          </Message>
        ) : null}
        {repairError ? (
          <Message tone="problem">Could not repair. {repairError}</Message>
        ) : null}
        {phase === 'stopped' ? (
          <Message tone="note">
            Stopped. {done.length} steps were done and {left.length} are left.
          </Message>
        ) : null}
        {phase === 'done' || phase === 'done-after-reload'
          ? done
              .filter((s) => s.error)
              .map((s) => (
                <Message key={s.id} tone="note">
                  {s.error}
                </Message>
              ))
          : null}
        {phase === 'done' || phase === 'done-after-reload' ? (
          <Message tone="done">
            {done.length} {done.length === 1 ? 'step' : 'steps'} done. The runners are
            added.
          </Message>
        ) : null}
        <Facts
          items={[
            ...done.map((s) => ({ name: s.text, value: 'done' })),
            ...failed.map((s) => ({
              name: s.text,
              value: `failed: ${plainProblem(s.error ?? 'no reason given', picked?.name).what}`,
            })),
            ...left.map((s) => ({ name: s.text, value: 'left' })),
            ...(plan ? [] : [{ name: 'Runners added', value: '0' }]),
          ]}
        />
      </Stack>
    );
  }

  return (
    <Wizard
      name="Add runners"
      steps={STEPS}
      current={step - 1}
      guide={ADD_RUNNERS_GUIDE[step - 1]}
      firstStep={0}
      phase={phase}
      reading="Reading machines"
      live={live.events}
      progress={
        phase === 'running'
          ? {
              text: `Registering ${Math.min(prog.done + 1, Math.max(prog.total, 1))} of ${prog.total}${prog.current ? `: ${prog.current}` : ''}`,
              value: prog.done,
              max: Math.max(prog.total, 1),
            }
          : undefined
      }
      canStop={phase === 'running' && Boolean(plan)}
      stopping={stopping}
      onStop={() => void stop()}
      onBack={() => {
        setStep(1);
        setPhase('first-run');
      }}
      onStep={(i) => {
        if (i === 0) {
          setStep(1);
          setPhase('first-run');
        }
      }}
      primary={
        step <= 1
          ? {
              label: 'Next',
              onPress: () => void toReview(),
              disabled: machines.length === 0 || containerOff || overRoom,
              reason:
                machines.length === 0
                  ? 'Add a machine first.'
                  : containerOff
                    ? NOT_ALLOWED
                    : (over ?? FIT_NO_ROOM),
            }
          : {
              label: ephemeral
                ? `Allow ${count} ephemeral ${count === 1 ? 'runner' : 'runners'}`
                : `Add ${count} ${count === 1 ? 'runner' : 'runners'}`,
              busyLabel: 'Registering',
              onPress: () => void apply(),
            }
      }
      review={step === 2}
      onStartAgain={startAgain}
      onTryAgain={tryAgain}
      failedAt={failedAt}
      donePrimary={
        returnTo
          ? { label: 'Back to Turn on the pool', onPress: () => void navigate(returnTo) }
          : { label: 'Open Runners', onPress: () => void navigate('/pool/runners') }
      }
    >
      <Section
        title={
          step <= 1
            ? 'Runners to add'
            : step === 2
              ? 'Review'
              : step === 3
                ? 'Registering'
                : 'Result'
        }
      >
        {body}
      </Section>
    </Wizard>
  );
}

export function AddRunnersPage() {
  return (
    <Page>
      <PageHeader title="Add runners" />
      <AddRunnersWizard />
    </Page>
  );
}
