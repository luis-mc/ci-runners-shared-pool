// LOOK397 (owner D726), LOOK456 to LOOK459 (D694, D816, D817, D818): the repository page as one tab per topic, the rule the machine page
// follows (D725). The head stays above the tabs on every tab. The tab is in the address (`?tab=`, Overview when it is missing; the
// old tab names steps, image and policy and the anchors #needs, #runs-on-pr and #hosted-fallback open the tab that took them over).
// The form state lives in the page body, so a tab switch loses nothing.
//   Overview:  one plain sentence of the state, the one next step as a button, and the setup steps: turn on the pool, check what the
//              jobs need, switch the workflows (a done step is one line, LOOK411, D758).
//   Jobs:      what the jobs need (the needs table) and the job sizes, read only.
//   Settings:  Policy and Image, never folded (D818). About: the facts. No Activity tab (D817): the runs of a repository are in Pool.
//   Issues:    the last tab (D694); its label has the count (`issuesLabel`).
import {
  Cluster,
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
import { ImageTab } from '../../../repositories/ImageTab';
import { JobSizesPane } from '../../../repositories/JobSizes';
import { NeedsPane, switchParts } from '../../../repositories/check';
import { PolicyTab } from '../../../repositories/PolicyTab';
import {
  poolOffWhy,
  type RepositoryParts as ConsoleParts,
} from '../../../repositories/Repositories';
import { RunsOnPrPane } from '../../../repositories/RunsOnPr';
import { issuesLabel } from '../../common/pageTabs';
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

/** LOOK456 (D816): the old tab names land on the tab that took them over. */
const LEGACY_TAB: Record<string, RepoTab> = {
  steps: 'overview',
  image: 'settings',
  policy: 'settings',
  activity: 'overview',
};

/** The tab the address names; the old anchors open the tab that holds them. */
function useRepoTab(): RepoTab {
  const [query] = useSearchParams();
  const { hash } = useLocation();
  const asked = REPO_TABS.find((t) => t === query.get('tab'));
  if (asked) return asked;
  const old = LEGACY_TAB[query.get('tab') ?? ''];
  if (old) return old;
  if (hash.startsWith('#problem-')) return 'issues';
  if (hash === '#runs-on-pr') return 'overview';
  if (hash === '#needs') return 'jobs';
  if (hash === '#hosted-fallback') return 'settings';
  return 'overview';
}

/** What the page reads besides the repository and its needs: whether a workflow line still needs the switch. */
function useRepoRead(p: RepositoryParts): { read: RepoRead } {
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
  const { read } = useRepoRead(p);
  return (
    <>
      {p.header}
      <Tabs
        label={T.label}
        tabs={REPO_TABS.map((t) =>
          t === 'issues'
            ? {
                id: t,
                label: issuesLabel(read.issues.length),
                tone: read.issues.length > 0 ? ('problem' as const) : undefined,
              }
            : { id: t, label: T[t] },
        )}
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
      {tab === 'jobs' ? <JobsTab p={p} /> : null}
      {tab === 'settings' ? (
        <Stack>
          {p.policyFrame(<PolicyTab r={p.r} f={p.form} />)}
          <ImageTab repositoryId={p.r.id} />
          {p.policyBar}
        </Stack>
      ) : null}
      {tab === 'about' ? (
        <Pane title={W.factsTitle}>
          <FactGrid dense items={p.facts} />
        </Pane>
      ) : null}
      {tab === 'issues' ? (
        <ElementProblems
          match={onRepository(p.r.full_name)}
          repo={p.r.full_name}
          title={W.issuesTitle}
          emptyText={W.issuesEmpty}
        />
      ) : null}
      {p.dialogs}
    </>
  );
}

function Overview({ p, read }: { p: RepositoryParts; read: RepoRead }) {
  const { r } = p;
  const o = overviewOf(read);
  const next = o.next;
  const action: ReactNode =
    o.issues.length > 0 ? (
      <LinkButton to={repoTabPath(r.full_name, 'issues')}>{W.issueFix}</LinkButton>
    ) : next ? (
      next.id === 'pool' ? (
        p.turnOn(nextLabel(next), 'primary')
      ) : (
        <LinkButton to="#steps">{nextLabel(next, read.pr)}</LinkButton>
      )
    ) : undefined;
  // LOOK456 (D816): the Overview is what is happening now: the state, the one next step, and the setup steps under it.
  return (
    <Stack>
      {p.polling}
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
      <div id="steps">
        <SetupSteps p={p} read={read} />
      </div>
    </Stack>
  );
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

function SetupSteps({ p, read }: { p: RepositoryParts; read: RepoRead }) {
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
  const anchor: Record<Step['id'], string> = {
    pool: 'pool',
    scan: 'needs',
    switch: 'runs-on-pr',
  };
  const body = (s: Step): ReactNode => {
    switch (s.id) {
      case 'pool':
        // UX-4, LOOK454: the Now line above has the one Turn on button; the step says no second one.
        return null;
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
      {steps.map((s, i) => {
        const st = STEP_STATUS[s.state];
        if (s.state === 'done')
          return (
            // LOOK452 (#421, #422): a done step is one line. The Show fold repeated the line in other words; the ? keeps the
            // help, and only a merged pull request adds a fact of its own.
            <Cluster key={s.id}>
              <Status kind={st.kind} word={doneLine(s)} />
              <StepTip s={s} />
              {s.id === 'scan' ? <TextLink to={jobsPath}>{W.seeJobs}</TextLink> : null}
              {s.id === 'switch' && read.pr?.state === 'merged' ? (
                <Text>{W.prMergedDetail(read.pr.number)}</Text>
              ) : null}
            </Cluster>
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
