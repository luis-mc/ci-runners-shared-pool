// LOOK397 (owner D726): the repository page as one tab per topic, the rule the machine page follows (D725). The head stays
// above the tabs on every tab. The tab is in the address (`?tab=`, Overview when it is missing; the old anchors #needs and
// #runs-on-pr open Setup steps, #hosted-fallback opens Policy). The form state lives in the page body, so a tab switch loses
// nothing.
//   Overview:    one plain sentence of the state, the one next step as a button, one line per topic, the facts, its runs.
//   Setup steps: turn on the pool, check what the jobs need, switch the workflows: a done step is one line (LOOK411, D758).
//   Jobs:        what the jobs need (the needs table) and the job sizes, read only.
//   Image:       what the image holds, one row per layer, read only (D765).     Policy: every setting with its default.
import {
  Cluster,
  Disclosure,
  ExternalButton,
  FactGrid,
  LinkButton,
  Message,
  PageHeader,
  Pane,
  Stack,
  Status,
  Tabs,
  TermHelp,
  Text,
  TextLink,
  type StatusKind,
} from '@crsp/ui';
import { useEffect, useState, type ReactNode } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { unwrap, useClient } from '../../../../api/api';
import { useLoad } from '../../../../api/hooks';
import { ElementProblems, onRepository } from '../../../doctor/ElementProblems';
import { problemAnchor } from '../../../doctor/problems';
import { ImageTab, useImageLayerCount } from '../../../repositories/ImageTab';
import { JobSizesPane } from '../../../repositories/JobSizes';
import { NeedsPane, switchParts } from '../../../repositories/check';
import { PolicyTab, changedFromDefault } from '../../../repositories/PolicyTab';
import {
  poolOffWhy,
  type RepositoryParts as ConsoleParts,
} from '../../../repositories/Repositories';
import { RunsOnPrPane } from '../../../repositories/RunsOnPr';
import { repoRunsPath } from '../../common/paths';
import { useRepoIssues } from './repoIssues';
import { repoFacts } from './repoFacts';
import { useRepositoryNeeds } from './repoNeeds';
import {
  REPO_TABS,
  REPO_TAB_WORDS as T,
  REPO_WORDS as W,
  repoTabPath,
  type RepoTab,
} from './repoWords';
import {
  STEP_STATUS,
  nextLabel,
  openNeeds,
  overviewOf,
  scanned,
  stepsOf,
  type RepoRead,
  type Step,
  type SwitchPrInfo,
} from './repoSteps';

/** What the tabs draw: the repository, its needs and the pieces the console's page body holds (the form state stays there). */
type RepositoryParts = ReturnType<typeof partsOf>;

function partsOf(c: ConsoleParts, needs: ReturnType<typeof useRepositoryNeeds>) {
  const { r, heads, parts } = c;
  return {
    r,
    needs,
    reload: heads.reload,
    turnOn: heads.turnOn,
    form: heads.policyForm,
    facts: repoFacts(r, needs),
    polling: parts.notice,
    dialogs: parts.dialogs,
    policyBar: parts.bar,
    policyFrame: parts.form,
    header: (
      <>
        <PageHeader
          title={r.name}
          subtitle={r.full_name.split('/')[0] ?? ''}
          lead={`${r.visibility} repository`}
          action={heads.poolButton}
        />
        {heads.problem}
        {r.pool_on || !poolOffWhy(r) ? null : (
          <Message tone="note">{poolOffWhy(r)}</Message>
        )}
      </>
    ),
  };
}

/** The tab the address names; the old anchors open the tab that holds them. */
function useRepoTab(): RepoTab {
  const [query] = useSearchParams();
  const { hash } = useLocation();
  const asked = REPO_TABS.find((t) => t === query.get('tab'));
  if (asked) return asked;
  if (hash === '#runs-on-pr') return 'steps';
  if (hash === '#needs') return 'jobs';
  if (hash === '#hosted-fallback') return 'policy';
  return 'overview';
}

/** What the page reads besides the repository and its needs: whether a workflow line still needs the switch. */
function useRepoRead(p: RepositoryParts): { read: RepoRead; refresh: () => void } {
  const client = useClient();
  const [tick, setTick] = useState(0);
  const { r } = p;
  const offer = useLoad(
    async () => {
      if (!r.pool_on) return false;
      try {
        const out = await unwrap(
          client.GET('/api/v1/runs-on-pr', {
            params: { query: { repository_id: r.id } },
          }),
        );
        const first = out.items[0];
        return !(first?.state === 'nothing_to_change' && first.skipped.length === 0);
      } catch {
        // A read that fails leaves the offer in place, as the pane does.
        return true;
      }
    },
    [r.id, r.pool_on],
    [tick, r],
  );
  const switchOffer = offer.result.state === 'ready' ? offer.result.data : undefined;
  // LOOK418 (D779): the pull request of Turn on: open until the webhook says merged. The page reads it again while it is open.
  const prRead = useLoad(
    async (): Promise<SwitchPrInfo | undefined> => {
      if (!r.pool_on) return undefined;
      try {
        const x = await unwrap(
          client.GET('/api/v1/repositories/{repositoryId}/switch-pr', {
            params: { path: { repositoryId: r.id } },
          }),
        );
        return x.state === 'open' || x.state === 'merged'
          ? { state: x.state, number: x.number ?? 0, url: x.html_url ?? '' }
          : undefined;
      } catch {
        // Not read yet (or not built): the page shows the offer as before.
        return undefined;
      }
    },
    [r.id, r.pool_on],
    [tick, r],
  );
  const pr = prRead.result.state === 'ready' ? prRead.result.data : undefined;
  useEffect(() => {
    if (pr?.state !== 'open') return;
    const t = setInterval(() => setTick((n) => n + 1), 5000);
    return () => clearInterval(t);
  }, [pr?.state]);
  const { issuesOf } = useRepoIssues();
  return {
    read: { r, needs: p.needs, switchOffer, issues: issuesOf(r.full_name), pr },
    refresh: () => setTick((t) => t + 1),
  };
}

const TONE: Record<StatusKind, 'done' | 'note' | 'needs-you' | 'problem'> = {
  ok: 'done',
  off: 'note',
  waiting: 'needs-you',
  failed: 'problem',
  running: 'note',
  info: 'note',
};

export function RepositoryTabs({ c }: { c: ConsoleParts }) {
  const p = partsOf(c, useRepositoryNeeds(c.r.id));
  const tab = useRepoTab();
  const [, setQuery] = useSearchParams();
  const { read, refresh } = useRepoRead(p);
  return (
    <>
      {p.header}
      <Tabs
        label={T.label}
        tabs={REPO_TABS.map((t) => ({ id: t, label: T[t] }))}
        current={tab}
        onChange={(next) =>
          setQuery(
            (q) => {
              const n = new URLSearchParams(q);
              if (next === 'overview') n.delete('tab');
              else n.set('tab', next);
              return n;
            },
            { replace: true },
          )
        }
      />
      {tab === 'overview' ? <Overview p={p} read={read} /> : null}
      {tab === 'steps' ? <SetupSteps p={p} read={read} refresh={refresh} /> : null}
      {tab === 'jobs' ? <JobsTab p={p} /> : null}
      {tab === 'image' ? <ImageTab repositoryId={p.r.id} /> : null}
      {tab === 'policy' ? (
        <Stack>
          {p.policyFrame(<PolicyTab r={p.r} f={p.form} />)}
          {p.policyBar}
        </Stack>
      ) : null}
      {p.dialogs}
    </>
  );
}

function Overview({ p, read }: { p: RepositoryParts; read: RepoRead }) {
  const { r } = p;
  const o = overviewOf(read);
  const steps = stepsOf(read);
  const next = o.next;
  const done = steps.filter((s) => s.state === 'done').length;
  const left = steps.find((s) => s.state === 'now' || s.state === 'later');
  const sized = useJobSizeCounts(r.full_name);
  const layers = useImageLayerCount(r.id);
  const changed = changedFromDefault(p.form);
  const action: ReactNode =
    o.issues.length > 0 ? (
      <LinkButton to={`#${problemAnchor(o.issues[0]!.id)}`}>{W.issueFix}</LinkButton>
    ) : next ? (
      next.id === 'pool' ? (
        p.turnOn(nextLabel(next))
      ) : (
        <LinkButton to={repoTabPath(r.full_name, 'steps')}>
          {nextLabel(next, read.pr)}
        </LinkButton>
      )
    ) : undefined;
  const topic = (name: string, tab: RepoTab, text: string) => ({
    name,
    value: (
      <Text>
        {text} <TextLink to={repoTabPath(r.full_name, tab)}>{W.open}</TextLink>
      </Text>
    ),
  });
  return (
    <Stack>
      {p.polling}
      <ElementProblems match={onRepository(r.full_name)} repo={r.full_name} />
      <Pane title={W.nowTitle}>
        <Stack>
          <Message tone={TONE[o.kind]} action={action}>
            {o.sentence}
            {o.line ? ` ${o.line}` : ''}
          </Message>
          <Text tone="muted">
            {o.issues.length > 0
              ? W.issueNext
              : next
                ? W.nextStep(nextLabel(next, read.pr))
                : W.allDone}
          </Text>
        </Stack>
      </Pane>
      <Pane title={W.topicsTitle}>
        <FactGrid
          items={[
            topic(
              T.steps,
              'steps',
              `${W.stepsTopic(done, steps.length, left?.title)}${o.issues.length > 0 ? ` ${W.stepsTopicIssues(o.issues.length)}` : ''}`,
            ),
            topic(T.jobs, 'jobs', W.jobsTopic(sized.jobs, sized.set)),
            topic(
              T.image,
              'image',
              layers !== undefined ? W.imageTopic(layers) : W.imageReading,
            ),
            topic(
              T.policy,
              'policy',
              changed.length === 0 ? W.policyAllDefault : W.policyChanged(changed),
            ),
          ]}
        />
      </Pane>
      <Pane title={W.factsTitle}>
        <FactGrid dense items={p.facts} />
      </Pane>
      <Pane title="Its runs">
        <Text>
          <TextLink to={repoRunsPath(r.full_name)}>Runs now</TextLink> and{' '}
          <TextLink to={repoRunsPath(r.full_name, true)}>finished runs</TextLink> of{' '}
          {r.name}.
        </Text>
      </Pane>
    </Stack>
  );
}

/** How many jobs crsp knows for the repository and how many have a size set by hand. */
function useJobSizeCounts(fullName: string): { jobs: number; set: number } {
  const client = useClient();
  const { result } = useLoad(
    () =>
      unwrap(
        client.GET('/api/v1/job-sizes', { params: { query: { repository: fullName } } }),
      ),
    [fullName],
  );
  if (result.state !== 'ready') return { jobs: 0, set: 0 };
  const items = result.data.items;
  return {
    jobs: items.length,
    set: items.filter((j) => j.override_console !== '').length,
  };
}

/** The "?" beside a step: why the step is there and what the person does, in the shared tip part (D761). */
function StepTip({ s }: { s: Step }) {
  const tip = { pool: W.poolTip, scan: W.scanTip, switch: W.switchTip }[s.id];
  return (
    <TermHelp term={s.title} answer={tip} to="/help">
      {W.tipLabel}
    </TermHelp>
  );
}

function SetupSteps({
  p,
  read,
  refresh,
}: {
  p: RepositoryParts;
  read: RepoRead;
  refresh: () => void;
}) {
  const { r } = p;
  const steps = stepsOf(read);
  const needs = p.needs;
  const open = openNeeds(needs).length;
  const jobCount = (needs?.items ?? []).reduce((n, x) => n + x.jobs.length, 0);
  const asksSwitch = (needs?.items ?? []).some((n) => n.action === 'change_workflow');
  const jobsPath = repoTabPath(r.full_name, 'jobs');
  const sentence = (s: Step): string => {
    switch (s.id) {
      case 'pool':
        return W.poolNow;
      case 'scan':
        return !scanned(needs) ? W.scanNever : W.scanOpen(open);
      case 'switch':
        return read.pr?.state === 'open' ? W.prOpenLine(read.pr.number) : W.switchNow;
    }
  };
  const doneLine = (s: Step): string =>
    s.id === 'pool'
      ? W.poolDoneLine
      : s.id === 'scan'
        ? W.scanDoneLine(jobCount)
        : read.pr?.state === 'merged'
          ? W.prMergedLine(read.pr.number)
          : W.switchDoneLine;
  const doneDetail = (s: Step): string =>
    s.id === 'pool'
      ? W.poolDone
      : s.id === 'scan'
        ? W.scanDone
        : read.pr?.state === 'merged'
          ? W.prMergedDetail(read.pr.number)
          : W.switchDone;
  const anchor: Record<Step['id'], string> = {
    pool: 'pool',
    scan: 'needs',
    switch: 'runs-on-pr',
  };
  const body = (s: Step): ReactNode => {
    switch (s.id) {
      case 'pool':
        return p.turnOn(W.poolTitle);
      case 'scan':
        return r.pool_on ? (
          <NeedsPane
            repositoryId={r.id}
            fullName={r.full_name}
            onScanned={p.reload}
            title={W.scanPaneTitle}
            bare
            onlyOpen
          />
        ) : null;
      case 'switch':
        // LOOK418 (D779): the pull request opened with Turn on: its state is read from the webhook; no second button to open it.
        if (read.pr?.state === 'open')
          return (
            <Message
              tone="needs-you"
              action={
                <ExternalButton href={read.pr.url}>{W.prOpenOnGithub}</ExternalButton>
              }
            >
              {W.prOpenLine(read.pr.number)}
            </Message>
          );
        return (
          <Stack>
            <RunsOnPrPane
              repositoryId={r.id}
              needed={asksSwitch}
              parts={switchParts(needs?.items ?? [])}
            />
          </Stack>
        );
    }
  };
  // LOOK418 (F9): "Set up. Nothing to do." only while the repository has no open issue (the Issues tab and Doctor count them).
  const allDone = steps.every((s) => s.state === 'done') && read.issues.length === 0;
  return (
    <Stack>
      {allDone ? <Text>{W.allSet}</Text> : null}
      {read.issues.length > 0 ? (
        <ElementProblems match={onRepository(r.full_name)} repo={r.full_name} />
      ) : null}
      {steps.map((s, i) => {
        const st = STEP_STATUS[s.state];
        if (s.state === 'done')
          return (
            <Stack key={s.id} gap="tight">
              <Cluster>
                <Status kind={st.kind} word={doneLine(s)} />
                <StepTip s={s} />
                {s.id === 'scan' ? <TextLink to={jobsPath}>{W.seeJobs}</TextLink> : null}
              </Cluster>
              <Disclosure summary={W.show}>
                <Text>{doneDetail(s)}</Text>
              </Disclosure>
            </Stack>
          );
        if (s.state === 'later' && !(s.id === 'switch' && asksSwitch))
          return (
            <Cluster key={s.id}>
              <Status kind={st.kind} word={st.word} />
              <Text>{`${s.title}. ${W.stepNeeds}`}</Text>
              <StepTip s={s} />
            </Cluster>
          );
        return (
          <Pane
            key={s.id}
            title={`${i + 1}. ${s.title}`}
            id={s.id === 'switch' ? undefined : anchor[s.id]}
          >
            <Stack>
              <Cluster>
                <Status kind={st.kind} word={st.word} />
                <Text>{sentence(s)}</Text>
                <StepTip s={s} />
                {s.id === 'scan' ? <TextLink to={jobsPath}>{W.seeJobs}</TextLink> : null}
              </Cluster>
              {body(s)}
            </Stack>
          </Pane>
        );
      })}
    </Stack>
  );
}

function JobsTab({ p }: { p: RepositoryParts }) {
  const { r } = p;
  return (
    <Stack>
      {r.pool_on ? (
        <NeedsPane
          repositoryId={r.id}
          fullName={r.full_name}
          onScanned={p.reload}
          title={W.needsTitle}
        />
      ) : null}
      <JobSizesPane fullName={r.full_name} />
    </Stack>
  );
}
