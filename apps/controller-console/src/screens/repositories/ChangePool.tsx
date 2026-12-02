// The Turn on, Turn off and Repair wizard of Pool setup (CRSP340, the owner's pick of option 5). Review, the work, Done.
// Review names the repositories in plain groups; the work shows one card per repository and the Terminal with each
// step as a command and its result (UX-88). The raw steps stay in a fold. The route is
// /setup/pool/change?to=on|off|repair&repo=<id>; the plan id is kept in the address (?plan=) so a reload reads the outcome.
// Turn on and Repair end with the shared Needs step before Done (CRSP512 B): Done is not reached while a need of a
// repository waits for a fix, and the step says what is left (&at=done in the address once Done is reached).
import {
  BulletList,
  Card,
  CardGrid,
  Disclosure,
  Facts,
  Message,
  Page,
  Pane,
  Progress,
  Stack,
  Status,
  Text,
  Wizard,
  type StatusKind,
  type WizardPhase,
} from '@crsp/ui';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { TIMING } from '../../timing';
import { ApiError, errorText, unwrap, useClient } from '../../api/api';
import { useMounted } from '../../api/mounted';
import { planNotes, useLiveLog } from '../liveLog';
import { allRepositories, needsYes, type Plan, type Repository } from './plans';
import { RepositoryCheck, leftWords, type NeedsReport } from './check';
import {
  REVIEW_GUIDE,
  SAVE_GUIDE,
  planSummary,
  repositoriesWord,
  repositoryCounter,
  repositoryGrouping,
  repositoryPhases,
  repositoryState,
  stepsByRepository,
  stepsOfRepository,
  type RepositoryState,
} from './planSummary';
import { WhatNow } from './WhatNow';

/** What each step does and what it does not touch (CRSP497 A; content.md Setup guidance words). */
export const CHANGE_GUIDE: Record<Dir, { review: string; work: string }> = {
  on: { review: REVIEW_GUIDE, work: SAVE_GUIDE },
  off: {
    review: REVIEW_GUIDE,
    work: 'crsp turns the pool off in each repository, one at a time. Jobs that run now finish first.',
  },
  repair: { review: REVIEW_GUIDE, work: SAVE_GUIDE },
};

export type Dir = 'on' | 'off' | 'repair';

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const repos = (n: number) => count(n, 'repository', 'repositories');

/** Throw what a failed request left, as an Error. */
const raise = (e: unknown): never => {
  throw e instanceof Error ? e : new Error(errorText(e));
};

const KIND: Record<RepositoryState, StatusKind> = {
  waiting: 'waiting',
  working: 'running',
  done: 'ok',
  failed: 'failed',
};

/** One repository's state in the work: waiting, working, done or failed (the shared plan words, CRSP497). */
export function repoState(
  plan: Plan | undefined,
  r: Pick<Repository, 'id' | 'full_name'>,
): { kind: StatusKind; word: string } {
  const s = repositoryState(plan, r).state;
  return { kind: KIND[s], word: s };
}

/** The guide under the steps at Needs (content.md, Repository check words). */
export const NEEDS_GUIDE =
  'What the jobs of each repository need, and whether your runners serve them. Fix what is not ready here.';

const WORDS: Record<Dir, { work: string; name: string; button: string }> = {
  on: { work: 'Turning on', name: 'Turn on the pool', button: 'Turn on' },
  off: { work: 'Turning off', name: 'Turn off the pool', button: 'Turn off' },
  repair: { work: 'Repairing', name: 'Repair the pool', button: 'Repair' },
};

function Review({ dir, list, plan }: { dir: Dir; list: Repository[]; plan?: Plan }) {
  const title =
    dir === 'on'
      ? 'These will start using the pool'
      : dir === 'off'
        ? 'These will stop using the pool'
        : 'These will be repaired';
  // CRSP497 A: the plain summary first, the technical steps folded and grouped by repository.
  return (
    <Stack>
      <Text>{planSummary(plan, list, dir).join(' ')}</Text>
      <Pane title={title} count={list.length}>
        <BulletList items={list.map((r) => r.full_name)} label={title} />
      </Pane>
      <Disclosure summary="Show the details">
        <Stack>
          {stepsByRepository(plan, list).map((g) => (
            <BulletList key={g.repository} items={g.steps} label={g.repository} />
          ))}
        </Stack>
      </Disclosure>
    </Stack>
  );
}

function Work({
  list,
  plan,
  verb,
}: {
  list: Repository[];
  plan: Plan | undefined;
  verb: string;
}) {
  // One full-width card per repository: a long name stays on one line, and the card grid's row gap clears the bar above.
  return (
    <CardGrid columns={1}>
      {list.map((r) => {
        const st = stepsOfRepository(plan, r);
        const done = st.filter((x) => x.state === 'done' || x.state === 'skipped').length;
        const s = repoState(plan, r);
        const now = repositoryState(plan, r).now;
        return (
          <Card key={r.id} title={r.full_name}>
            <Stack gap="tight">
              <Status kind={s.kind} word={s.word} />
              {now && s.word !== 'done' ? <Text tone="muted">{now}</Text> : null}
              <Progress
                label={`${verb} ${r.full_name}: ${done} of ${st.length} steps`}
                value={done}
                max={Math.max(st.length, 1)}
              />
            </Stack>
          </Card>
        );
      })}
    </CardGrid>
  );
}

export function ChangePoolWizard() {
  const client = useClient();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const raw = params.get('to');
  const dir: Dir = raw === 'off' || raw === 'repair' ? raw : 'on';
  const ids = params.getAll('repo').map(Number);
  const storedPlan = useRef(params.get('plan')).current;
  const { mounted, sleep } = useMounted();
  const word = WORDS[dir];
  // Turn on and Repair check what the jobs need before Done (CRSP512 B).
  const withNeeds = dir !== 'off';
  const DONE = withNeeds ? 3 : 2;
  const storedDone = useRef(params.get('at') === 'done').current;
  const [reports, setReports] = useState<Record<number, NeedsReport>>({});

  const [phase, setPhase] = useState<WizardPhase>('loading');
  const [step, setStep] = useState(0);
  const [list, setList] = useState<Repository[]>([]);
  const [plan, setPlan] = useState<Plan | undefined>(undefined);
  const [problem, setProblem] = useState<string | undefined>(undefined);
  const [stopping, setStopping] = useState(false);
  const seen = useRef(new Map<string, string>());
  const log = useLiveLog(repositoryPhases(list, word.work));
  const record = (p: Plan, repos: Repository[] = list) => {
    for (const n of planNotes(p, seen.current, undefined, repositoryGrouping(repos)))
      log.say(n, repositoryPhases(repos, word.work));
  };

  const settle = (p: Plan, afterReload: boolean, repos: Repository[] = list) => {
    setPlan(p);
    record(p, repos);
    setStopping(false);
    setStep(DONE);
    if (p.state === 'done' && withNeeds && !(afterReload && storedDone)) {
      // The work is done; Needs is a step the user acts on, and Done waits for its fixes.
      setStep(2);
      setPhase('ready-to-review');
    } else if (p.state === 'done') setPhase(afterReload ? 'done-after-reload' : 'done');
    else if (p.state === 'stopped') setPhase('stopped');
    else {
      setProblem(p.steps.find((s) => s.state === 'failed')?.error ?? 'A step failed.');
      setPhase('failed');
    }
  };

  const toReview = async (chosen: Repository[]) => {
    setStep(0);
    setPhase('planning');
    try {
      const p = await unwrap(
        client.POST('/api/v1/repository-plans', {
          body: {
            changes: chosen.map((r) => ({
              repository_id: r.id,
              pool:
                dir === 'off'
                  ? ('off' as const)
                  : dir === 'repair'
                    ? ('repair' as const)
                    : ('on' as const),
            })),
          },
        }),
      );
      setPlan(p);
      if (p.state === 'done') {
        // Nothing differs: the plan is already done, so there is nothing to review or apply.
        settle(p, false, chosen);
      } else setPhase('ready-to-review');
    } catch (e) {
      setProblem(errorText(e));
      setStep(DONE);
      setPhase('failed');
    }
  };

  useEffect(() => {
    let on = true;
    void (async () => {
      try {
        const all = await allRepositories(client);
        if (!on) return;
        const chosen = all.items.filter((r) => ids.includes(r.id));
        setList(chosen);
        if (storedPlan) {
          const p = await unwrap(
            client.GET('/api/v1/repository-plans/{planId}', {
              params: { path: { planId: storedPlan } },
            }),
          );
          if (!on) return;
          if (p.state === 'applying') {
            // The run goes on without this page: show the step in hand and keep reading it (CRSP405).
            setPlan(p);
            record(p, chosen);
            setStep(1);
            setPhase('running');
            await follow(p, undefined, chosen);
          } else settle(p, true, chosen);
          return;
        }
        if (chosen.length === 0) {
          setStep(0);
          setPhase('first-run');
          return;
        }
        await toReview(chosen);
      } catch (e) {
        if (!on) return;
        setProblem(errorText(e));
        setStep(DONE);
        setPhase('failed');
      }
    })();
    return () => {
      on = false;
    };
    // The stored run is read once, when the page opens.
  }, [client]);

  /** Read the plan until it ends, and show it. `posted` is the apply request still in flight, if this page sent it. */
  const follow = async (
    first: Plan,
    posted: Promise<{ plan?: Plan; error?: unknown }> | undefined,
    repos: Repository[] = list,
  ) => {
    let p = first;
    try {
      while (p.state === 'applying' || p.state === 'planned') {
        if (!(await sleep(TIMING.planPollMs))) return;
        const failed = posted
          ? await Promise.race([posted, Promise.resolve(undefined)])
          : undefined;
        if (failed?.error) raise(failed.error);
        p = await unwrap(
          client.GET('/api/v1/repository-plans/{planId}', {
            params: { path: { planId: p.id } },
          }),
        );
        if (!mounted.current) return;
        setPlan(p);
        record(p, repos);
      }
      // A refused request (a stale plan, a missing right) says so; the plan it left is not the story.
      const sent = posted ? await posted : undefined;
      if (sent?.error) raise(sent.error);
      settle(sent?.plan && sent.plan.state !== 'applying' ? sent.plan : p, false, repos);
    } catch (e) {
      setProblem(errorText(e));
      setStep(DONE);
      setPhase('failed');
    }
  };

  const apply = async () => {
    if (!plan) return;
    setStep(1);
    setPhase('running');
    // The request answers when the whole plan has run; the page reads the plan meanwhile, so the bars move step by step.
    const next = new URLSearchParams(params);
    next.set('plan', plan.id);
    setParams(next, { replace: true });
    const posted = unwrap(
      client.POST('/api/v1/repository-plans/{planId}/apply', {
        params: { path: { planId: plan.id } },
        body: { approved_steps: needsYes(plan) },
      }),
    ).then(
      (p) => ({ plan: p }),
      (error: unknown) => ({ error }),
    );
    await follow({ ...plan, state: 'applying' }, posted);
  };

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
      if (!(e instanceof ApiError && e.status === 409)) setStopping(false);
    }
  };

  // A repair that started on a repository's needs pane comes back to it, where the needs are read again (CRSP498).
  const asked = params.get('return');
  const returnTo =
    asked && /^\/setup\/[A-Za-z0-9_./#-]*$/.test(asked) ? asked : undefined;
  const back = () => void navigate(returnTo ?? '/setup/pool');
  // Needs: what is left before Done, over every repository the work turned on or repaired.
  const doneList = list.filter(
    (r) => repoState(plan, r).word === 'done' || plan?.steps.length === 0,
  );
  const read = doneList.filter((r) => reports[r.id] !== undefined);
  const open = doneList.flatMap((r) =>
    (reports[r.id]?.open ?? []).map((need) => ({ fullName: r.full_name, need })),
  );
  const left = leftWords(open);
  const toDone = () => {
    const next = new URLSearchParams(params);
    next.set('at', 'done');
    setParams(next, { replace: true });
    setStep(DONE);
    setPhase('done');
  };
  // Add runners and Repair come back here, to the Needs step of this run.
  const needsBack = (() => {
    const q = new URLSearchParams(params);
    q.delete('at');
    return `/setup/pool/change?${q.toString()}`;
  })();
  const reposDone = list.filter((r) => repoState(plan, r).word === 'done').length;
  const current = list.find((r) => repoState(plan, r).word === 'working');
  // The same counter, in repositories, as Turn on the pool of the first run (CRSP497 B).
  const counter = repositoryCounter(plan, list, word.work);
  // The line before the first event: whole repositories finished, and the part of the one in hand.
  const partial = (() => {
    if (!current) return undefined;
    return repositoryGrouping([current]).pctOf(
      plan ?? ({ steps: [] } as unknown as Plan),
      0,
    );
  })();

  let body: ReactNode;
  if (phase === 'first-run')
    body = (
      <Message tone="needs-you">
        No repository was chosen. Go back to Pool setup and tick the repositories first.
      </Message>
    );
  else if (step === 0)
    body = <Review dir={dir} list={list} {...(plan ? { plan } : {})} />;
  else if (step === 2 && withNeeds)
    body = (
      <Stack>
        {left ? (
          <Message tone="needs-you">{`${left} Done comes once the jobs can start.`}</Message>
        ) : null}
        {doneList.map((r) => (
          <RepositoryCheck
            key={r.id}
            repositoryId={r.id}
            fullName={r.full_name}
            back={needsBack}
            onNeeds={(x) => setReports((m) => ({ ...m, [x.repositoryId]: x }))}
          />
        ))}
      </Stack>
    );
  else if (step === 1)
    body = (
      <Stack>
        {/* Before the first live event the wizard's own line says the counter; after it, this line does. */}
        {log.events.length > 0 ? <Text>{counter.short}</Text> : null}
        <Work list={list} plan={plan} verb={word.work} />
      </Stack>
    );
  else {
    const done =
      dir === 'on'
        ? `${repos(list.length)} now ${list.length === 1 ? 'uses' : 'use'} the pool.`
        : dir === 'off'
          ? `${repos(list.length)} no longer ${list.length === 1 ? 'uses' : 'use'} the pool.`
          : plan?.steps.length === 0
            ? 'Nothing to repair: the variables are already right.'
            : `${repos(list.length)} repaired.`;
    body = (
      <Pane title="Result">
        <Stack>
          {phase === 'failed' ? (
            <Message tone="problem">{`Nothing more was changed. ${problem ?? ''}`}</Message>
          ) : phase === 'stopped' ? (
            <Message tone="note">{`Stopped. ${reposDone} of ${list.length} done.`}</Message>
          ) : (
            <Message tone="done">{done}</Message>
          )}
          <Facts
            items={list.map((r) => {
              const s = repoState(plan, r);
              // A finished repository says where it stands now, in the words of Pool setup.
              const now =
                s.word !== 'done'
                  ? s
                  : dir === 'off'
                    ? { kind: 'off' as StatusKind, word: 'not using the pool' }
                    : { kind: 'ok' as StatusKind, word: 'using the pool' };
              return {
                name: r.full_name,
                value: <Status kind={now.kind} word={now.word} />,
              };
            })}
          />
        </Stack>
      </Pane>
    );
    if (dir === 'on' && (phase === 'done' || phase === 'done-after-reload'))
      body = (
        <Stack>
          {body}
          <WhatNow ids={list.map((r) => r.id)} />
        </Stack>
      );
  }

  return (
    <Page>
      <Wizard
        name={word.name}
        steps={
          withNeeds
            ? ['Review', word.work, 'Needs', 'Done']
            : ['Review', word.work, 'Done']
        }
        current={step}
        firstStep={withNeeds && step === 2 ? 2 : 0}
        phase={phase}
        reading="Reading the repositories"
        live={log.events}
        progress={
          phase === 'running'
            ? {
                text: counter.text,
                value: reposDone * 100 + (partial ?? 0),
                max: Math.max(list.length, 1) * 100,
              }
            : undefined
        }
        canStop={phase === 'running' && Boolean(plan)}
        stopping={stopping}
        onStop={() => void stop()}
        onBack={back}
        primary={
          withNeeds && step === 2
            ? {
                label: 'Next',
                onPress: toDone,
                disabled: open.length > 0 || read.length < doneList.length,
                reason: left ?? 'Reading what the jobs need.',
              }
            : {
                label: `${word.button} ${repos(list.length)}`,
                busyLabel:
                  dir === 'repair'
                    ? `Repairing ${repositoriesWord(list.length)}`
                    : `${word.work} ${repositoriesWord(list.length)}`,
                onPress: () => void apply(),
                // CRSP412 (UX-4, UX-38): with nothing chosen the primary is off and says what to do.
                ...(list.length === 0
                  ? {
                      disabled: true,
                      reason: 'Tick the repositories in Pool setup first.',
                    }
                  : {}),
              }
        }
        review={step === 0 && phase === 'ready-to-review'}
        guide={
          phase === 'first-run' || phase === 'loading'
            ? undefined
            : step === 0
              ? CHANGE_GUIDE[dir].review
              : step === 1
                ? CHANGE_GUIDE[dir].work
                : withNeeds && step === 2
                  ? NEEDS_GUIDE
                  : undefined
        }
        onStartAgain={back}
        onTryAgain={back}
        donePrimary={{
          label: returnTo ? 'Back to the repository' : 'Back to the repositories',
          onPress: back,
        }}
      >
        {body}
      </Wizard>
    </Page>
  );
}
