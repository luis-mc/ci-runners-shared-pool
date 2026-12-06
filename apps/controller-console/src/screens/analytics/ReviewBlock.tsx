// The "Review before applying" block of a suggestion (LOOK181, Q-A8): what changes, now, after, who decides, then
// Apply. One action, not a job that can be stopped, so it is not a wizard; the plan state (running, done, failed)
// comes from the plan API and the button says "Applying" while it works.
import {
  ActionBar,
  BulletList,
  Button,
  CodeBlock,
  Message,
  Stack,
  Table,
  Text,
  type Column,
} from '@crsp/ui';
import { useEffect, useState } from 'react';
import { errorText, useClient, type Schemas } from '../../api/api';
import { getPlan, planFor, startPlan } from '../insights/api';
import { SUGGESTION_WORDS as W, type Finding } from '../insights/words';

type Plan = Schemas['InsightPlan'];
type Change = Schemas['InsightPlanChange'];

const POLL_MS = 2000;

const changeColumns: Column<Change>[] = [
  { id: 'target', header: 'What', cell: (c) => c.target_name ?? c.target, kind: 'grow' },
  { id: 'field', header: 'Setting', cell: (c) => c.field.replaceAll('_', ' ') },
  { id: 'from', header: 'Now', cell: (c) => String(c.from) },
  { id: 'to', header: 'After', cell: (c) => String(c.to) },
  {
    id: 'words',
    header: 'In words',
    cell: (c) => c.words,
    kind: 'grow',
    secondary: true,
  },
];

/**
 * `showPlan` reads the plan when the block draws (the suggestion page: Now and After in numbers); the list leaves it
 * to Apply, so a list of rows asks the controller for nothing until a person presses a button.
 */
export function ReviewBlock({
  finding,
  showPlan = false,
  onApplied,
}: {
  finding: Finding;
  showPlan?: boolean | undefined;
  onApplied?: (() => void) | undefined;
}) {
  const client = useClient();
  const [plan, setPlan] = useState<Plan | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | undefined>(undefined);
  const canApply = Boolean(finding.action_kind);

  useEffect(() => {
    if (!showPlan || !canApply) return;
    let on = true;
    planFor(client, finding.id)
      .then((p) => on && setPlan(p))
      .catch((e: unknown) => on && setProblem(errorText(e)));
    return () => {
      on = false;
    };
  }, [client, finding.id, showPlan, canApply]);

  const running = plan?.state === 'running';
  useEffect(() => {
    if (!plan || !running) return;
    let on = true;
    const t = setInterval(() => {
      getPlan(client, plan.id)
        .then((p) => {
          if (!on) return;
          setPlan(p);
          if (p.state !== 'running') onApplied?.();
        })
        .catch((e: unknown) => on && setProblem(errorText(e)));
    }, POLL_MS);
    return () => {
      on = false;
      clearInterval(t);
    };
  }, [client, plan, running, onApplied]);

  const apply = async () => {
    setBusy(true);
    setProblem(undefined);
    try {
      const draft = plan ?? (await planFor(client, finding.id));
      const started = await startPlan(client, draft);
      setPlan(started);
      if (started.state !== 'running') onApplied?.();
    } catch (e) {
      setProblem(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const waits = plan?.changes.flatMap((c) => c.jobs_waited_for ?? []) ?? [];
  const state = plan?.state;
  const locked = busy || state === 'running' || state === 'done';
  return (
    <Stack>
      <Text>
        <b>What changes:</b> {finding.fix}
      </Text>
      {plan ? (
        <Table
          caption={`Changes for ${finding.title}`}
          columns={changeColumns}
          rows={plan.changes}
          rowKey={(c) => `${c.target}-${c.field}`}
        />
      ) : null}
      {plan?.estimate ? <Text>{`Estimate: ${plan.estimate}.`}</Text> : null}
      <Text>
        <b>Who decides:</b> you. {W.whoDecides}
      </Text>
      {finding.snippet ? (
        <CodeBlock label={`Change for ${finding.title}`} text={finding.snippet} />
      ) : null}
      {waits.length > 0 && state !== 'done' ? (
        <Message tone="note" dismissible={false}>
          This waits for running jobs to finish:
          <BulletList items={waits} />
        </Message>
      ) : null}
      {state && state !== 'draft' ? (
        <Message
          tone={state === 'done' ? 'done' : state === 'running' ? 'note' : 'problem'}
          dismissible={false}
        >
          {W.planState[state]}
        </Message>
      ) : null}
      {problem ? (
        <Message tone="problem" dismissible={false}>
          {problem}
        </Message>
      ) : null}
      {canApply && state !== 'done' ? (
        <ActionBar
          primary={
            <Button
              kind="primary"
              busy={busy || running}
              busyLabel={W.applying}
              disabled={locked}
              onPress={() => void apply()}
            >
              {W.apply}
            </Button>
          }
        />
      ) : null}
    </Stack>
  );
}
