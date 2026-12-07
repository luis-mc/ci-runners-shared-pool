// LOOK213: the two setup wizards of Setup > Repositories, short on purpose: Add a repository and Remove a repository.
// Three steps each (the choice, the work, Done) and few words. The step, lock, Stop and busy state come from the shared
// `Wizard`; the work is drawn as the shared `JobLog` (one log step per step of the operation), never as a hand-made
// list. States (`?wizard=`): first-run, running, paused, stopped, failed, done, done-after-reload. Demo data only.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ChoiceField,
  JobLog,
  Message,
  Page,
  PageHeader,
  Wizard,
  type JobLogStepData,
  type StatusKind,
  type WizardPhase,
} from '@crsp/ui';
import { repoShort } from './data';
import { REPOSITORIES_PATH, repositoryPath } from './places';
import { NEW_REPOS } from './setup6';
import { addRepo, removeRepo, useStore } from './store';
import { SETUP_WORDS as W } from './words';

export type OpKind = 'add' | 'remove';
/** The states the Examples page lists, in the order of a wizard's life. */
export const WIZARD_PHASES = [
  'first-run',
  'running',
  'paused',
  'stopped',
  'failed',
  'done',
  'done-after-reload',
] as const;
export type OpPhase = (typeof WIZARD_PHASES)[number];

interface OpStep {
  name: string;
  secs: number;
  /** The log lines of the step; the last one is the one that closes it. */
  lines: readonly string[];
  /** The error line when this step fails. */
  error: string;
  /** The step waits for the person (paused). */
  waits?: boolean;
}

const addSteps = (repo: string): readonly OpStep[] => [
  {
    name: 'Check access',
    secs: 2,
    lines: [
      `GET /repos/${repo}`,
      'The crsp App is installed on this repository.',
      'Permission: write workflow files. OK.',
    ],
    error: 'The crsp App cannot read this repository: GitHub answered 404.',
  },
  {
    name: 'Write workflow change',
    secs: 2,
    lines: [
      `Branch crsp/use-pool created from main.`,
      'ci.yml line 14: runs-on: ubuntu-latest -> runs-on: [self-hosted, crsp-pool, linux]',
      'Committed 1 file.',
    ],
    error: 'Branch protection refused the push to crsp/use-pool.',
  },
  {
    name: 'Open pull request',
    secs: 2,
    lines: [`POST /repos/${repo}/pulls`, 'Pull request opened: "Run on the crsp pool".'],
    error: 'GitHub answered 403: the crsp App cannot open pull requests here.',
  },
  {
    name: 'Wait for merge',
    secs: 0,
    waits: true,
    lines: [
      'Waiting for the pull request to be merged.',
      'Merged by luis-mc. Jobs of this repository use the pool.',
    ],
    error: 'The pull request was closed without a merge.',
  },
];

const removeSteps = (repo: string): readonly OpStep[] => [
  {
    name: 'Check access',
    secs: 2,
    lines: [`GET /repos/${repo}`, 'The crsp App is installed on this repository.'],
    error: 'The crsp App cannot read this repository: GitHub answered 404.',
  },
  {
    name: 'Let running jobs finish',
    secs: 0,
    waits: true,
    lines: [
      'New jobs go to GitHub-hosted runners from now on.',
      'Waiting for 1 running job to end.',
      'No job runs on the pool now.',
    ],
    error: 'A job did not end in 10 minutes.',
  },
  {
    name: 'Take off the pool',
    secs: 2,
    lines: [
      'Repository removed from the pool list.',
      'Its runners keep serving other repositories.',
    ],
    error: 'The controller did not answer. Nothing was changed.',
  },
  {
    name: 'Open pull request',
    secs: 2,
    lines: [
      'ci.yml line 14: runs-on: [self-hosted, crsp-pool, linux] -> runs-on: ubuntu-latest',
      'Pull request opened: "Run on GitHub-hosted runners".',
    ],
    error: 'GitHub answered 403: the crsp App cannot open pull requests here.',
  },
];

const stepsOf = (kind: OpKind, repo: string) =>
  kind === 'add' ? addSteps(repo) : removeSteps(repo);

interface OpState {
  phase: OpPhase;
  /** The index of the step that works, waits, stopped or failed; the step count when done. */
  at: number;
  stopping: boolean;
}

/** Where a wizard opened at a given state stands. */
function stateAt(kind: OpKind, phase: OpPhase): OpState {
  const n = stepsOf(kind, 'x/x').length;
  const waitAt = stepsOf(kind, 'x/x').findIndex((s) => s.waits);
  switch (phase) {
    case 'running':
      return { phase, at: 1, stopping: false };
    case 'paused':
      return { phase, at: waitAt, stopping: false };
    case 'stopped':
      return { phase, at: 1, stopping: false };
    case 'failed':
      return { phase, at: kind === 'add' ? 2 : n - 1, stopping: false };
    case 'done':
    case 'done-after-reload':
      return { phase, at: n, stopping: false };
    default:
      return { phase: 'first-run', at: 0, stopping: false };
  }
}

const KINDS: Record<OpPhase, StatusKind> = {
  'first-run': 'off',
  running: 'running',
  paused: 'waiting',
  stopped: 'off',
  failed: 'failed',
  done: 'ok',
  'done-after-reload': 'ok',
};
const WORD: Record<OpPhase, string> = {
  'first-run': 'not started',
  running: 'running',
  paused: 'waiting for you',
  stopped: 'stopped',
  failed: 'failed',
  done: 'done',
  'done-after-reload': 'done',
};

const pad = (n: number) => String(n).padStart(2, '0');
const ts = (i: number) => `2026-12-07T14:0${Math.floor(i / 60)}:${pad(i % 60)}Z`;

/** The operation as the shared JobLog's steps: one log step per step of the work. */
function logOf(kind: OpKind, repo: string, s: OpState): JobLogStepData[] {
  let tick = 0;
  return stepsOf(kind, repo).map((st, i) => {
    const mk = (texts: readonly string[], errorAt?: number) => {
      const items = texts.map((text, k) => {
        tick += 1;
        const kindOf =
          errorAt === k
            ? ('error' as const)
            : text.startsWith('Stopped')
              ? ('warning' as const)
              : ('plain' as const);
        return {
          type: 'line' as const,
          line: { no: k + 1, ts: ts(tick), kind: kindOf, text },
        };
      });
      return {
        items,
        lineCount: items.length,
        ...(errorAt !== undefined ? { errorNo: errorAt + 1 } : {}),
      };
    };
    const base = { n: i + 1, name: st.name };
    if (s.phase === 'first-run' || i > s.at)
      return {
        ...base,
        kind: 'off',
        stateWord: 'not started',
        time: 'not started',
        items: [],
        lineCount: 0,
      };
    if (i < s.at || s.at >= stepsOf(kind, repo).length)
      return {
        ...base,
        kind: 'ok',
        stateWord: 'passed',
        time: st.waits ? 'on you' : `${st.secs} s`,
        ...mk(st.lines),
      };
    // The step at `at`.
    if (s.phase === 'failed')
      return {
        ...base,
        kind: 'failed',
        stateWord: 'failed',
        time: 'failed',
        ...mk([...st.lines.slice(0, -1), st.error], st.lines.length - 1),
      };
    if (s.phase === 'stopped')
      return {
        ...base,
        kind: 'off',
        stateWord: 'stopped',
        time: 'stopped',
        ...mk([...st.lines.slice(0, 1), 'Stopped by you before this step went on.']),
      };
    if (s.phase === 'paused')
      return {
        ...base,
        kind: 'waiting',
        stateWord: 'waiting',
        time: 'waiting',
        ...mk(st.lines.slice(0, st.waits ? 1 : -1)),
      };
    return {
      ...base,
      kind: 'running',
      stateWord: 'running',
      time: 'running',
      ...mk(st.lines.slice(0, -1)),
    };
  });
}

const phaseOf = (p: OpPhase): WizardPhase => p;

function OpWizard({
  kind,
  repo,
  initial,
}: {
  kind: OpKind;
  repo: string;
  initial: OpPhase;
}) {
  const nav = useNavigate();
  const [search] = useSearchParams();
  const held = search.get('pause') === '1';
  const [st, setSt] = useState<OpState>(() => stateAt(kind, initial));
  const [pick, setPick] = useState(repo);
  const store = useStore();
  const steps = useMemo(() => stepsOf(kind, pick), [kind, pick]);
  const free = NEW_REPOS.filter((r) => !store.repos[r]?.added || r === repo);
  const done = useRef(initial === 'done');

  // The demo work: one step every two seconds; a step that waits for you pauses the wizard.
  useEffect(() => {
    if (st.phase !== 'running' || held) return undefined;
    const step = steps[st.at];
    if (!step) return undefined;
    const id = window.setTimeout(
      () => {
        if (st.stopping) return setSt({ phase: 'stopped', at: st.at, stopping: false });
        const next = st.at + 1;
        if (next >= steps.length)
          return setSt({ phase: 'done', at: next, stopping: false });
        setSt({
          phase: steps[next]?.waits ? 'paused' : 'running',
          at: next,
          stopping: false,
        });
      },
      Math.max(step.secs, 1) * 700,
    );
    return () => window.clearTimeout(id);
  }, [st, steps, held]);

  // What the operation changes, once, when it is done by the work (not when an example opens already done).
  useEffect(() => {
    if (st.phase !== 'done' || done.current) return;
    done.current = true;
    if (kind === 'add') addRepo(pick, 'pr');
    else removeRepo(pick);
  }, [st.phase, kind, pick]);

  const first = st.phase === 'first-run';
  const w = kind === 'add';
  const log = logOf(kind, pick, st);
  const name = w
    ? `Add ${repoShort(pick)} to the pool`
    : `Remove ${repoShort(pick)} from the pool`;
  const stepWord = (i: number) => steps[i]?.name ?? '';
  const canStop = st.phase === 'running' && !steps[st.at]?.waits;
  const unavailable = w && free.length === 0;

  return (
    <Wizard
      name={name}
      steps={w ? ['Repository', 'Add', 'Done'] : ['Review', 'Remove', 'Done']}
      current={first ? 0 : 1}
      phase={phaseOf(st.phase)}
      firstStep={-1}
      {...(st.phase === 'failed' ? { failedAt: 1 } : {})}
      guide={first ? (w ? W.addGuide : W.removeGuide) : undefined}
      stateNote={st.phase === 'done-after-reload' ? W.reloadNote : undefined}
      progress={{
        text: `${stepWord(st.at)}: ${st.at + 1} of ${steps.length}`,
        value: st.at,
        max: steps.length,
      }}
      canStop={canStop}
      stopping={st.stopping}
      onStop={() => setSt({ ...st, stopping: true })}
      backLabel={first ? W.cancel : undefined}
      onBack={() =>
        first ? void nav(REPOSITORIES_PATH) : setSt(stateAt(kind, 'first-run'))
      }
      primary={{
        label: w ? W.addStart : W.removeStart,
        busyLabel: w ? 'Adding' : 'Removing',
        onPress: () => setSt({ phase: 'running', at: 0, stopping: false }),
        disabled: unavailable,
        reason: unavailable ? W.addNone : undefined,
      }}
      endPrimary={{
        label: st.phase === 'paused' ? (w ? W.merged : W.checkAgain) : W.continue,
        onPress: () => {
          const next = st.phase === 'paused' ? st.at + 1 : st.at;
          if (next >= steps.length) setSt({ phase: 'done', at: next, stopping: false });
          else
            setSt({
              phase: steps[next]?.waits ? 'paused' : 'running',
              at: next,
              stopping: false,
            });
        },
      }}
      onTryAgain={() => setSt({ phase: 'running', at: st.at, stopping: false })}
      donePrimary={{
        label: w ? `Open ${repoShort(pick)}` : W.back,
        onPress: () => void nav(w ? repositoryPath(pick) : REPOSITORIES_PATH),
      }}
      onStartAgain={() => setSt(stateAt(kind, 'first-run'))}
    >
      {first ? (
        w ? (
          <ChoiceField
            label={W.addRepo}
            value={pick}
            onChange={setPick}
            choices={free.map((r) => ({ value: r, label: r }))}
          />
        ) : (
          <p className="ds-text">{W.removeFacts}</p>
        )
      ) : (
        <>
          {st.phase === 'paused' ? (
            <Message tone="note" dismissible={false}>
              {w ? W.pausedAdd : W.pausedRemove}
            </Message>
          ) : null}
          {st.phase === 'stopped' ? (
            <Message tone="note" dismissible={false}>
              {W.stoppedNote}
            </Message>
          ) : null}
          {st.phase === 'failed' ? (
            <Message tone="problem">{W.failedNote}</Message>
          ) : null}
          {st.phase === 'done' || st.phase === 'done-after-reload' ? (
            <Message tone="done" dismissible={false}>
              {repoShort(pick)} {w ? W.addDone : W.removeDone}
            </Message>
          ) : null}
          <JobLog
            jobId={w ? 1 : 2}
            name={name}
            kind={KINDS[st.phase]}
            stateWord={WORD[st.phase]}
            sub={WORD[st.phase]}
            steps={log}
            emptyText={W.logEmpty}
            search="none"
          />
        </>
      )}
    </Wizard>
  );
}

const asPhase = (v: string | null): OpPhase =>
  WIZARD_PHASES.find((p) => p === v) ?? 'first-run';

export function AddRepoWizardScreen() {
  const [search] = useSearchParams();
  const store = useStore();
  const free = NEW_REPOS.find((r) => !store.repos[r]?.added) ?? NEW_REPOS[0];
  const repo = search.get('repo') ?? free;
  return (
    <Page>
      <PageHeader title={W.addTitle} lead={W.addLead} />
      <OpWizard
        key={`${search.get('wizard') ?? ''}${repo}`}
        kind="add"
        repo={repo}
        initial={asPhase(search.get('wizard'))}
      />
    </Page>
  );
}

export function RemoveRepoWizardScreen() {
  const [search] = useSearchParams();
  const { owner = '', name = '' } = useParams();
  const repo = `${owner}/${name}`;
  return (
    <Page>
      <PageHeader title={`${W.removeTitle}: ${repoShort(repo)}`} lead={W.removeLead} />
      <OpWizard
        key={`${search.get('wizard') ?? ''}${repo}`}
        kind="remove"
        repo={repo}
        initial={asPhase(search.get('wizard'))}
      />
    </Page>
  );
}
