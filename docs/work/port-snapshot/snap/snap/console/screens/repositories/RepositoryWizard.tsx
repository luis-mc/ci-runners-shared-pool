// The one repository wizard (CRSP514; web-console 4.3, github-integration R5.19, R5.20, R5.28, R5.29). Turn on and
// Repair: Pick, Review, Apply, Done. Turn off: Pick, Review, Apply, Done. Check reads each repository first (the scan)
// and says what the pool will do, what is fine and what needs a fix, each fix a button of the shared Needs part;
// nothing is written until Apply. Review of Turn off names exactly what is removed and what stays. Apply says each
// step in words with its time hint, the command log closed. Done says in one sentence whether the jobs run on the
// pool now (never green while a fix is left), or for Turn off where the jobs go. A plan older than 10 minutes is made
// again in place; a plan that went stale anyway brings the person back to Check with the choice kept. The step,
// lock, Stop and busy state come from the shared Wizard part; this page passes data only (CORE-1 to CORE-7, UX-4,
// UX-29, UX-30, UX-38). Words: content.md, "Turn on and Turn off words".
import {
  BulletList,
  Button,
  Cluster,
  Disclosure,
  Facts,
  LinkButton,
  Message,
  Pane,
  Stack,
  Status,
  Table,
  Text,
  Wizard,
  type Column,
  type StatusKind,
  type WizardPhase,
} from '@snap/ui';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { TIMING } from '../../timing';
import { ApiError, errorText, unwrap, useClient } from '../../api/api';
import { useMounted } from '../../api/mounted';
import { useLiveState } from '../../live/LiveProvider';
import { planNotes, useLiveLog } from '../liveLog';
import { MissingPermissionsGuide } from '../GrantGuide';
import { InstallAppButton } from './InstallApp';
import { allRepositories, needsYes, type Plan, type Repository } from './plans';
import {
  idsOf,
  planRepositories,
  planSummary,
  repositoriesWord,
  repositoryCounter,
  repositoryGrouping,
  repositoryPhases,
  repositoryRows,
  repositoryState,
} from './planSummary';
import {
  PUBLIC_SETTING_PATH,
  PUBLIC_WORDS,
  mayTry,
  publicWhileOff,
  usePublicRepositories,
} from './publicRepositories';
import { useGitHubRefresh } from './useGitHubRefresh';
import { RepositoryCheck, leftWords, type NeedsReport } from './check';
import { WhatNow, type Waiting } from './WhatNow';
import { PoolOnDone, PoolOnReview, keptToAdd, type DoneNext } from '../runnermodel/PoolOnReview';
import { MODEL_WORDS } from '../runnermodel/words';
import {
  APPLY,
  CHECK,
  DONE,
  OFF_DONE_NEXT,
  OFF_JOBS_GO,
  OFF_STAYS,
  PICK,
  REFRESHED_NOTE,
  WIZARD_GUIDE,
  WIZARD_NAME,
  WIZARD_STEPS,
  WIZARD_VERB,
  applyLine,
  doneSentence,
  isStale,
  offRemoved,
  plainPlan,
  plainSteps,
  planAgeMinutes,
  heldTooLong,
  sentence,
  staleWords,
  type Dir,
} from './poolWizard';

/** What is left at Done, from the open fixes the shared Needs part counts (content.md). */
export function fixesLeft(n: number): string | undefined {
  if (n === 0) return undefined;
  return n === 1
    ? '1 fix is left: press its button below.'
    : `${n} fixes are left: each has its button below.`;
}

/** Throw what a failed request left, as an Error. */
const raise = (e: unknown): never => {
  throw e instanceof Error ? e : new Error(errorText(e));
};

export const PAUSED_WORDS =
  'Paused: crsp lost touch with the controller while the plan ran. The plan goes on without this page. Press Continue to read it again.';

export function RepositoryWizard({
  dir,
  pick,
  onDone,
  onLeave,
}: {
  dir: Dir;
  /** The Pick step lists the repositories to choose from; otherwise the ticks come from the address (?repo=). */
  pick: boolean;
  /** The wizard sits in the first run: Done tells the page, which reads itself again. */
  onDone?: (() => void) | undefined;
  /** LOOK420 (N2): in the first run the Done step stays on the page; its one button ends the first run. */
  onLeave?: (() => void) | undefined;
}) {
  const client = useClient();
  // LOOK424 (R3-10): the next action of Done not done yet (Merge them for me, Run a test job now); the sticky bar's main button presses it.
  const [doneNext, setDoneNext] = useState<DoneNext | undefined>(undefined);
  const navigate = useNavigate();
  const live = useLiveState();
  const [params, setParams] = useSearchParams();
  const storedPlan = useRef(params.get('plan')).current;
  const preselected = useRef(params.getAll('repo').map(Number)).current;
  const { mounted, sleep } = useMounted();
  const verb = WIZARD_VERB[dir];
  const guide = WIZARD_GUIDE[dir];

  const [phase, setPhase] = useState<WizardPhase>('loading');
  const [step, setStep] = useState(PICK);
  const [repos, setRepos] = useState<Repository[]>([]);
  const reposRef = useRef<Repository[]>([]);
  const [picked, setPicked] = useState<Set<number>>(new Set(preselected));
  const [plan, setPlan] = useState<Plan | undefined>(undefined);
  /** When this page received the plan, by its own clock: the 10-minute rule never compares two clocks. */
  const madeAt = useRef<number | undefined>(undefined);
  const [problem, setProblem] = useState<string | undefined>(undefined);
  /** A plan the controller refused as out of date: its age in minutes, when known. */
  const [stale, setStale] = useState<{ age?: number | undefined } | undefined>(undefined);
  const [refreshed, setRefreshed] = useState(false);
  const [stopping, setStopping] = useState(false);
  const [stopError, setStopError] = useState<string | undefined>(undefined);
  const [reports, setReports] = useState<Record<number, NeedsReport>>({});
  const [waiting, setWaiting] = useState<Waiting | undefined>(undefined);
  // LOOK368 (D90): the persistent runners each repository's Review adds, for the one Apply's label.
  const [adds, setAdds] = useState<Record<number, number>>({});

  // The live run (UX-88): the command log shows each step in plain words and its result, closed at first.
  const seen = useRef(new Map<string, string>());
  const log = useLiveLog(
    repositoryPhases(planRepositories(plan, reposRef.current), verb.busy),
  );
  const record = (p: Plan) => {
    const list = planRepositories(p, reposRef.current);
    for (const n of planNotes(
      plainPlan(p, list),
      seen.current,
      undefined,
      repositoryGrouping(list),
    ))
      log.say(n, repositoryPhases(list, verb.busy));
  };

  // The repositories the person may choose, and the ones chosen.
  const { enabled } = usePublicRepositories();
  const fits = (r: Repository) => (dir === 'on' ? !r.pool_on : r.pool_on);
  const publicOff = repos.filter(
    (r) => fits(r) && mayTry(r) && dir === 'on' && publicWhileOff(r, enabled),
  );
  const eligible = repos.filter(
    (r) => fits(r) && mayTry(r) && !(dir === 'on' && publicWhileOff(r, enabled)),
  );
  const blocked = repos.filter((r) => fits(r) && !mayTry(r));
  const chosen = pick
    ? eligible.filter((r) => picked.has(r.id))
    : repos.filter((r) => preselected.includes(r.id));
  // After a reload the plan names its repositories; the steps carry their names.
  const named = plan
    ? planRepositories(plan, chosen.length > 0 ? chosen : repos)
    : chosen;

  const changes = (list: readonly { id: number }[]) =>
    list.map((r) => ({
      repository_id: r.id,
      pool:
        dir === 'off'
          ? ('off' as const)
          : dir === 'repair'
            ? ('repair' as const)
            : ('on' as const),
    }));

  const keepAddress = (planId: string | undefined) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.delete('check');
        next.delete('at');
        if (planId) next.set('plan', planId);
        else next.delete('plan');
        return next;
      },
      { replace: true },
    );

  const settle = (p: Plan, afterReload: boolean) => {
    setPlan(p);
    madeAt.current = Date.now();
    record(p);
    setStopping(false);
    if (p.state === 'stale') {
      toStale(p);
      return;
    }
    setStep(DONE);
    if (p.state === 'done') setPhase(afterReload ? 'done-after-reload' : 'done');
    else if (p.state === 'stopped') setPhase('stopped');
    else {
      setProblem(p.steps.find((s) => s.state === 'failed')?.error ?? 'A step failed.');
      setPhase('failed');
    }
  };

  /** The plan went out of date: back to Check with the choice kept, and a full sentence with its age. */
  const toStale = (p: Plan | undefined) => {
    keepAddress(undefined);
    seen.current.clear();
    log.clear();
    setStale({ age: planAgeMinutes(p, Date.now()) });
    setStep(CHECK);
    setPhase('ready-to-review');
  };

  /** Make the plan of the choice. `quiet` makes it again in place (a Review older than 10 minutes). */
  const makePlan = async (list: readonly { id: number }[], quiet = false) => {
    if (!quiet) {
      setStep(CHECK);
      setPhase('planning');
    }
    setProblem(undefined);
    try {
      const p = await unwrap(
        client.POST('/api/v1/repository-plans', { body: { changes: changes(list) } }),
      );
      if (!mounted.current) return;
      setStale(undefined);
      setPlan(p);
      madeAt.current = Date.now();
      // A repair that finds every setting right is done at once: nothing to check or apply.
      if (p.state === 'done') settle(p, false);
      else setPhase('ready-to-review');
    } catch (e) {
      if (quiet) return; // the plan in hand stays; the apply refuses it if it really went stale
      setProblem(errorText(e));
      setStep(DONE);
      setPhase('failed');
    }
  };

  /** Read the plan until it ends. `posted` is the apply request still in flight, if this page sent it. */
  const follow = async (
    first: Plan,
    posted: Promise<{ plan?: Plan; error?: unknown }> | undefined,
  ) => {
    let p = first;
    try {
      while (p.state === 'applying' || p.state === 'planned') {
        if (!(await sleep(TIMING.planPollMs))) return;
        const sent = posted
          ? await Promise.race([posted, Promise.resolve(undefined)])
          : undefined;
        if (sent?.error) raise(sent.error);
        try {
          p = await unwrap(
            client.GET('/api/v1/repository-plans/{planId}', {
              params: { path: { planId: p.id } },
            }),
          );
        } catch (e) {
          // Lost touch while the plan runs on: paused, and Continue reads it again (UX-30).
          if (!(e instanceof ApiError) || (e.status !== 0 && e.status < 500)) throw e;
          if (!mounted.current) return;
          setPhase('paused');
          return;
        }
        if (!mounted.current) return;
        setPlan(p);
        madeAt.current = Date.now();
        record(p);
      }
      const sent = posted ? await posted : undefined;
      if (sent?.error) raise(sent.error);
      const end = sent?.plan && sent.plan.state !== 'applying' ? sent.plan : p;
      settle(end, false);
      if (end.state === 'done') {
        void readAgain().catch(() => undefined);
        onDone?.();
      }
    } catch (e) {
      if (!mounted.current) return;
      if (isStale(e) || p.state === 'stale') {
        toStale(p);
        return;
      }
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
        setRepos(all.items);
        reposRef.current = all.items;
        if (storedPlan) {
          const p = await unwrap(
            client.GET('/api/v1/repository-plans/{planId}', {
              params: { path: { planId: storedPlan } },
            }),
          );
          if (!on) return;
          setPlan(p);
          madeAt.current = Date.now();
          if (p.state === 'applying') {
            // The run goes on without this page: show the step in hand and keep reading it (CRSP405).
            record(p);
            setStep(APPLY);
            setPhase('running');
            await follow(p, undefined);
          } else if (p.state === 'planned') {
            setStep(CHECK);
            setPhase('ready-to-review');
          } else settle(p, true);
          return;
        }
        if (pick) {
          // One repository that can be chosen is already chosen (nothing else could be).
          const open = all.items.filter(
            (r) => fits(r) && mayTry(r) && !(dir === 'on' && r.visibility === 'public'),
          );
          if (preselected.length === 0 && open.length === 1)
            setPicked(new Set(open.map((r) => r.id)));
          setStep(PICK);
          setPhase('first-run');
          return;
        }
        const list = all.items.filter((r) => preselected.includes(r.id));
        if (list.length === 0) {
          setStep(PICK);
          setPhase('first-run');
          return;
        }
        await makePlan(list);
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

  // Back from GitHub: read the repositories again and keep what is ticked (CRSP497 C). The signature is the ids.
  const readAgain = useCallback(async (): Promise<string> => {
    const all = await allRepositories(client);
    setRepos(all.items);
    reposRef.current = all.items;
    return idsOf(all.items.filter(fits));
  }, [client]);
  const github = useGitHubRefresh(readAgain, {
    enabled: pick && phase === 'first-run',
    current: pick && phase === 'first-run' ? idsOf(repos.filter(fits)) : undefined,
  });

  // A Review or Check left open: a plan older than 10 minutes is made again in place, the choice kept.
  useEffect(() => {
    if (step !== CHECK || phase !== 'ready-to-review' || !plan || stale) return;
    const t = setInterval(() => {
      if (!heldTooLong(madeAt.current, Date.now())) return;
      setRefreshed(true);
      void makePlan(named, true);
    }, TIMING.planFreshCheckMs);
    return () => clearInterval(t);
  }, [step, phase, plan, stale]);

  const apply = async () => {
    if (!plan) return;
    if (heldTooLong(madeAt.current, Date.now())) {
      // Never a yes to an old plan: make it again and let the person read it once more.
      setRefreshed(true);
      await makePlan(named, true);
      return;
    }
    setStep(APPLY);
    setPhase('running');
    setStopError(undefined);
    keepAddress(plan.id);
    // The request answers when the whole plan has run; the page reads the plan meanwhile, step by step.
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

  // Stop (web-console 11, UX-30): the step that runs finishes, no later step starts, Done says what is left.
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

  const toPick = () => {
    seen.current.clear();
    log.clear();
    keepAddress(undefined);
    setPlan(undefined);
    setStale(undefined);
    setRefreshed(false);
    setProblem(undefined);
    setReports({});
    setAdds({});
    setStep(PICK);
    setPhase('first-run');
  };
  const startAgain = () => {
    setPicked(new Set());
    toPick();
  };

  const asked = params.get('return');
  const returnTo = asked && /^\/pool\/[A-Za-z0-9_./#-]*$/.test(asked) ? asked : undefined;
  const leave = () => void navigate(returnTo ?? '/pool/repositories');
  // Where a wizard opened from a row of the Needs part comes back to: this Check, or this Done.
  const choiceQuery = (() => {
    const q = new URLSearchParams();
    if (!pick) q.set('to', dir);
    for (const r of named) q.append('repo', String(r.id));
    if (returnTo) q.set('return', returnTo);
    return q;
  })();
  const base = pick ? '/pool/repositories/turn-on' : '/pool/repositories/change';
  const checkBack = `${base}?${choiceQuery.toString()}`;
  const doneBack = plan
    ? `${base}?${(() => {
        const q = new URLSearchParams(choiceQuery);
        q.set('plan', plan.id);
        return q.toString();
      })()}`
    : checkBack;

  // A live plan event keeps the Apply step current between reads (UX-19: one source of truth).
  const liveEvent = plan ? live.progress[`plan:${plan.id}`] : undefined;
  const shown = liveEvent?.plan ?? plan;
  const counter = repositoryCounter(shown, named, verb.busy);
  const rows = repositoryRows(shown, named);
  const line = applyLine(shown, named);

  // Check: every repository is read (scanned) before the primary turns on; what is left is said.
  const checking = dir !== 'off';
  const read = named.filter((r) => reports[r.id] !== undefined).length;
  const unreadName = named.find((r) => reports[r.id] === undefined)?.full_name;
  const open = named.flatMap((r) =>
    (reports[r.id]?.open ?? []).map((need) => ({ fullName: r.full_name, need })),
  );
  const checkLeft = leftWords(open);

  const staleMessage = stale ? (
    <Message
      tone="needs-you"
      action={
        <Button
          onPress={() => void makePlan(named)}
          busy={phase === 'planning'}
          busyLabel="Reading the repositories again"
        >
          Try again
        </Button>
      }
    >
      {staleWords(stale.age)}
    </Message>
  ) : refreshed ? (
    <Message tone="note">{REFRESHED_NOTE}</Message>
  ) : null;

  const details = (
    <Disclosure summary="Show the details">
      <Stack>
        {plainSteps(plan, named).map((g) => (
          <BulletList key={g.repository} label={g.repository} items={g.steps} />
        ))}
      </Stack>
    </Disclosure>
  );

  let body: ReactNode;
  if (step === PICK && !pick) {
    body = (
      <Message tone="needs-you">
        No repository was chosen. Go back to Pool setup and tick the repositories first.
      </Message>
    );
  } else if (step === PICK) {
    const onlyPublicLeft = publicOff.length > 0 && blocked.length === 0;
    const cols: Column<Repository>[] = [
      {
        id: 'name',
        header: 'Repository',
        cell: (r) => r.full_name,
        sort: (r) => r.full_name,
      },
      { id: 'vis', header: 'Visibility', cell: (r) => r.visibility },
    ];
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
                    <LinkButton to="/pool/repositories">Open Repositories</LinkButton>
                  </Cluster>
                }
              >
                {blocked.length > 0
                  ? `No repository is free for you to turn on. ${blocked.length === 1 ? 'One needs' : `${blocked.length} need`} admin rights in GitHub: ask an owner to give you admin rights, then open this page again. Or install the App on a repository you own.`
                  : onlyPublicLeft
                    ? 'No repository is free: the ones left are public, and public repositories are off. Change that in Pool configuration, then open this page again.'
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
            action={<LinkButton to={PUBLIC_SETTING_PATH}>{PUBLIC_WORDS.change}</LinkButton>}
          >
            {publicOff.length} public{' '}
            {publicOff.length === 1 ? 'repository is' : 'repositories are'} not listed:
            public repositories are off. Change that in Pool configuration to use the pool there.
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
  } else if (step === CHECK && dir === 'off') {
    body = (
      <Stack>
        {staleMessage}
        <Pane title="What is removed">
          {plan ? (
            <BulletList label="What is removed" items={offRemoved(plan, named)} />
          ) : (
            <Text tone="muted">Reading the repositories</Text>
          )}
        </Pane>
        <Pane title="What stays">
          <BulletList label="What stays" items={OFF_STAYS} />
        </Pane>
        <Pane title="Where the jobs go">
          <Text>{OFF_JOBS_GO}</Text>
        </Pane>
        {details}
      </Stack>
    );
  } else if (step === CHECK && dir === 'on') {
    // LOOK370 (owner): one Review for all the repositories: where the jobs run (one table by system), the answers
    // that need the person (each on the recommended one) and what the pool does not take. No box per repository,
    // no repeat of the repository list or of the step guide.
    body = (
      <Stack>
        {staleMessage}
        <PoolOnReview
          ids={named.map((r) => r.id)}
          onRead={(all) => {
            setReports(
              Object.fromEntries(
                all.map((x) => [
                  x.repository_id,
                  { repositoryId: x.repository_id, fullName: x.full_name, open: [] },
                ]),
              ),
            );
            setAdds(Object.fromEntries(all.map((x) => [x.repository_id, keptToAdd(x)])));
          }}
        />
      </Stack>
    );
  } else if (step === CHECK) {
    body = (
      <Stack>
        {staleMessage}
        <Pane title="What the pool will do">
          {plan ? (
            <Stack>
              <Text>{planSummary(plan, named, dir).join(' ')}</Text>
              <BulletList label="Repositories" items={named.map((r) => r.full_name)} />
              {details}
            </Stack>
          ) : (
            <Text tone="muted">Reading the repositories</Text>
          )}
        </Pane>
        {checkLeft ? (
          <Message tone="needs-you">
            {`${checkLeft} Fix ${open.length === 1 ? 'it' : 'them'} here before you repair, or after: the jobs wait for ${open.length === 1 ? 'it' : 'them'} either way.`}
          </Message>
        ) : null}
        {named.map((r) => (
          <RepositoryCheck
            key={r.id}
            repositoryId={r.id}
            fullName={r.full_name}
            back={checkBack}
            scanOnOpen
            asOn={false}
            onNeeds={(x) => setReports((m) => ({ ...m, [x.repositoryId]: x }))}
          />
        ))}
      </Stack>
    );
  } else if (step === APPLY) {
    body = (
      <Stack>
        {phase === 'paused' ? <Message tone="needs-you">{PAUSED_WORDS}</Message> : null}
        {stopError ? (
          <Message tone="problem">{`Could not stop. ${stopError}`}</Message>
        ) : null}
        {/* LOOK370: before the first live event the wizard's own progress line says it; never twice. */}
        {line && phase === 'running' && log.events.length > 0 ? <Text>{line}</Text> : null}
        {/* Before the first live event the wizard's own line says the counter; after it, this line does. */}
        {log.events.length > 0 ? <Text tone="muted">{counter.short}</Text> : null}
      </Stack>
    );
  } else {
    const states = named.map((r) => ({ r, s: repositoryState(plan, r) }));
    const doneRepos = states.filter((x) => x.s.state === 'done');
    const failedRepos = states.filter((x) => x.s.state === 'failed');
    const leftN = named.length - doneRepos.length - failedRepos.length;
    const isDone = phase === 'done' || phase === 'done-after-reload';
    const nothing = dir === 'repair' && plan?.steps.length === 0;
    const fixes = waiting ? Object.values(waiting.open).reduce((a, b) => a + b, 0) : 0;
    const unusedRepos = doneRepos.flatMap((x) => {
      const j = waiting?.jobs[x.r.id];
      return j && j.total > 0 && j.hosted === j.total
        ? [{ name: x.r.full_name, jobs: j.total }]
        : [];
    });
    const said = isDone
      ? nothing
        ? {
            tone: 'done' as const,
            text: 'Nothing to repair: the variables are already right.',
          }
        : dir !== 'off' && !waiting
          ? undefined
          : doneSentence(
              dir,
              doneRepos.map((x) => x.r.full_name),
              fixesLeft(fixes),
              (waiting?.unread.length ?? 0) > 0,
              unusedRepos,
            )
      : undefined;
    const word = (r: { id: number }, st: string): { kind: StatusKind; word: string } => {
      if (st === 'failed') return { kind: 'failed', word: 'failed' };
      if (st !== 'done') return { kind: 'waiting', word: 'left' };
      if (dir === 'off') return { kind: 'off', word: 'not using the pool' };
      const f = waiting?.open[r.id] ?? 0;
      const j = waiting?.jobs[r.id];
      if (f === 0 && j && j.total > 0 && j.hosted === j.total)
        return { kind: 'waiting', word: 'pool on, no job uses it' };
      return f > 0
        ? { kind: 'waiting', word: 'using the pool, jobs wait for a fix' }
        : { kind: 'ok', word: 'using the pool' };
    };
    body =
      isDone && dir === 'on' && doneRepos.length > 0 && failedRepos.length === 0 ? (
        // LOOK370 (owner): one true status per repository and system, read again after Apply; no second list.
        <PoolOnDone ids={doneRepos.map((x) => x.r.id)} onNext={setDoneNext} />
      ) : (
      <Stack>
        <Pane title="Result">
          <Stack>
            {phase === 'failed' && !plan ? (
              <Message tone="problem">{`Nothing was changed. ${sentence(problem)}`}</Message>
            ) : null}
            {phase === 'failed' && plan ? (
              <Message tone="problem">
                {`${repositoriesWord(failedRepos.length)} failed. ${sentence(problem)} ${doneRepos.length} done, ${leftN} left. Try again to repeat what failed.`}
              </Message>
            ) : null}
            {phase === 'stopped' ? (
              <Message tone="note">
                {`Stopped. ${doneRepos.length} of ${repositoriesWord(named.length)} done, ${leftN} left.`}
              </Message>
            ) : null}
            {said ? <Message tone={said.tone}>{said.text}</Message> : null}
            {isDone && !said ? (
              <Text tone="muted">Reading what the jobs need.</Text>
            ) : null}
            {named.length > 0 ? (
              <Facts
                items={states.map(({ r, s }) => {
                  const w = word(r, s.state);
                  return {
                    name: r.full_name,
                    value: (
                      <Stack>
                        <Status kind={w.kind} word={w.word} />
                        {s.state === 'failed' ? (
                          <Text tone="muted">{s.reason ?? 'No reason was given.'}</Text>
                        ) : null}
                      </Stack>
                    ),
                  };
                })}
              />
            ) : null}
          </Stack>
        </Pane>
        {isDone && dir === 'off' ? (
          <Pane title="Where the jobs go now">
            <BulletList label="Where the jobs go now" items={OFF_DONE_NEXT} />
          </Pane>
        ) : null}
        {isDone && dir !== 'off' && (doneRepos.length > 0 || nothing) ? (
          <WhatNow
            ids={(nothing ? named : doneRepos.map((x) => x.r)).map((r) => r.id)}
            back={doneBack}
            onWaiting={setWaiting}
          />
        ) : null}
      </Stack>
      );
  }

  const n = named.length;
  const primary =
    step === PICK
      ? pick
        ? {
            label: 'Next',
            onPress: () => void makePlan(chosen),
            disabled: chosen.length === 0,
            reason: 'Tick the repositories to turn on.',
          }
        : {
            label: verb.button,
            onPress: () => undefined,
            disabled: true,
            reason: 'Tick the repositories in Pool setup first.',
          }
      : {
          label: `${verb.button} ${repositoriesWord(n)}${dir === 'on' ? MODEL_WORDS.applyAdds(Object.values(adds).reduce((a, b) => a + b, 0)) : ''}`,
          busyLabel: `${verb.busy} ${repositoriesWord(n)}`,
          onPress: () => void apply(),
          ...(phase === 'planning' || !plan
            ? { disabled: true, reason: 'Reading the repositories.' }
            : stale
              ? { disabled: true, reason: 'The plan is out of date. Press Try again.' }
              : checking && read < n
                ? {
                    disabled: true,
                    reason: `Reading the workflow files of ${unreadName ?? 'the repositories'}.`,
                  }
                : {}),
        };

  return (
    <Wizard
      name={WIZARD_NAME[dir]}
      steps={WIZARD_STEPS[dir]}
      current={step}
      firstStep={0}
      phase={phase}
      reading="Reading the repositories"
      // LOOK424 (R3-8): Done of Turn on says what happened in its own words; the command log is for the step that runs.
      live={dir === 'on' && (phase === 'done' || phase === 'done-after-reload') ? [] : log.events}
      liveOpen={false}
      guide={
        phase === 'loading'
          ? undefined
          : step === PICK
            ? pick
              ? guide.pick
              : undefined
            : step === CHECK
              ? guide.check
              : step === APPLY
                ? guide.apply
                : phase === 'done' || phase === 'done-after-reload'
                  ? guide.done
                  : undefined
      }
      progress={
        phase === 'running'
          ? {
              text: line ?? counter.text,
              value: counter.done,
              max: Math.max(counter.total, 1),
            }
          : undefined
      }
      // LOOK370: Done says each repository's outcome in its own body; the progress rows would repeat it.
      progressList={step === APPLY && plan ? rows : undefined}
      canStop={phase === 'running' && Boolean(plan)}
      stopping={stopping}
      onStop={() => void stop()}
      onBack={() => {
        if (!pick || step === PICK) leave();
        else toPick();
      }}
      onStep={(i) => {
        if (i !== PICK) return;
        if (pick) toPick();
        else leave();
      }}
      primary={primary}
      review={step === CHECK}
      endPrimary={
        phase === 'paused' && plan
          ? {
              label: 'Continue',
              onPress: () => {
                setPhase('running');
                void follow(plan, undefined);
              },
            }
          : undefined
      }
      onStartAgain={pick ? startAgain : leave}
      onTryAgain={() => (named.length > 0 ? void makePlan(named) : startAgain())}
      {...(onLeave
        ? { donePrimary: doneNext ?? { label: 'Open the overview', onPress: onLeave }, noBack: phase === 'done' || phase === 'done-after-reload', ...(doneNext ? { doneSecondary: { label: 'Open the overview', onPress: onLeave } } : {}) }
        : onDone
        ? {}
        : (() => {
            const end = pick
              ? { label: 'Open Repositories', onPress: () => void navigate('/pool/repositories') }
              : { label: returnTo ? 'Back to the repository' : 'Back to the repositories', onPress: leave };
            // LOOK424 (R3-10): the next action not done yet is the main button; the way out stays beside it.
            return doneNext ? { donePrimary: doneNext, doneSecondary: end } : { donePrimary: end };
          })())}
    >
      {body}
    </Wizard>
  );
}
