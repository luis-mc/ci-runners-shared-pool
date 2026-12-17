// One problem of the Doctor (LOOK171): the shared ProblemRow with crsp's own fix first ("Fix it", busy per action), the
// question that asks first for a fix that removes something (Q-D1), the result from `DoctorFix.message`, the details
// fold and the "I'll do it myself" fold. Leftovers and registration fixes use the same row; they ask with the shared
// question card (Q-D8). The page passes data; the busy and locked states come from the shared parts.
import {
  BulletList,
  Button,
  CodeBlock,
  FoldedChecks,
  InlineConfirm,
  Message,
  ProblemRow,
  formatSize,
  type ConfirmWords,
} from '@snap/ui';
import { useState, type ReactNode } from 'react';
import { unwrap, useClient, type Schemas } from '../../api/api';
import { useCommand, useQuestion } from '../../api/hooks';
import { useSession } from '../../auth/session';
import { Ask } from '../common';
import { severityStatus } from './areas';
import { CHECK_AGAIN, MANUAL_SUMMARY, manualContent } from './ManualFold';
import { FIX_WORDS, asksFirst, canFix, type Finding, type FixState } from './fixClient';
import { consoleAddress, openTarget } from './serverLinks';
import { MACHINES_PATH } from '../crsp/common/paths';

type Leftover = Schemas['RunnerLeftover'];
type LeftoverResult = Schemas['RemoveRunnerLeftoversResult']['results'][number];

const KIND_WORD: Record<Leftover['kind'], string> = {
  service: 'Service',
  folder: 'Folder',
  account: 'Account',
  download: 'Download',
};

const OUTCOME_WORD: Record<LeftoverResult['outcome'], string> = {
  removed: 'Removed',
  already_gone: 'Already gone',
  refused: 'Refused',
  failed: 'Failed',
};

export const resultText = (r: LeftoverResult): string =>
  `${KIND_WORD[r.kind]} ${r.name}: ${OUTCOME_WORD[r.outcome]}${r.error ? `. ${r.error}` : ''}`;

/** What the question card and the list say of one leftover: its kind, its name and its size. */
export function leftoverText(i: Pick<Leftover, 'kind' | 'name' | 'size_bytes'>): string {
  const size = i.size_bytes === undefined ? '' : ` (${formatSize(i.size_bytes)})`;
  return `${KIND_WORD[i.kind]} ${i.name}${size}`;
}

/** The status word of a problem: what is wrong in one word (prototype), else the severity word (UX-58). */
export function problemWord(f: Finding): {
  kind: ReturnType<typeof severityStatus>['kind'];
  word: string;
} {
  const s = severityStatus(f.severity);
  switch (f.action?.id) {
    case 'resume_machine':
      return { kind: s.kind, word: 'draining' };
    case 'reconnect_via_peer':
      return { kind: s.kind, word: 'offline' };
    case 'remove_github_runner':
      return { kind: s.kind, word: 'GitHub only' };
    case 'remove_runner_record':
      return { kind: s.kind, word: 'crsp only' };
    case 'remove_runner_leftovers':
      return { kind: s.kind, word: 'left over' };
    case 'start_engine':
    case 'fix_container_dns':
    case 'clean_disk':
    case 'restart_agent':
    case 'send_test_webhook':
      return { kind: s.kind, word: 'problem' };
    default:
      return s;
  }
}

function doesOf(f: Finding): string | undefined {
  return FIX_WORDS[f.action?.id ?? '']?.does;
}

function DetailsFold({ f }: { f: Finding }) {
  return (
    <FoldedChecks summary="Details">
      {f.detail ? <p className="ds-fold-line">What crsp saw: {f.detail}</p> : null}
      <p className="ds-fold-line">Target: {f.subject.name}</p>
      <p className="ds-fold-line">
        {f.needs_admin
          ? 'Needs an administrator: yes, the person who signs in on that machine.'
          : 'Needs an administrator: no, crsp does it with its own access.'}
      </p>
      {f.fix.command ? <CodeBlock text={f.fix.command} label="Fix command" /> : null}
    </FoldedChecks>
  );
}

function confirmWords(f: Finding): ConfirmWords {
  const label = f.action?.label ?? 'Fix it';
  const busy = FIX_WORDS[f.action?.id ?? '']?.busyLabel ?? 'Working';
  return {
    title: `${label}?`,
    runningTitle: `${label}: ${busy.toLowerCase()}`,
    lead: `crsp will ${doesOf(f) ?? 'fix this'}. This cannot be undone.`,
    note: 'Nothing is done until you say yes.',
    runningNote: `${busy}. This can take a minute.`,
    confirm: label,
    busyLabel: busy,
    cancel: 'Cancel',
    progressLabel: busy,
    states: { removed: 'done', removing: busy.toLowerCase(), queued: 'queued' },
  };
}

/** The Remove button of a runner-leftovers finding, its question card (UX-9, UX-62) and the result per item. */
function useLeftovers(
  f: Finding,
  admin: boolean,
  why: string | undefined,
  results: readonly LeftoverResult[],
  onResults: (machineId: string, name: string, r: LeftoverResult[]) => void,
  onRemoved: (machineId: string) => void,
): { actions: ReactNode; below: ReactNode } {
  const client = useClient();
  const machineId = f.subject.id;
  const items = f.items ?? [];
  const ask = useQuestion(
    async () => {
      const r = await unwrap(
        client.POST('/api/v1/machines/{machineId}/runner-leftovers/remove', {
          params: { path: { machineId } },
          body: { items: items.map((i) => ({ kind: i.kind, name: i.name })) },
        }),
      );
      onResults(machineId, f.subject.name, r.results);
    },
    () => onRemoved(machineId),
  );
  const reason = f.needs_admin
    ? 'The agent has no administrator rights. Run it as a service with rights.'
    : !admin
      ? why
      : undefined;
  return {
    actions: (
      <Button
        onPress={() =>
          ask.ask(
            items.map((i) => leftoverText(i)),
            [],
          )
        }
        busy={ask.busy}
        busyLabel="Removing"
        disabled={f.needs_admin || !admin}
        reason={reason}
      >
        {f.action?.label ?? 'Remove'}
      </Button>
    ),
    below: (
      <>
        {results.length > 0 ? (
          <BulletList label="Removal results" items={results.map(resultText)} />
        ) : null}
        <Ask
          title={`Remove these leftovers from ${f.subject.name}?`}
          intro="Each item below is removed from this machine. This cannot be undone."
          action="Remove"
          busyLabel="Removing"
          q={ask.question}
          busy={ask.busy}
          error={ask.error}
          onCancel={ask.cancel}
          onConfirm={() => void ask.confirm()}
        />
      </>
    ),
  };
}

/** The Remove button of a half-registered runner (doctor R5.50): a GitHub runner no machine runs, or a runner record
 * GitHub does not list. It asks first with the shared question card (Q-D8). */
function useRegistration(
  f: Finding,
  admin: boolean,
  why: string | undefined,
  onRemoved: (check: string) => void,
): { actions: ReactNode; below: ReactNode } {
  const client = useClient();
  const action = f.action;
  const ask = useQuestion(
    async () => {
      if (!action?.args) return;
      await unwrap(
        client.POST('/api/v1/doctor/registration-fixes', {
          params: { query: { confirm: true } },
          body: {
            action:
              action.id === 'remove_runner_record'
                ? 'remove_runner_record'
                : 'remove_github_runner',
            args: action.args,
          },
        }),
      );
    },
    () => onRemoved(f.check),
  );
  const isRecord = action?.id === 'remove_runner_record';
  const name = action?.args?.name ?? f.subject.name;
  return {
    actions: (
      <Button
        onPress={() =>
          ask.ask([
            isRecord
              ? `The record of runner ${name} in crsp, and its service and folder on the machine`
              : `The registration of runner ${name} on GitHub`,
          ])
        }
        busy={ask.busy}
        busyLabel="Removing"
        disabled={!admin}
        reason={!admin ? why : undefined}
      >
        {action?.label ?? 'Remove'}
      </Button>
    ),
    below: (
      <Ask
        title={isRecord ? `Remove the record of ${name}?` : `Remove ${name} from GitHub?`}
        intro={
          isRecord
            ? 'GitHub does not list this runner, so it cannot take jobs. Its record is removed from crsp.'
            : 'No machine runs this runner. Only this registration is removed from GitHub.'
        }
        action="Remove"
        busyLabel="Removing"
        q={ask.question}
        busy={ask.busy}
        error={ask.error}
        onCancel={ask.cancel}
        onConfirm={() => void ask.confirm()}
      />
    ),
  };
}

/** The one-click fix of `runner.logon` (runners R5.89, doctor R5.45): the call the Problem banner makes. */
function StartRunnerService({
  machineId,
  admin,
  why,
}: {
  machineId: string;
  admin: boolean;
  why: string | undefined;
}) {
  const client = useClient();
  const start = useCommand(async () => {
    await unwrap(
      client.POST('/api/v1/machines/{machineId}/redetect', {
        params: { path: { machineId } },
      }),
    );
  });
  return (
    <Button
      onPress={() => void start.run()}
      busy={start.busy}
      busyLabel="Starting"
      disabled={!admin}
      reason={!admin ? why : undefined}
    >
      Start
    </Button>
  );
}

export interface FindingRowProps {
  f: Finding;
  /** The state of its fix, if one was started. */
  fix: FixState | undefined;
  /** Another fix is running (Fix all or another row): the buttons wait. */
  locked: boolean;
  removals: readonly LeftoverResult[];
  onFix: (f: Finding, confirm: boolean) => Promise<unknown>;
  onCheck: (f: Finding) => Promise<unknown>;
  onResults: (machineId: string, name: string, r: LeftoverResult[]) => void;
  onRemoved: (check: string, machineId?: string) => void;
}

export function FindingRow({
  f,
  fix,
  locked,
  removals,
  onFix,
  onCheck,
  onResults,
  onRemoved,
}: FindingRowProps) {
  const session = useSession();
  const admin = session.can('admin');
  const why = session.whyNot('admin');
  const [asking, setAsking] = useState(false);
  const [checking, setChecking] = useState(false);
  const running = fix?.phase === 'running';
  const id = f.action?.id;
  const leftovers = useLeftovers(f, admin, why, removals, onResults, (m) =>
    onRemoved(f.check, m),
  );
  const registration = useRegistration(f, admin, why, (c) => onRemoved(c));

  const word = problemWord(f);
  const label = f.action?.label ?? 'Fix it';
  const words = FIX_WORDS[id ?? ''];
  const does = doesOf(f);
  const target = openTarget(f);
  const link =
    target === '/doctor' ? undefined : { to: target, label: `Open ${f.subject.name}` };

  let fixProp: React.ComponentProps<typeof ProblemRow>['fix'];
  let actions: ReactNode;
  let below: ReactNode;
  let extra: string | undefined = f.capacity_hint?.text;
  if (id === 'remove_runner_leftovers' && f.items) {
    actions = leftovers.actions;
    below = leftovers.below;
  } else if (
    (id === 'remove_github_runner' || id === 'remove_runner_record') &&
    f.action?.args
  ) {
    actions = registration.actions;
    below = registration.below;
  } else if (canFix(f) && words) {
    if (admin) {
      fixProp = {
        label,
        busyLabel: words.busyLabel,
        busy: running,
        does,
        disabled: locked || asking,
        onPress: () => (asksFirst(f) ? setAsking(true) : void onFix(f, false)),
      };
    } else {
      extra = [extra, `Fix it: crsp will ${does ?? 'fix this'}.`]
        .filter(Boolean)
        .join(' ');
      actions = (
        <Button disabled reason={why}>
          {label}
        </Button>
      );
    }
  } else if (f.check === 'runner.logon' && f.severity === 'fail' && link) {
    actions = (
      <StartRunnerService
        machineId={consoleAddress(f.fix.link ?? '').slice(`${MACHINES_PATH}/`.length)}
        admin={admin}
        why={why}
      />
    );
  }

  const confirm =
    asking && canFix(f) ? (
      <InlineConfirm
        groups={[
          {
            name: f.subject.name,
            items: [{ key: f.check, name: f.title, kind: 'problem' }],
          },
        ]}
        phase={running ? 'running' : 'confirm'}
        done={0}
        words={confirmWords(f)}
        onConfirm={() => void onFix(f, true).then(() => setAsking(false))}
        onCancel={() => setAsking(false)}
      />
    ) : null;

  const result =
    fix && fix.phase !== 'running' && fix.message ? (
      <Message tone={fix.phase === 'done' ? 'done' : 'problem'}>{fix.message}</Message>
    ) : null;

  const manualNode = manualContent(f);
  const done = admin
    ? {
        label: CHECK_AGAIN,
        busyLabel: 'Checking',
        busy: checking,
        onPress: () => {
          setChecking(true);
          void onCheck(f).finally(() => setChecking(false));
        },
      }
    : undefined;

  return (
    <ProblemRow
      kind={word.kind}
      word={word.word}
      title={f.title}
      detail={f.detail ?? f.fix.text}
      extra={extra}
      fix={fixProp}
      actions={actions}
      link={link}
      below={
        <>
          {f.items && f.items.length > 0 ? (
            <BulletList
              label="Runner leftovers"
              items={f.items.map(
                (i) =>
                  `${leftoverText(i)}${i.account ? `, account ${i.account}` : ''}. ${i.why}`,
              )}
            />
          ) : null}
          {confirm}
          {below}
          {result}
          <DetailsFold f={f} />
        </>
      }
      manual={
        manualNode
          ? { summary: MANUAL_SUMMARY, steps: manualNode, ...(done ? { done } : {}) }
          : undefined
      }
    />
  );
}
