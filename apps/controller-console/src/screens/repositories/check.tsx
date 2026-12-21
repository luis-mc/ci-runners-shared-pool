// The shared Needs part (CRSP512; CRSP506, web-console 4.1): one repository's needs as rows (Ready, Fixable, Missing
// a runner, Not served, Can't tell), with a visible next step on every row that is not ready, one press to set a
// stale runs-on variable (CRSP505), the Add form of the machine's Runners tab opened and filled (LOOK393), Scan again, and the Switch to
// crsp runners pane when the workflows name runner labels themselves. Turn on the pool, Change pool and the
// repository page all draw it; the page passes data only (CORE-1 to CORE-7, UX-4, UX-6, UX-13, UX-30, UX-38). The
// server does every GitHub call. The words are in content.md, "Repository check words".
import {
  Button,
  CappedList,
  Cluster,
  Empty,
  ExternalButton,
  LinkButton,
  Message,
  Pane,
  Stack,
  Status,
  Table,
  Text,
  formatPast,
  useNow,
  type Column,
  type StatusKind,
} from '@crsp/ui';
import { useEffect, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { unwrap, useClient, type Schemas } from '../../api/api';
import { useCommand, useLoad } from '../../api/hooks';
import { useSession } from '../../auth/session';
import { TIMING } from '../../timing';
import { Load } from '../common';
import { GrantGuide } from '../GrantGuide';
import {
  addRunnerPath,
  needText,
  needsPath,
  needsWord,
  repairPath,
  type RepositoryNeed,
  type RepositoryNeeds,
} from './needs';
import { LAYER_WORDS, LayerStep, layerBusy } from './layerStep';
import { WHERE_PATH } from '../crsp/setup/repositories/repoWords';
import { RunsOnPrPane } from './RunsOnPr';
import { StuckRunsOffer } from './stuckRuns';

export type NeedFixResult = Schemas['RepositoryNeedFixResult'];
/** Every next step the controller can send (the generated contract enum). */
export type NeedAction = RepositoryNeed['action'];

/** The row of one need at the Needs step: its word, and the kind of its status mark. */
export type CheckRow =
  'ready' | 'adding' | 'fixable' | 'missing' | 'not-served' | 'cant-tell';

export const CHECK_WORDS: Record<CheckRow, { kind: StatusKind; word: string }> = {
  ready: { kind: 'ok', word: 'Ready' },
  adding: { kind: 'running', word: 'Getting ready' },
  fixable: { kind: 'waiting', word: 'Fixable' },
  missing: { kind: 'failed', word: 'Missing a runner' },
  'not-served': { kind: 'info', word: 'Not served' },
  'cant-tell': { kind: 'off', word: "Can't tell" },
};

/** Which row a need is. A runs-on the scan could not read is "Can't tell", never a guess. */
export function checkRow(n: RepositoryNeed): CheckRow {
  if (n.unresolved && n.labels.length === 0) return 'cant-tell';
  // crsp is already adding the layer: nothing waits for the user (LOOK115).
  if (layerBusy(n.layer)) return 'adding';
  switch (n.status) {
    case 'ready':
      return 'ready';
    case 'needs_runner':
      return 'missing';
    case 'not_served':
      return 'not-served';
    default:
      return 'fixable';
  }
}

/** A need whose jobs cannot start until it is fixed: the repository waits for it (Done is not shown). */
export const openFix = (n: RepositoryNeed): boolean =>
  (n.status === 'needs_fix' || n.status === 'needs_runner') && !layerBusy(n.layer);

/** What is missing, for the Why column: while crsp adds a layer the need says which layer, not the progress. */
export const whyText = (n: RepositoryNeed): string =>
  n.layer && layerBusy(n.layer)
    ? LAYER_WORDS.gettingReady(n.layer.id)
    : (n.problem ?? '');

/** The words of the next step of each action kind. A Record over the contract enum: a new kind cannot be forgotten. */
export const NEXT_STEP: Record<NeedAction, (n: RepositoryNeed) => string> = {
  none: () => 'Scan again',
  // LOOK418 (D781): crsp places and sizes runners itself; the need is a sentence, never a link to an Add form.
  // LOOK493: a runner is made on the machine's Runners tab (its suggestion panel), so the one step names that machine.
  add_runner: (n) =>
    n.add_runner?.machine_name
      ? `Open ${n.add_runner.machine_name} runners`
      : 'Add a machine',
  add_machine: () => 'Add a machine',
  fix_variables: () => 'Fix the labels and variables',
  fix_runner: () => 'Open Runners',
  change_workflow: () => 'Open Switch to crsp runners',
  hosted_fallback: () => 'Open Where jobs run',
  set_variable: (n) => `Set ${n.fix?.variable ?? n.variable ?? 'the variable'}`,
  add_layer: (n) => LAYER_WORDS.add(n.layer?.id ?? 'the'),
  rebuild_for_layer: (n) => LAYER_WORDS.rebuild(n.layer?.id ?? 'the'),
};

/** The words of one fix's answer. The fix starts no run; the runs that waited are offered after it (stuckRuns.tsx). */
export function fixWords(r: NeedFixResult): string {
  return `${r.variable} is now ${r.value}.`;
}

/** What is left before the jobs of these repositories can start, in one sentence; undefined when nothing is. */
export function leftWords(
  open: readonly { fullName: string; need: RepositoryNeed }[],
): string | undefined {
  if (open.length === 0) return undefined;
  const first = open[0]!;
  const step = NEXT_STEP[first.need.action](first.need);
  const more = open.length - 1;
  return more === 0
    ? `1 fix is left: ${step} in ${first.fullName}.`
    : `${open.length} fixes are left. Next: ${step} in ${first.fullName}.`;
}

/**
 * What the next pull request does and what the user fixes in crsp, from the open needs (CRSP709). A need that asks for
 * the workflow change is the pull request's part (its server sentence names it, for example the database service);
 * any other open need is a runner or variable fault the user fixes in crsp, not in the repository.
 */
export function switchParts(items: readonly RepositoryNeed[]): {
  pullRequest: string[];
  inCrsp: string[];
} {
  const pullRequest: string[] = [];
  const inCrsp: string[] = [];
  for (const n of items) {
    if (n.status === 'ready' || layerBusy(n.layer)) continue;
    if (n.action === 'change_workflow') {
      const line = n.problem ?? needText(n);
      if (!pullRequest.includes(line)) pullRequest.push(line);
    } else if (n.action !== 'none') {
      inCrsp.push(`${needText(n)}: ${NEXT_STEP[n.action](n)}`);
    }
  }
  return { pullRequest, inCrsp };
}

/** The id of the Switch to crsp runners pane of one repository. */
export const switchPaneId = (repositoryId: number, page: boolean) =>
  page ? 'runs-on-pr' : `runs-on-pr-${repositoryId}`;

/** The next step of one need: a button or link for every action kind the controller sends (never a blank cell). */
export function NextAction({
  n,
  r,
  back,
  fixing,
  onFix,
  onCheck,
  checking,
  switchId,
  onNeeds,
}: {
  n: RepositoryNeed;
  r: { id: number; fullName: string };
  /** Where a wizard opened from here comes back to. */
  back: string;
  /** The need whose fix runs now, if any. */
  fixing: string | undefined;
  onFix: (needId: string) => void;
  onCheck: () => void;
  checking: boolean;
  switchId: string;
  /** A layer press answered with the needs as they are now. */
  onNeeds?: ((needs: RepositoryNeeds) => void) | undefined;
}): ReactNode {
  const navigate = useNavigate();
  const session = useSession();
  const admin = session.can('admin');
  const word = NEXT_STEP[n.action](n);
  if (n.status === 'ready' && n.action === 'none') return null;
  // crsp is adding the layer itself: progress and time, no button, never Scan again (CRSP629).
  if (n.layer && layerBusy(n.layer))
    return (
      <LayerStep
        repositoryId={r.id}
        needId={n.id}
        layer={n.layer}
        blocked={fixing !== undefined ? 'Another fix is running.' : undefined}
        onNeeds={onNeeds}
      />
    );
  switch (n.action) {
    case 'set_variable':
      return (
        <Button
          onPress={() => onFix(n.id)}
          busy={fixing === n.id}
          busyLabel={`Setting ${n.fix?.variable ?? n.variable ?? 'the variable'}`}
          disabled={!admin || (fixing !== undefined && fixing !== n.id)}
          reason={admin ? 'Another fix is running.' : session.whyNot('admin')}
        >
          {word}
        </Button>
      );
    case 'add_layer':
    case 'rebuild_for_layer':
      return n.layer ? (
        <LayerStep
          repositoryId={r.id}
          needId={n.id}
          layer={n.layer}
          blocked={fixing !== undefined ? 'Another fix is running.' : undefined}
          onNeeds={onNeeds}
        />
      ) : null;
    case 'add_runner':
      // LOOK493: the one step is the machine's Runners tab, where its suggestion panel makes the runner; no machine yet: Add a machine.
      return (
        <LinkButton
          to={
            n.add_runner?.machine_id ? addRunnerPath(n.add_runner) : '/pool/machines/add'
          }
        >
          {word}
        </LinkButton>
      );
    case 'add_machine':
      return <LinkButton to="/pool/machines/add">{word}</LinkButton>;
    case 'fix_variables':
      return (
        <Button
          disabled={!admin}
          reason={session.whyNot('admin')}
          onPress={() => void navigate(repairPath(r.id, r.fullName, back))}
        >
          {word}
        </Button>
      );
    case 'fix_runner':
      return <LinkButton to="/pool/runners">{word}</LinkButton>;
    case 'change_workflow':
      return (
        <Button
          onPress={() => {
            // On the Jobs tab the Switch pane is a step of Setup steps (LOOK429, D758): go there.
            const pane = document.getElementById(switchId);
            if (pane) pane.scrollIntoView?.({ block: 'start' });
            else void navigate(`/pool/repositories/${r.fullName}?tab=steps#${switchId}`);
          }}
        >
          {word}
        </Button>
      );
    case 'hosted_fallback':
      return <LinkButton to={WHERE_PATH}>{word}</LinkButton>;
    case 'none':
      return (
        <Button
          onPress={onCheck}
          busy={checking}
          busyLabel="Scanning"
          disabled={!admin}
          reason={session.whyNot('admin')}
        >
          {word}
        </Button>
      );
  }
}

/** What the part tells the page: the needs as read, and the needs that still wait for a fix. */
export interface NeedsReport {
  repositoryId: number;
  fullName: string;
  /** Absent when the needs could not be read: nothing is known to wait, and the part says why. */
  needs?: RepositoryNeeds | undefined;
  open: RepositoryNeed[];
  /** Runs offered after a label fix and not started: the page must not call the repository done while any is left. */
  runsLeft?: number | undefined;
}

/**
 * The shared Needs part: one Pane with the rows of one repository's needs and the next step of each, then the Switch
 * to crsp runners pane when a row asks to change the workflow. `page` draws it on the repository page (the pane
 * "What this repository needs", with when it was scanned and Scan again); otherwise it is a wizard step (the pane
 * named after the repository, with Scan again).
 */
export function NeedsCheck({
  repositoryId,
  fullName,
  back,
  page = false,
  onNeeds,
  onChanged,
  scanOnOpen = false,
  asOn = false,
  title,
  hideSwitch = false,
  bare = false,
  onlyOpen = false,
}: {
  /** LOOK411 (D759): list only the jobs that have no runner; with none, the table is not drawn. */
  onlyOpen?: boolean | undefined;
  /** LOOK397: drawn inside a step of the repository page, which has its own frame, title and `needs` anchor. */
  bare?: boolean | undefined;
  repositoryId: number;
  fullName: string;
  /** LOOK397: the pane's title on the repository page (the Setup steps tab names the pane after what it found). */
  title?: string | undefined;
  /** LOOK397: the Switch to crsp runners pane is its own step on the repository page, so this part leaves it out. */
  hideSwitch?: boolean | undefined;
  /** Where a wizard opened from a row comes back to. */
  back?: string | undefined;
  page?: boolean | undefined;
  /** Read the workflow files first (the Check step of Turn on, CRSP514): the needs are told once the scan ends. */
  scanOnOpen?: boolean | undefined;
  /** Judge the repository as if its pool were on (the Review of Turn on, CRSP630). */
  asOn?: boolean | undefined;
  /** The needs were read or changed. */
  onNeeds?: ((r: NeedsReport) => void) | undefined;
  /** A scan or a fix ran: the page may read the repository again. */
  onChanged?: (() => void) | undefined;
}) {
  const client = useClient();
  const session = useSession();
  const now = useNow();
  const { result, reload } = useLoad(
    (signal) =>
      unwrap(
        client.GET('/api/v1/repositories/{repositoryId}/needs', {
          params: { path: { repositoryId }, query: { as_on: asOn } },
          signal,
        }),
      ),
    [repositoryId],
  );
  const [fresh, setFresh] = useState<RepositoryNeeds | undefined>(undefined);
  const [answer, setAnswer] = useState<NeedFixResult | undefined>(undefined);
  const [fixing, setFixing] = useState<string | undefined>(undefined);
  // The press of a fix counts, so the offer of its runs is read again after each one.
  const [fixes, setFixes] = useState(0);
  const [runs, setRuns] = useState({ left: 0, failed: false });
  const runsLeft = runs.failed ? runs.left : 0;
  const fix = useCommand(async (needId: string) => {
    setFixing(needId);
    setAnswer(undefined);
    try {
      const out = await unwrap(
        client.POST('/api/v1/repositories/{repositoryId}/needs/{needId}/fix', {
          params: { path: { repositoryId, needId } },
        }),
      );
      setAnswer(out);
      setFresh(out.needs);
      setFixes((n) => n + 1);
      setRuns({ left: 0, failed: false });
      onChanged?.();
    } finally {
      setFixing(undefined);
    }
  });
  const scan = useCommand(async () => {
    const out = await unwrap(
      client.POST('/api/v1/repositories/{repositoryId}/needs/scan', {
        params: { path: { repositoryId }, query: { as_on: asOn } },
      }),
    );
    setAnswer(undefined);
    setFresh(out);
    onChanged?.();
  });
  const [scanned, setScanned] = useState(!scanOnOpen);
  useEffect(() => {
    if (!scanOnOpen) return;
    void scan.run().finally(() => setScanned(true));
    // One scan when the step opens; Scan again runs the next one.
  }, [repositoryId]);
  const loaded = result.state === 'ready' ? result.data : undefined;
  const data = fresh ?? loaded;
  const unread = !data && result.state === 'failed';
  useEffect(() => {
    if (!scanned) return;
    if (data)
      onNeeds?.({
        repositoryId,
        fullName,
        needs: data,
        open: data.items.filter(openFix),
        runsLeft,
      });
    else if (unread) onNeeds?.({ repositoryId, fullName, open: [] });
    // The page's callback may change on every render; the needs are what matter.
  }, [data, unread, scanned, runsLeft]);

  // A layer being added or checked: ask the needs again until the server says it is done.
  const layerWorking = data?.items.some((n) => layerBusy(n.layer)) ?? false;
  useEffect(() => {
    if (!layerWorking) return;
    const t = setTimeout(() => {
      unwrap(
        client.GET('/api/v1/repositories/{repositoryId}/needs', {
          params: { path: { repositoryId }, query: { as_on: asOn } },
        }),
      )
        .then((out) => {
          setFresh(out);
          onChanged?.();
        })
        .catch(() => undefined);
    }, TIMING.layerPollMs);
    return () => clearTimeout(t);
  }, [layerWorking, data]);

  // The server rescans on its own when the switch pull request is merged or closed (CRSP709): the page reads the
  // needs again now and then, without a scan, so the rows follow without a press of Scan again.
  useEffect(() => {
    if (!page || scan.busy || fix.busy) return;
    const t = setInterval(() => {
      unwrap(
        client.GET('/api/v1/repositories/{repositoryId}/needs', {
          params: { path: { repositoryId }, query: { as_on: asOn } },
        }),
      )
        .then((out) => {
          setFresh((old) => (old && old.scanned_at === out.scanned_at ? old : out));
          onChanged?.();
        })
        .catch(() => undefined);
    }, TIMING.needsReadMs);
    return () => clearInterval(t);
  }, [page, repositoryId, asOn, scan.busy, fix.busy]);

  const admin = session.can('admin');
  const backTo = back ?? needsPath(fullName);
  const switchId = switchPaneId(repositoryId, page);
  const again = (
    <Button
      onPress={() => void scan.run()}
      busy={scan.busy}
      busyLabel="Scanning"
      disabled={!admin}
      reason={session.whyNot('admin')}
    >
      Scan again
    </Button>
  );
  const who = { id: repositoryId, fullName };
  const cols: Column<RepositoryNeed>[] = [
    {
      id: 'needs',
      header: 'Needs',
      cell: (n) => needText(n),
      sort: (n) => needText(n),
      kind: 'grow',
      grow: 2,
    },
    {
      id: 'jobs',
      header: 'Jobs',
      cell: (n) => (
        <CappedList items={n.jobs.map((j) => `${j.workflow}:${j.line} ${j.job}`)} />
      ),
      kind: 'grow',
      grow: 2,
    },
    {
      id: 'served',
      header: 'Served by',
      cell: (n) => (n.served_by.length > 0 ? n.served_by.join(', ') : 'Nobody'),
      kind: 'grow',
      secondary: true,
    },
    {
      id: 'status',
      header: 'Status',
      cell: (n) => <Status {...CHECK_WORDS[checkRow(n)]} />,
    },
    {
      id: 'why',
      header: 'Why',
      cell: (n) => whyText(n),
      kind: 'grow',
      grow: 2,
      secondary: true,
    },
    {
      id: 'next',
      header: 'Next step',
      cell: (n) => (
        <NextAction
          n={n}
          r={who}
          back={backTo}
          fixing={fixing}
          onFix={(id) => void fix.run(id)}
          onCheck={() => void scan.run()}
          checking={scan.busy}
          switchId={switchId}
          onNeeds={setFresh}
        />
      ),
    },
  ];
  const switchApplies = data?.items.some((n) => n.action === 'change_workflow') ?? false;
  const frame = (body: ReactNode) =>
    bare ? (
      <>{body}</>
    ) : (
      <Pane
        title={page ? (title ?? 'What this repository needs') : fullName}
        {...(page ? { id: 'needs' } : {})}
      >
        {body}
      </Pane>
    );
  return (
    <>
      {frame(
        <Load result={result} what="what the repository needs" reload={reload}>
          {() => {
            if (!data) return null;
            const rows = data.items.map(checkRow);
            const shown = onlyOpen ? data.items.filter(openFix) : data.items;
            const allReady =
              rows.length > 0 && rows.every((x) => x === 'ready') && runs.left === 0;
            const open = data.items.filter(openFix);
            return (
              <Stack>
                {!scanned ? (
                  <Text tone="muted">{`Reading the workflow files of ${fullName}`}</Text>
                ) : null}
                {page && !bare ? (
                  <Cluster>
                    <Status {...needsWord(data.status)} />
                    <Text tone="muted">
                      {data.scanned_at
                        ? `Checked ${formatPast(data.scanned_at, now)}.`
                        : 'Not checked yet.'}
                    </Text>
                  </Cluster>
                ) : null}
                {page && bare && data.scanned_at ? (
                  <Text tone="muted">{`Checked ${formatPast(data.scanned_at, now)}.`}</Text>
                ) : null}
                {data.error ? (
                  <Message tone="problem">
                    {`The last scan could not read the workflow files. ${data.error}`}
                  </Message>
                ) : null}
                {scan.error ? (
                  <Message tone="problem">{`Could not scan. ${scan.error}`}</Message>
                ) : null}
                {!page && scanned && data.status === 'not_scanned' ? (
                  <Message tone="note">
                    {
                      "Can't tell yet: this repository has not been scanned. Press Scan again."
                    }
                  </Message>
                ) : null}
                {allReady && !bare ? (
                  <Message tone="done">
                    Every job of this repository has a runner.
                  </Message>
                ) : null}
                {open.length > 0 && !bare ? (
                  <Message tone="needs-you">
                    {open.length === 1
                      ? 'The jobs of this repository wait for 1 fix. Its next step is in the row.'
                      : `The jobs of this repository wait for ${open.length} fixes. Each next step is in its row.`}
                  </Message>
                ) : null}
                {answer?.outcome === 'fixed' ? (
                  <Message tone="done">{fixWords(answer)}</Message>
                ) : null}
                {answer?.outcome === 'needs_permission' ? (
                  <Stack>
                    <Message tone="needs-you">
                      {`crsp may not change this repository's variables. Give the GitHub App the Variables permission, Read and write, and accept it on the installation. Then press Set ${answer.variable} again.`}
                    </Message>
                    <GrantGuide
                      permissions={['actions_variables']}
                      repositoryId={repositoryId}
                    />
                  </Stack>
                ) : null}
                {answer?.outcome === 'fixed' ? (
                  <StuckRunsOffer
                    key={fixes}
                    repositoryId={repositoryId}
                    onLeft={(left, failed) => setRuns({ left, failed })}
                  />
                ) : null}
                {fix.error ? (
                  <Message tone="problem">{`Could not set the variable. ${fix.error}`}</Message>
                ) : null}
                {page && data.status === 'not_scanned' && data.items.length === 0 ? (
                  <Empty
                    title="This repository has not been scanned yet. Scan it to read its workflow files and see what its jobs need."
                    action={again}
                  />
                ) : (
                  <>
                    {data.items.length === 0 && data.status !== 'not_scanned' ? (
                      <Text>No job in the workflow files asks for a runner.</Text>
                    ) : null}
                    {shown.length > 0 ? (
                      <Table
                        caption={
                          onlyOpen
                            ? `Jobs of ${data.full_name} without a runner`
                            : `What ${data.full_name} needs`
                        }
                        columns={cols}
                        rows={shown}
                        rowKey={(n) => n.id}
                      />
                    ) : null}
                    <Cluster>
                      {again}
                      {!page && data.actions_url ? (
                        <ExternalButton href={data.actions_url}>
                          Open its Actions page on GitHub
                        </ExternalButton>
                      ) : null}
                    </Cluster>
                  </>
                )}
              </Stack>
            );
          }}
        </Load>,
      )}
      {switchApplies && !hideSwitch ? (
        <RunsOnPrPane
          repositoryId={repositoryId}
          id={switchId}
          needed
          parts={switchParts(data?.items ?? [])}
        />
      ) : null}
    </>
  );
}

/** The Needs step of a wizard for one repository (Turn on the pool, Change pool). */
export function RepositoryCheck(props: {
  repositoryId: number;
  fullName: string;
  back: string;
  onNeeds?: ((r: NeedsReport) => void) | undefined;
  scanOnOpen?: boolean | undefined;
  asOn?: boolean | undefined;
}) {
  return <NeedsCheck {...props} />;
}

/** The "What this repository needs" pane of a repository's page: the shared part, with Scan again. */
export function NeedsPane({
  repositoryId,
  fullName,
  onScanned,
  onNeeds,
  title,
  bare,
  onlyOpen,
}: {
  title?: string | undefined;
  bare?: boolean | undefined;
  /** LOOK411 (D759): only the jobs that have no runner. */
  onlyOpen?: boolean | undefined;
  repositoryId: number;
  fullName: string;
  /** The needs changed (a scan ran): the page may read the repository again. */
  onScanned?: (() => void) | undefined;
  onNeeds?: ((r: NeedsReport) => void) | undefined;
}) {
  return (
    <NeedsCheck
      repositoryId={repositoryId}
      fullName={fullName}
      page
      title={title}
      hideSwitch
      bare={bare}
      onlyOpen={onlyOpen ?? false}
      onNeeds={onNeeds}
      onChanged={onScanned}
    />
  );
}
