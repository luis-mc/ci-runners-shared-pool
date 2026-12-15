// The "Add runners" wizard (web-console 4.5, R5.23, R5.19): Runners, Review, Registering,
// Done. Only machines whose system matches the chosen one can be picked; the others are greyed with the reason
// (UX-38). The stored plan id is in the address (?plan=).
// LOOK368 (D88, D89): no Type question. Add runners is only for kept Windows and macOS runners: Linux jobs need no
// runners (a fresh container each time), so Linux is greyed with its reason. Each system shows its one plain line, and
// a kept runner has one size (the only size picked at add time, RES23 Q2).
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
} from '@snap/ui';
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
import { CLOUD_WORDS } from '../machines/AddMachine';
import {
  awsGet,
  awsPost,
  perHour,
  type AwsCatalog,
  type AwsLaunch,
  type AwsOverflow,
} from '../setup/awsApi';
import { POOL_PATH } from '../crsp/common/paths';
import { PullingStep, ReadyMadeLine } from '../registry/PullingStep';
import { planNotes, planPhases, useLiveLog } from '../liveLog';
import {
  isStorageProblem,
  plainProblem,
  sentence,
  type Kind,
} from './kinds';
import { HOW_LINE, MODEL_WORDS, SIZE_WORD, type SizeName } from '../runnermodel/words';
import {
  FIT_HELP,
  FIT_LABEL,
  FIT_UNKNOWN,
  fullText,
  overText,
  roomLine,
  type FIT_FREES,
  type FIT_SHORT,
} from './fitWords';

/** The answer of GET /api/v1/machines/{machineId}/runner-fit (CRSP812; LOOK365). */
interface RunnerFit {
  need: { cpus: number; memory_gib: number; disk_gib?: number };
  capacity_cpus: number;
  capacity_memory_gib: number;
  fits_more: number;
  recommended: { count: number; reason: string; reason_code: string };
  basis: 'measured' | 'measuring' | 'unknown';
  known: boolean;
  short?: keyof typeof FIT_SHORT;
  frees?: (keyof typeof FIT_FREES)[];
}
/** LOOK368: the sizes a kept runner can have; the first value is medium (RES23 Q2). */
const SIZES: readonly SizeName[] = ['small', 'medium', 'large'];

const SYSTEM_LABEL: Record<OS, string> = { linux: 'Linux', windows: 'Windows', macos: 'macOS' };
/** LOOK383 (D674): Machine, then System, then Size and count; the shared wizard shows them as steps of their own. */
const STEPS = ['Machine', 'System', 'Size and count', 'Review', 'Registering', 'Done'] as const;
const PICK_GUIDE = [
  'Choose the machine the runners go on. Nothing changes yet.',
  'Choose the system of the runners. Only what this machine runs can be picked. Nothing changes yet.',
  'Choose the size and how many kept runners. Nothing changes yet.',
] as const;
const PICK_TITLE = ['Machine', 'System', 'Size and count'] as const;

/** What each step does and what it does not touch (CRSP497 A; content.md Setup guidance words). */
export const ADD_RUNNERS_GUIDE = [
  'Choose the machine, then its system, the size and how many kept runners. Nothing changes yet.',
  'Check the runners that will be added, then say yes.',
  'crsp starts the runners on the machine and registers them with GitHub. Your code and workflows are not touched.',
] as const;
type OS = Schemas['OS'];
/** LOOK382 (D672): the Machine pick is AWS (a cloud machine) or one of the machines in the pool. */
const AWS_PICK = 'aws';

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
  // LOOK383 (D674): which of Machine, System, Size and count shows while step is 1.
  const [pick, setPick] = useState(0);
  const [machines, setMachines] = useState<Schemas['Machine'][]>([]);
  const [repos, setRepos] = useState<Repository[]>([]);
  const [os, setOs] = useState<OS>('linux');
  const [machineId, setMachineId] = useState('');
  const [count, setCountValue] = useState(1);
  // The count follows the recommendation until the user (or the address) sets it.
  const countSet = useRef(false);
  const setCount = (n: number) => {
    countSet.current = true;
    setCountValue(n);
  };
  const [fit, setFit] = useState<RunnerFit | undefined>(undefined);
  // LOOK368 (D88): no Type question; every runner added here is kept (Windows, macOS) and has one size.
  const [size, setSize] = useState<SizeName>('medium');
  const [linuxAsked, setLinuxAsked] = useState(false);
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
  // LOOK382: AWS as a place for runners; the connection, the catalog and the instance type each size maps to.
  const [catalog, setCatalog] = useState<AwsCatalog | undefined>(undefined);
  const [overflow, setOverflow] = useState<AwsOverflow | undefined>(undefined);
  const [launched, setLaunched] = useState<AwsLaunch | undefined>(undefined);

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
        // An older controller has no AWS answer: AWS is then drawn disabled with its reason.
        const cat = await awsGet<AwsCatalog>(client, '/api/v1/aws/catalog').catch(() => undefined);
        const ov = await awsGet<AwsOverflow>(client, '/api/v1/aws/overflow').catch(() => undefined);
        if (!on) return;
        setCatalog(cat);
        setOverflow(ov);
        // Coming back from "Get this machine ready" keeps the machine, system, type and count (DEP13).
        const kept = m.items.find((x) => x.id === params.get('machine'));
        // A need that names a system and no machine takes the first machine that runs that system (CRSP498).
        const askedOs = ['linux', 'windows', 'macos'].find((x) => x === params.get('os'));
        // LOOK368 (D89): Linux needs no runners; a Linux ask opens on the first kept system a machine runs.
        if (askedOs === 'linux') setLinuxAsked(true);
        const keptOs = (o: string | undefined) => (o === 'windows' || o === 'macos' ? o : undefined);
        // LOOK383 (D674): no machine is preselected; only a machine or system the address asks for is taken.
        const first =
          kept ??
          (keptOs(askedOs)
            ? m.items.find((x) => machineSupports(x, askedOs as OS))
            : undefined);
        {
          const kos = keptOs(askedOs);
          if (first) {
            setOs(kos && machineSupports(first, kos) ? kos : first.os === 'linux' ? 'windows' : first.os);
            setMachineId(first.id);
          }
          // A need from the repository page opens this wizard with its system, machine, count and labels as first
          // values; the user changes any of them (CRSP498).
          const askedLabels = params.get('labels')?.trim();
          if (askedLabels) {
            setLabelsText(askedLabels);
            setLabelsEdited(true);
          }
          const keptSize = params.get('size');
          if (keptSize === 'small' || keptSize === 'medium' || keptSize === 'large')
            setSize(keptSize);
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
        // LOOK392: a machine the address names fills the Machine step, so the wizard starts at the next step: System
        // when the machine runs both kept systems, else Size and count. A Linux-only machine opens System, which
        // says in one message that it needs no runners.
        if (kept) {
          const own = (['windows', 'macos'] as const).filter((o) => machineSupports(kept, o));
          setPick(own.length === 1 ? 2 : 1);
        }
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
  const onAws = machineId === AWS_PICK;
  const picked = machines.find((m) => m.id === machineId);
  const awsReady = Boolean(catalog?.connected && overflow);
  // The instance type this size maps to (Pool configuration > Cloud connectors, AWS overflow) and its price.
  const awsType = catalog?.types.find((t) => t.id === overflow?.settings.types[size]);
  const choice: { kind: Kind; none: boolean } = { kind: 'persistent', none: false };
  // The room of the machine for this system, type and size, read again when one of them changes (LOOK365).
  useEffect(() => {
    if (!machineId || !picked || !supports(picked)) {
      setFit(undefined);
      return;
    }
    let on = true;
    // The path is not in the contract types yet (CRSP812), so the call is made through an untyped view of the client.
    const ask = client as unknown as { GET: (path: string, init: unknown) => never };
    void unwrap<RunnerFit>(
      ask.GET('/api/v1/machines/{machineId}/runner-fit', {
        params: {
          path: { machineId },
          query: { os, kind: choice.kind, size },
        },
      }),
    )
      .then((f) => {
        if (!on) return;
        setFit(f);
        if (!countSet.current)
          setCountValue(Math.max(1, f.known ? f.recommended.count : 1));
      })
      .catch(() => on && setFit(undefined));
    return () => {
      on = false;
    };
  }, [client, machineId, os, choice.kind, size, picked?.id]);
  const room = fit?.known ? fit.fits_more : undefined;
  const overRoom = room !== undefined && count > room;
  const overText_ =
    overRoom && room >= 1 && picked
      ? overText(picked.name, room, size, count)
      : undefined;
  const labelList = labels
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean);

  const toReview = async () => {
    const e: Record<string, string> = {};
    if (onAws) {
      if (!awsReady) e.machine = CLOUD_WORDS.notConnected;
    } else if (!machineId || !machines.some((m) => m.id === machineId && supports(m)))
      e.machine = 'Pick a machine that runs this system.';
    if (count < 1) e.count = 'Add at least 1 runner.';
    if (overText_) e.count = overText_;
    setErrors(e);
    setRefusal(undefined);
    if (Object.keys(e).length) return;
    if (containerOff) {
      setRefusal(NOT_ALLOWED);
      return;
    }
    if (onAws) {
      // A cloud runner has no plan to read: Review says what starts and what it costs.
      setStep(2);
      setPhase('ready-to-review');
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
    }
  };

  const { mounted, sleep } = useMounted();
  const apply = async (target?: Plan) => {
    if (onAws && !target) {
      setStep(3);
      setPhase('running');
      try {
        const made = await awsPost<AwsLaunch>(client, '/api/v1/aws/machines', {
          region: catalog?.default_region ?? '',
          image: catalog?.images.find((i) => i.os === os && i.arch === 'x64')?.id ?? '',
          type: awsType?.id ?? '',
          count,
        });
        setLaunched(made);
        setStep(4);
        setPhase('done');
      } catch (err) {
        setProblem(err instanceof Error ? err.message : 'Could not start the cloud runners.');
        setFailedAt(2);
        setStep(4);
        setPhase('failed');
      }
      return;
    }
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
    if (why) {
      setRefusal(plainProblem(why, picked?.name).what);
      setPick(2);
    }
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
    setPick(0);
    setPhase('first-run');
  };

  const containerOff = picked !== undefined && choice.none;
  // LOOK392: a machine with no kept system (Linux only) is never taken past the Machine step.
  const linuxOnlyPicked =
    !onAws &&
    picked !== undefined &&
    !(['windows', 'macos'] as const).some((o) => machineSupports(picked, o));
  const linuxOnlyMachines = machines.filter(
    (m) => !(['windows', 'macos'] as const).some((o) => machineSupports(m, o)),
  );
  // The machine already chosen, shown as a fact with Change on the later steps.
  const chosenMachine = (
    <Stack>
      <Facts items={[{ name: 'Machine', value: onAws ? 'AWS' : (picked?.name ?? '') }]} />
      <Button onPress={() => setPick(0)}>{MODEL_WORDS.changeMachine}</Button>
    </Stack>
  );

  const prog = plan ? planProgress(plan) : { done: 0, total: 0 };

  let body;
  if (step <= 1 && pick > 0 && linuxOnlyPicked && picked) {
    body = (
      <Stack>
        {chosenMachine}
        <Message
          tone="note"
          action={<LinkButton to={`/pool/machines/${picked.id}`}>{MODEL_WORDS.openMachine}</LinkButton>}
        >
          {MODEL_WORDS.linuxOnlyMachine}
        </Message>
      </Stack>
    );
  } else if (step <= 1 && pick === 0) {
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
          label="Machine"
          value={machineId}
          error={errors.machine}
          onChange={(v) => {
            setMachineId(v);
            if (v === AWS_PICK) setOs('windows');
            else {
              const m = machines.find((x) => x.id === v);
              const own = (['windows', 'macos', 'linux'] as const).find(
                (o) => m && machineSupports(m, o),
              );
              if (own) setOs(own);
            }
          }}
          choices={[
            // LOOK384 (D678): a machine with no kept system (Linux only) is greyed with its reason, so the
            // System step is never a dead end; one that also runs Linux containers says Linux jobs run there.
            ...machines.map((m) => {
              const kept = (['windows', 'macos'] as const).filter((o) => machineSupports(m, o));
              const linux = machineSupports(m, 'linux');
              return {
                value: m.id,
                label: m.name,
                description: [
                  ...kept.map((o) => SYSTEM_LABEL[o]),
                  ...(linux && kept.length > 0 ? [MODEL_WORDS.linuxJobsToo] : []),
                  ...(kept.length === 0 ? [SYSTEM_LABEL[m.os]] : []),
                ].join(', '),
                ...(kept.length === 0 ? { disabledReason: MODEL_WORDS.linuxOnlyMachine } : {}),
              };
            }),
            {
              value: AWS_PICK,
              label: 'AWS',
              description: 'Cloud machines in your AWS account',
              ...(awsReady
                ? {}
                : {
                    disabledReason: `${CLOUD_WORDS.notConnected} Setup > Pool > Cloud connectors.`,
                  }),
            },
          ]}
        />
        {linuxOnlyMachines.map((m) => (
          <LinkButton key={m.id} to={`/pool/machines/${m.id}`}>
            {MODEL_WORDS.openNamed(m.name)}
          </LinkButton>
        ))}
      </Stack>
    );
  } else if (step <= 1 && pick === 1) {
    body = (
      <Stack>
        {chosenMachine}
        {linuxAsked ? (
          <Message
            tone="note"
            action={<LinkButton to="/pool/machines">Open Machines</LinkButton>}
          >
            {`${MODEL_WORDS.linuxNoRunners} ${MODEL_WORDS.keptOnly}`}
          </Message>
        ) : null}
        {machineId ? (
          <ChoiceField
            label="System"
            value={os}
            onChange={(v) => setOs(v as OS)}
            choices={[
              ...(onAws ? [{ value: 'linux', label: 'Linux' }] : []),
              ...(onAws || (picked && machineSupports(picked, 'windows'))
                ? [{ value: 'windows', label: 'Windows', description: HOW_LINE.windows }]
                : []),
              ...(onAws || (picked && machineSupports(picked, 'macos'))
                ? [
                    {
                      value: 'macos',
                      label: 'macOS',
                      description: HOW_LINE.macos,
                      ...(onAws ? { disabledReason: CLOUD_WORDS.noMac } : {}),
                    },
                  ]
                : []),
            ]}
          />
        ) : null}
        {!onAws && picked && machineSupports(picked, 'linux') ? (
          <Text tone="muted">{MODEL_WORDS.linuxAlsoHere}</Text>
        ) : null}
      </Stack>
    );
  } else if (step <= 1) {
    body = (
      <Stack>
        {chosenMachine}
        {refusal ? <Message tone="problem">{refusal}</Message> : null}
        <ChoiceField
          label={MODEL_WORDS.sizeName}
          help={MODEL_WORDS.sizeHelp}
          value={size}
          onChange={(v) => setSize(v as SizeName)}
          choices={SIZES.map((x) => ({ value: x, label: SIZE_WORD[x] }))}
        />
        {onAws && awsType ? (
          <Text tone="muted">
            {`${SIZE_WORD[size]} runs on ${awsType.id}: ${awsType.cpus} CPUs, ${awsType.gb} GB, ${perHour(awsType.usd_per_hour)} each.`}
          </Text>
        ) : null}
        <NumberField
          label={FIT_LABEL}
          help={FIT_HELP}
          value={count}
          min={1}
          max={room !== undefined && room >= 1 ? room : 32}
          disabled={room === 0}
          onChange={setCount}
          {...(errors.count || overText_ ? { error: errors.count ?? overText_ } : {})}
        />
        {fit && picked ? (
          fit.known ? (
            fit.fits_more >= 1 ? (
              <Text tone="muted">
                {roomLine(
                  fit.fits_more,
                  size,
                  picked.name,
                  fit.need,
                  fit.recommended,
                  fit.basis === 'measuring',
                )}
              </Text>
            ) : (
              <Message
                tone="note"
                action={<LinkButton to={POOL_PATH}>Pool</LinkButton>}
              >
                {fullText(picked.name, size, fit.short ?? 'memory', fit.frees ?? [])}
              </Message>
            )
          ) : (
            <Text tone="muted">{FIT_UNKNOWN}</Text>
          )
        ) : null}
        <CheckRow
          label="Keep downloaded dependencies"
          checked={keepDeps}
          onChange={setKeepDeps}
          help="Temporary files of each job are always removed."
        />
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
  } else if (step === 2 && onAws) {
    body = (
      <Stack>
        <Facts
          items={[
            { name: 'Machine', value: 'AWS' },
            { name: 'System', value: SYSTEM_LABEL[os] },
            { name: 'Size', value: SIZE_WORD[size] },
            { name: 'Instance', value: awsType ? `${count} x ${awsType.id} in ${catalog?.default_region ?? ''}` : '' },
            { name: CLOUD_WORDS.review, value: awsType ? perHour(awsType.usd_per_hour * count) : '' },
          ]}
        />
        <Text>{CLOUD_WORDS.reviewNext}</Text>
      </Stack>
    );
  } else if (step === 2) {
    body = (
      <Stack>
        <Text>
          {`${count} kept ${os === 'macos' ? 'macOS' : 'Windows'} ${count === 1 ? 'runner' : 'runners'}, size ${size},`}{' '}
          on {picked?.name ?? 'the machine'}.{' '}
          {keepDeps
            ? 'Downloaded dependencies are kept between jobs. Temporary files of each job are always removed.'
            : 'Downloaded dependencies are removed after each job too. Temporary files of each job are always removed.'}{' '}
          These steps run:
        </Text>
        <BulletList items={(plan?.steps ?? []).map((s) => s.text)} />
        {picked ? <ReadyMadeLine arch={picked.arch} /> : null}
      </Stack>
    );
  } else if (step === 3 && onAws) {
    body = <Text>{CLOUD_WORDS.making}</Text>;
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
  } else if (onAws && launched && phase === 'done') {
    body = (
      <Stack>
        <Message tone="done">
          {`${launched.count} cloud ${launched.count === 1 ? 'runner' : 'runners'} starting in AWS.`}
        </Message>
        <Facts
          items={[
            { name: 'Name', value: launched.names.join(', ') },
            { name: 'Instance', value: `${launched.count} x ${launched.instance_type} in ${launched.region}` },
            { name: CLOUD_WORDS.cost, value: perHour(launched.usd_per_hour) },
          ]}
        />
        <Message tone="note">{CLOUD_WORDS.terminate(launched.instance_ids)}</Message>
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
      current={step <= 1 ? pick : step + 1}
      guide={step <= 1 ? PICK_GUIDE[pick] : ADD_RUNNERS_GUIDE[step - 1] ?? ''}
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
        if (step <= 1 && pick > 0) {
          setPick(pick - 1);
          return;
        }
        setStep(1);
        setPick(2);
        setPhase('first-run');
      }}
      onStep={(i) => {
        if (i <= 2) {
          setStep(1);
          setPick(i);
          setPhase('first-run');
        }
      }}
      primary={
        step <= 1
          ? pick === 0
            ? {
                label: 'Next',
                onPress: () => setPick(1),
                disabled: !machineId || linuxOnlyPicked,
                reason:
                  machines.length === 0
                    ? 'Add a machine first.'
                    : linuxOnlyPicked
                      ? MODEL_WORDS.linuxOnlyMachine
                      : 'Pick a machine first.',
              }
            : pick === 1
              ? {
                  label: 'Next',
                  onPress: () => setPick(2),
                  disabled: !machineId || linuxOnlyPicked || (!onAws && os === 'linux'),
                  reason: !machineId
                    ? 'Pick a machine first.'
                    : linuxOnlyPicked
                      ? MODEL_WORDS.pickAnother
                      : MODEL_WORDS.linuxDisabled,
                }
              : {
                  label: 'Next',
                  onPress: () => void toReview(),
                  disabled:
                    (machines.length === 0 && !awsReady) ||
                    !machineId ||
                    linuxOnlyPicked ||
                    containerOff ||
                    overRoom,
                  // Every disabled case says why (UX rule: a disabled button says why).
                  reason:
                    machines.length === 0
                      ? 'Add a machine first.'
                      : !machineId
                        ? 'Pick a machine first.'
                        : linuxOnlyPicked
                          ? MODEL_WORDS.pickAnother
                          : containerOff
                            ? NOT_ALLOWED
                            : (overText_ ??
                              (size === 'small'
                                ? MODEL_WORDS.noRoomAtAll(picked?.name ?? 'this machine')
                                : MODEL_WORDS.noRoomFor(size, picked?.name ?? 'this machine'))),
                }
          : {
              label: onAws
                ? `Start ${count} cloud ${count === 1 ? 'runner' : 'runners'}`
                : `Add ${count} kept ${count === 1 ? 'runner' : 'runners'}`,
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
            ? (PICK_TITLE[pick] ?? '')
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
