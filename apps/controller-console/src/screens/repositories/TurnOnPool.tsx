// The "Turn on the pool" wizard (web-console 4.1 and 4.3, R5.18). Steps: Reading repositories, Repositories,
// Review, Turning on, Needs, Done. The plan is shown at Review, applied, Needs shows what each repository's jobs
// need from the scan and guides the fix (CRSP506), and Done shows what was really done. The stored plan id is in
// the address (?plan=, with &check=1 at Needs), so a reload or the way back from Add runners reads the outcome
// from the server.
import {
  BulletList,
  Breadcrumbs,
  Cluster,
  Button,
  Disclosure,
  LinkButton,
  Facts,
  Message,
  Page,
  PageHeader,
  Pane,
  Stack,
  Table,
  Status,
  Text,
  Wizard,
  type Column,
  type WizardPhase,
} from '@crsp/ui';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { TIMING } from '../../timing';
import { ApiError, errorText, unwrap, useClient } from '../../api/api';
import { useMounted } from '../../api/mounted';
import { useLiveState } from '../../live/LiveProvider';
import {
  PUBLIC_SETTING_PATH,
  mayTry,
  publicWhileOff,
  usePublicRepositories,
} from './publicRepositories';
import { MissingPermissionsGuide } from '../GrantGuide';
import { InstallAppButton } from './InstallApp';
import { NeedsResult } from './needs';
import { allRepositories, needsYes, type Plan, type Repository } from './plans';
import { planNotes, useLiveLog } from '../liveLog';
import {
  REVIEW_GUIDE,
  SAVE_GUIDE,
  idsOf,
  planRepositories,
  planSummary,
  repositoryState,
  stepsOfRepository,
  repositoriesWord,
  repositoryCounter,
  repositoryGrouping,
  repositoryPhases,
  repositoryRows,
  stepsByRepository,
} from './planSummary';
import { useGitHubRefresh } from './useGitHubRefresh';
import { RepositoryCheck, leftWords, type NeedsReport } from './check';
import { WhatNow } from './WhatNow';

const STEPS = ['Repositories', 'Review', 'Turning on', 'Needs', 'Done'] as const;
const CHECK = 4;
const DONE = 5;

/** The state word of one technical step, in the fold. */
const STEP_STATE: Record<Plan['steps'][number]['state'], string> = {
  planned: 'waiting',
  waiting: 'waiting',
  running: 'working',
  done: 'done',
  skipped: 'skipped',
  failed: 'failed',
};

/** What each step does and what it does not touch (CRSP497 A; content.md Setup guidance words). */
export const TURN_ON_GUIDE = {
  pick: 'Choose the repositories whose jobs should run on your machines. Nothing changes yet.',
  review: REVIEW_GUIDE,
  work: SAVE_GUIDE,
  check:
    'What the jobs of each repository need, and whether your runners serve them. Fix what is not ready here.',
  done: 'Below: what changed, and how to see a job run on your pool.',
} as const;

export function TurnOnPoolWizard({ onDone }: { onDone?: () => void }) {
  const client = useClient();
  const [params, setParams] = useSearchParams();
  const live = useLiveState();
  const storedPlan = useRef(params.get('plan')).current;
  const storedCheck = useRef(params.get('check') === '1').current;
  const preselected = params.getAll('repo').map(Number);

  const [phase, setPhase] = useState<WizardPhase>('loading');
  const [step, setStep] = useState(1);
  const [repos, setRepos] = useState<Repository[]>([]);
  const [picked, setPicked] = useState<Set<number>>(new Set(preselected));
  const [plan, setPlan] = useState<Plan | undefined>(undefined);
  const [problem, setProblem] = useState<string | undefined>(undefined);
  const [stopping, setStopping] = useState(false);
  const [stopError, setStopError] = useState<string | undefined>(undefined);
  const running = useRef(false);
  // The live run (UX-88): the terminal shows each plan step as a command and its result.
  const seenSteps = useRef(new Map<string, string>());
  const reposRef = useRef<Repository[]>([]);
  const log = useLiveLog(
    repositoryPhases(planRepositories(plan, reposRef.current), 'Turning on'),
  );
  const record = (p: Plan) => {
    const list = planRepositories(p, reposRef.current);
    for (const n of planNotes(p, seenSteps.current, undefined, repositoryGrouping(list)))
      log.say(n, repositoryPhases(list, 'Turning on'));
  };

  const settle = useCallback((p: Plan, afterReload: boolean, atCheck = false) => {
    setPlan(p);
    record(p);
    setStopping(false);
    setStep(DONE);
    if (p.state === 'done' && atCheck) {
      // The work is done; Needs is a step the user acts on (CRSP506).
      setStep(CHECK);
      setPhase('ready-to-review');
    } else if (p.state === 'done') setPhase(afterReload ? 'done-after-reload' : 'done');
    else if (p.state === 'stopped') setPhase('stopped');
    else {
      setProblem(
        p.state === 'stale'
          ? 'The plan went out of date before it ended.'
          : (p.steps.find((s) => s.state === 'failed')?.error ?? 'A step failed.'),
      );
      setPhase('failed');
    }
  }, []);

  useEffect(() => {
    let on = true;
    void (async () => {
      try {
        const all = await allRepositories(client, { pool: 'off' });
        if (!on) return;
        setRepos(all.items);
        reposRef.current = all.items;
        // One repository that can be turned on is already chosen (nothing else could be).
        const open = all.items.filter(mayTry);
        if (preselected.length === 0 && open.length === 1 && !storedPlan)
          setPicked(new Set(open.map((r) => r.id)));
        if (storedPlan) {
          const p = await unwrap(
            client.GET('/api/v1/repository-plans/{planId}', {
              params: { path: { planId: storedPlan } },
            }),
          );
          if (!on) return;
          if (p.state === 'applying') {
            setPlan(p);
            setStep(3);
            setPhase('paused');
          } else settle(p, true, storedCheck);
          return;
        }
        setStep(1);
        setPhase('first-run');
      } catch (e) {
        if (!on) return;
        setProblem(e instanceof Error ? e.message : 'The controller did not answer.');
        setStep(DONE);
        setPhase('failed');
      }
    })();
    return () => {
      on = false;
    };
  }, [client, storedPlan, storedCheck, settle]);

  // Back from GitHub: read the repositories again and keep what is ticked (CRSP497 C). The signature is the ids.
  const readAgain = useCallback(async (): Promise<string> => {
    const all = await allRepositories(client, { pool: 'off' });
    setRepos(all.items);
    reposRef.current = all.items;
    const open = all.items.filter(mayTry);
    setPicked((p) => (p.size === 0 && open.length === 1 ? new Set([open[0]!.id]) : p));
    return idsOf(all.items);
  }, [client]);
  const github = useGitHubRefresh(readAgain, {
    enabled: phase === 'first-run',
    current: phase === 'first-run' ? idsOf(repos) : undefined,
  });

  const { enabled } = usePublicRepositories();
  // A public repository cannot take the pool while the setting is off (github-integration R5.55).
  const publicOff = repos.filter((r) => mayTry(r) && publicWhileOff(r, enabled));
  const eligible = repos.filter((r) => mayTry(r) && !publicWhileOff(r, enabled));
  const blocked = repos.filter((r) => !mayTry(r));
  const chosen = eligible.filter((r) => picked.has(r.id));

  const toReview = async () => {
    setStep(2);
    setPhase('planning');
    try {
      const p = await unwrap(
        client.POST('/api/v1/repository-plans', {
          body: {
            changes: chosen.map((r) => ({ repository_id: r.id, pool: 'on' as const })),
          },
        }),
      );
      setPlan(p);
      setPhase('ready-to-review');
    } catch (e) {
      setProblem(e instanceof Error ? e.message : 'Could not plan the change.');
      setStep(DONE);
      setPhase('failed');
    }
  };

  const { mounted, sleep } = useMounted();
  const apply = async () => {
    if (!plan) return;
    setStep(3);
    setPhase('running');
    running.current = true;
    try {
      let p = await unwrap(
        client.POST('/api/v1/repository-plans/{planId}/apply', {
          params: { path: { planId: plan.id } },
          body: { approved_steps: needsYes(plan) },
        }),
      );
      const next = new URLSearchParams(params);
      next.delete('repo');
      next.set('plan', p.id);
      setParams(next, { replace: true });
      setPlan(p);
      record(p);
      while (p.state === 'applying' || p.state === 'planned') {
        if (!(await sleep(TIMING.planPollMs))) {
          running.current = false;
          return;
        }
        p = await unwrap(
          client.GET('/api/v1/repository-plans/{planId}', {
            params: { path: { planId: p.id } },
          }),
        );
        if (!mounted.current) {
          running.current = false;
          return;
        }
        setPlan(p);
        record(p);
      }
      running.current = false;
      if (p.state === 'done') {
        const at = new URLSearchParams(next);
        at.set('check', '1');
        setParams(at, { replace: true });
      }
      settle(p, false, true);
      // Done: the lists of the page are read again, so nothing needs a reload (CRSP497 C).
      void readAgain().catch(() => undefined);
      onDone?.();
    } catch (e) {
      running.current = false;
      setProblem(e instanceof Error ? e.message : 'Could not apply the plan.');
      setStep(DONE);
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
        client.POST('/api/v1/repository-plans/{planId}/stop', {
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

  // Done waits for every open fix of the Needs step (CRSP512 B, C); the step says what is left.
  const [reports, setReports] = useState<Record<number, NeedsReport>>({});
  const toDone = () => {
    const next = new URLSearchParams(params);
    next.delete('check');
    setParams(next, { replace: true });
    setStep(DONE);
    setPhase('done');
  };

  const startAgain = () => {
    seenSteps.current.clear();
    log.clear();
    const next = new URLSearchParams();
    setParams(next, { replace: true });
    setPicked(new Set());
    setPlan(undefined);
    setProblem(undefined);
    setStep(1);
    setPhase('first-run');
  };

  // A live plan event keeps the work step current between polls (UX-19: one source of truth).
  const liveEvent = plan ? live.progress[`plan:${plan.id}`] : undefined;
  const shown = liveEvent?.plan ?? plan;
  // The repositories of the plan: the ones ticked, or after a reload the ones the plan names.
  const chosenOrPlanned = chosen.length > 0 ? chosen : repos;
  const counter = repositoryCounter(shown, chosenOrPlanned, 'Turning on');
  const rows = repositoryRows(shown, chosenOrPlanned);
  const planned = plan ? counter.total : chosen.length;

  const cols: Column<Repository>[] = [
    {
      id: 'name',
      header: 'Repository',
      cell: (r) => r.full_name,
      sort: (r) => r.full_name,
    },
    { id: 'vis', header: 'Visibility', cell: (r) => r.visibility },
  ];

  // The repositories of the Needs step and what is left there before Done.
  const checkList = planRepositories(plan, chosenOrPlanned).filter(
    (r) => repositoryState(plan, r).state === 'done',
  );
  const checkRead = checkList.filter((r) => reports[r.id] !== undefined).length;
  const checkOpen = checkList.flatMap((r) =>
    (reports[r.id]?.open ?? []).map((need) => ({ fullName: r.full_name, need })),
  );
  const checkLeft = leftWords(checkOpen);

  let body;
  if (step <= 1) {
    const onlyPublicLeft = publicOff.length > 0 && blocked.length === 0;
    body = (
      <Stack>
        <MissingPermissionsGuide />
        <Pane title="Repositories to turn on" count={eligible.length}>
          <Stack>
            {github.checking ? (
              <Text tone="muted">Checking GitHub for your repositories...</Text>
            ) : null}
            {github.gaveUp ? (
              <Message
                tone="note"
                action={<Button onPress={github.check}>Try again</Button>}
              >
                No new repository showed up in 5 minutes. If you added one on GitHub,
                press Try again.
              </Message>
            ) : null}
            {eligible.length === 0 ? (
              <Message
                tone="needs-you"
                action={
                  <Cluster>
                    {onlyPublicLeft ? (
                      <LinkButton to={PUBLIC_SETTING_PATH}>Open the setting</LinkButton>
                    ) : (
                      <InstallAppButton label="Add a repository" onOpen={github.watch} />
                    )}
                    <LinkButton to="/setup/pool">Open Repositories</LinkButton>
                  </Cluster>
                }
              >
                {blocked.length > 0
                  ? `No repository is free for you to turn on. ${blocked.length === 1 ? 'One needs' : `${blocked.length} need`} admin rights in GitHub: ask an owner to give you admin rights, then open this page again. Or install the App on a repository you own.`
                  : onlyPublicLeft
                    ? 'No repository is free: the ones left are public, and public repositories are off. Turn them on in Settings, then open this page again.'
                    : 'No repository is waiting. Install the App on a repository to turn the pool on for it, or open Repositories to see the ones that already use it.'}
              </Message>
            ) : (
              <>
                <Cluster>
                  <Button onPress={() => setPicked(new Set(eligible.map((r) => r.id)))}>
                    {`Select all ${eligible.length}`}
                  </Button>
                  <Button
                    onPress={() => setPicked(new Set())}
                    disabled={picked.size === 0}
                    reason="Nothing is selected."
                  >
                    Clear
                  </Button>
                </Cluster>
                <Table
                  caption="Repositories to turn on"
                  columns={cols}
                  rows={eligible}
                  rowKey={(r) => String(r.id)}
                  selected={new Set([...picked].map(String))}
                  onToggle={(k) =>
                    setPicked((p) => {
                      const n = new Set(p);
                      const id = Number(k);
                      if (n.has(id)) n.delete(id);
                      else n.add(id);
                      return n;
                    })
                  }
                  toggleLabel={(r) => `Select ${r.full_name}`}
                />
              </>
            )}
          </Stack>
        </Pane>
        {publicOff.length > 0 && eligible.length > 0 ? (
          <Message
            tone="note"
            action={<LinkButton to={PUBLIC_SETTING_PATH}>Open the setting</LinkButton>}
          >
            {publicOff.length} public{' '}
            {publicOff.length === 1 ? 'repository is' : 'repositories are'} not listed:
            public repositories are off. Turn them on in Settings to use the pool there.
          </Message>
        ) : null}
        {blocked.length > 0 && eligible.length > 0 ? (
          <Message tone="note">
            {blocked.length} {blocked.length === 1 ? 'repository is' : 'repositories are'}{' '}
            not listed: you need admin rights on {blocked.length === 1 ? 'it' : 'them'} in
            GitHub. Ask an owner to give you admin rights, then open this page again.
          </Message>
        ) : null}
      </Stack>
    );
  } else if (step === 2) {
    const summary = planSummary(plan, chosen, 'on');
    const groups = stepsByRepository(plan, chosen);
    body = (
      <Pane title="Review">
        <Stack>
          <Text>{summary.join(' ')}</Text>
          <BulletList
            label="Repositories to turn on"
            items={chosen.map((r) => r.full_name)}
          />
          <Disclosure summary="Show the details">
            <Stack>
              {groups.map((g) => (
                <BulletList key={g.repository} label={g.repository} items={g.steps} />
              ))}
            </Stack>
          </Disclosure>
        </Stack>
      </Pane>
    );
  } else if (step === 3) {
    body = (
      <Pane title="Turning on">
        <Stack>
          {phase === 'paused' ? (
            <Message tone="needs-you">
              Paused. The page closed while the plan ran. Start again to plan what is
              left.
            </Message>
          ) : null}
          {stopError ? (
            <Message tone="problem">Could not stop. {stopError}</Message>
          ) : null}
          {/* Before the first live event the wizard's own line says the counter; after it, this line does. */}
          {log.events.length > 0 ? <Text>{counter.short}</Text> : null}
          <Disclosure summary="Show the steps">
            <Stack>
              {planRepositories(shown, chosenOrPlanned).map((r) => (
                <Facts
                  key={r.id}
                  items={stepsOfRepository(shown, r).map((st) => ({
                    name: st.text,
                    value: STEP_STATE[st.state],
                  }))}
                />
              ))}
            </Stack>
          </Disclosure>
        </Stack>
      </Pane>
    );
  } else if (step === CHECK) {
    const list = checkList;
    const back = `/setup/pool/turn-on?plan=${encodeURIComponent(plan?.id ?? '')}&check=1`;
    body = (
      <Stack>
        {checkLeft ? (
          <Message tone="needs-you">{`${checkLeft} Done comes once the jobs can start.`}</Message>
        ) : null}
        {list.map((r) => (
          <RepositoryCheck
            key={r.id}
            repositoryId={r.id}
            fullName={r.full_name}
            back={back}
            onNeeds={(x) => setReports((m) => ({ ...m, [x.repositoryId]: x }))}
          />
        ))}
      </Stack>
    );
  } else {
    const list = planRepositories(plan, chosenOrPlanned);
    const states = list.map((r) => ({ r, s: repositoryState(plan, r) }));
    const doneRepos = states.filter((x) => x.s.state === 'done');
    const failedRepos = states.filter((x) => x.s.state === 'failed');
    const leftN = list.length - doneRepos.length - failedRepos.length;
    // The scan ran as a step of the plan: the repositories it names are the ones turned on, also after a reload.
    const turnedOn = [
      ...new Set(
        (plan?.steps ?? [])
          .map((s) => s.repository_id)
          .filter((id): id is number => typeof id === 'number'),
      ),
    ];
    body = (
      <Stack>
        <Pane title="Result">
          <Stack>
            {phase === 'failed' && !plan ? (
              <Message tone="problem">
                The pool was not turned on. {problem ?? ''} Try again.
              </Message>
            ) : null}
            {phase === 'stopped' ? (
              <Message tone="note">
                {`Stopped. ${doneRepos.length} of ${repositoriesWord(list.length)} done, ${leftN} left.`}
              </Message>
            ) : null}
            {phase === 'failed' && plan ? (
              <Message tone="problem">
                {`${repositoriesWord(failedRepos.length)} failed. ${problem ?? ''} ${doneRepos.length} done, ${leftN} left. Try again to repeat what failed.`}
              </Message>
            ) : null}
            {phase === 'done' || phase === 'done-after-reload' ? (
              <Message tone="done">
                {`The pool is on for ${repositoriesWord(doneRepos.length)}.`}
              </Message>
            ) : null}
            {list.length > 0 ? (
              <Facts
                items={states.map(({ r, s: st }) => ({
                  name: r.full_name,
                  value: (
                    <Status
                      kind={
                        st.state === 'done'
                          ? 'ok'
                          : st.state === 'failed'
                            ? 'failed'
                            : 'waiting'
                      }
                      word={
                        st.state === 'done'
                          ? 'using the pool'
                          : st.state === 'failed'
                            ? `failed: ${st.reason ?? 'no reason given'}`
                            : 'left'
                      }
                    />
                  ),
                }))}
              />
            ) : (
              <Facts items={[{ name: 'Repositories turned on', value: '0' }]} />
            )}
          </Stack>
        </Pane>
        {(phase === 'done' || phase === 'done-after-reload') && doneRepos.length > 0 ? (
          <WhatNow ids={doneRepos.map((x) => x.r.id)} />
        ) : null}
        {phase === 'done' || phase === 'done-after-reload' ? (
          <NeedsResult ids={turnedOn} />
        ) : null}
      </Stack>
    );
  }

  const navigate = useNavigate();
  return (
    <Wizard
      name="Turn on the pool"
      steps={STEPS}
      current={step - 1}
      firstStep={step === CHECK ? CHECK - 1 : 0}
      phase={phase}
      reading="Reading repositories"
      live={log.events}
      guide={
        step <= 1
          ? TURN_ON_GUIDE.pick
          : step === 2
            ? TURN_ON_GUIDE.review
            : step === 3
              ? TURN_ON_GUIDE.work
              : step === CHECK
                ? TURN_ON_GUIDE.check
                : phase === 'done' || phase === 'done-after-reload'
                  ? TURN_ON_GUIDE.done
                  : undefined
      }
      progress={
        phase === 'running'
          ? { text: counter.text, value: counter.done, max: Math.max(counter.total, 1) }
          : undefined
      }
      progressList={(step === 3 || step === DONE) && plan ? rows : undefined}
      canStop={phase === 'running' && Boolean(plan)}
      stopping={stopping}
      onStop={() => void stop()}
      onBack={() => {
        const i = Math.max(1, step - 1);
        setStep(i);
        setPhase(i === 1 ? 'first-run' : 'ready-to-review');
      }}
      onStep={(n) => {
        const i = n + 1;
        if (i >= 1 && i <= 2) {
          setStep(i);
          setPhase(i === 1 ? 'first-run' : 'ready-to-review');
        }
      }}
      primary={
        step === CHECK
          ? {
              label: 'Next',
              onPress: toDone,
              disabled: checkOpen.length > 0 || checkRead < checkList.length,
              reason: checkLeft ?? 'Reading what the jobs need.',
            }
          : step <= 1
            ? {
                label: 'Next',
                onPress: () => void toReview(),
                disabled: chosen.length === 0,
                reason: 'Tick the repositories to turn on.',
              }
            : {
                label: `Turn on ${repositoriesWord(chosen.length)}`,
                busyLabel: `Turning on ${repositoriesWord(planned)}`,
                onPress: () => void apply(),
              }
      }
      review={step === 2}
      onStartAgain={startAgain}
      onTryAgain={startAgain}
      {...(onDone
        ? {}
        : {
            donePrimary: {
              label: 'Open Repositories',
              onPress: () => void navigate('/setup/pool'),
            },
          })}
    >
      {body}
    </Wizard>
  );
}

export function TurnOnPoolPage() {
  return (
    <Page>
      <Breadcrumbs
        trail={[
          { to: '/setup/pool', label: 'Repositories' },
          { label: 'Turn on the pool' },
        ]}
      />
      <PageHeader title="Turn on the pool" />
      <TurnOnPoolWizard />
    </Page>
  );
}
