// The insight panes of a Repository page (spec 4.4).
// CI checks lists the workflow file checks of the latest default-branch commit; Guardrails shows G1 to G7 for the
// project; Job slots words the advice of R5.18 with Review the change as a normal button (the page's one primary
// stays Save, UX-4, UX-71).
import {
  Empty,
  LinkButton,
  Stack,
  Table,
  Text,
  formatShortDateTime,
  Pane,
  type Column,
} from '@snap/ui';
import { Load } from '../common';
import { useFindings, useGuardrails, useWorkflowChecks } from './api';
import { changePath } from './Finding';
import { guardrailWords } from './words';
import type { Schemas } from '../../api/api';

type Check = Schemas['WorkflowCheck'];

// What a pane says when this controller has no service behind it (HTTP 501): no retry, a retry cannot help.
const CI_CHECKS_NOT_BUILT = 'CI checks are not collected by this controller yet.';
const GUARDRAILS_NOT_BUILT = 'Guardrails are not collected by this controller yet.';
const JOB_SLOTS_NOT_BUILT = 'Job slot advice is not made by this controller yet.';

const STATUS_WORDS: Record<Check['status'], string> = {
  ok: '✓ pass',
  fail: '✕ fix',
  skip: '– skipped',
};

const checkColumns: Column<Check>[] = [
  {
    id: 'status',
    header: 'Status',
    cell: (c) => STATUS_WORDS[c.status],
    sort: (c) => c.status,
  },
  {
    id: 'check',
    header: 'Rule',
    cell: (c) => c.check_id.replace('workflow.', '').replaceAll('_', ' '),
    kind: 'grow',
  },
  {
    id: 'job',
    header: 'Job',
    cell: (c) => `${c.workflow}${c.job ? ` / ${c.job}` : ''}`,
    kind: 'grow',
    grow: 2,
  },
  {
    id: 'line',
    header: 'Line',
    cell: (c) => (c.line ? String(c.line) : 'none'),
    secondary: true,
  },
  {
    id: 'fix',
    header: 'Fix',
    cell: (c) => c.detail ?? 'nothing to fix',
    kind: 'grow',
    grow: 2,
  },
];

export function CiChecksPane({
  repositoryId,
  onlyFailing,
}: {
  repositoryId: number;
  /** LOOK397: the Setup steps tab shows the checks only when one fails, under the step they block, with this title. */
  onlyFailing?: { title: string; lead: string } | undefined;
}) {
  const { result, reload } = useWorkflowChecks(repositoryId);
  return (
    <Load
      result={result}
      what="the CI checks"
      reload={reload}
      notBuilt={
        <Pane title="CI checks">
          <Text>{CI_CHECKS_NOT_BUILT}</Text>
        </Pane>
      }
    >
      {(all) => {
        const l = onlyFailing ? { ...all, items: all.items.filter((c) => c.status === 'fail') } : all;
        if (onlyFailing && l.items.length === 0) return null;
        return (
        <Pane title={onlyFailing?.title ?? 'CI checks'} count={l.items.length}>
          {onlyFailing ? <Text>{onlyFailing.lead}</Text> : null}
          {l.items.length === 0 ? (
            <Empty title="No workflow file was checked yet." />
          ) : (
            <Stack>
              <Table
                caption="Workflow file checks"
                columns={checkColumns}
                rows={l.items}
                rowKey={(c) => `${c.workflow}-${c.check_id}-${c.job ?? ''}`}
              />
              {l.checked_at ? (
                <Text tone="muted">{`Checked ${formatShortDateTime(l.checked_at)}.`}</Text>
              ) : null}
            </Stack>
          )}
        </Pane>
        );
      }}
    </Load>
  );
}

export function GuardrailsPane({
  fullName,
  hideEmpty = false,
  title = 'Guardrails',
}: {
  fullName: string;
  /** LOOK397: nothing is drawn when the project reports no guardrail. */
  hideEmpty?: boolean | undefined;
  title?: string | undefined;
}) {
  const { result, reload } = useGuardrails();
  return (
    <Load
      result={result}
      what="the guardrails"
      reload={reload}
      notBuilt={
        <Pane title="Guardrails">
          <Text>{GUARDRAILS_NOT_BUILT}</Text>
        </Pane>
      }
    >
      {(l) => {
        const row = l.items.find((r) => r.repository === fullName);
        if (hideEmpty && !row) return null;
        return (
          <Pane title={title}>
            {row ? (
              <Table
                caption="Guardrails of this project"
                columns={[
                  {
                    id: 'g',
                    header: 'Guardrail',
                    cell: (g: Schemas['GuardrailState']) => g.guardrail,
                  },
                  {
                    id: 'state',
                    header: 'State',
                    cell: (g: Schemas['GuardrailState']) => guardrailWords(g),
                    kind: 'grow',
                  },
                ]}
                rows={row.guardrails}
                rowKey={(g) => g.guardrail}
              />
            ) : (
              <Empty title="This project does not report its guardrails yet." />
            )}
          </Pane>
        );
      }}
    </Load>
  );
}

export function JobSlotsPane({ repositoryId }: { repositoryId: number }) {
  const { result, reload } = useFindings(repositoryId);
  return (
    <Load
      result={result}
      what="the job slots advice"
      reload={reload}
      notBuilt={
        <Pane title="Job slots">
          <Text>{JOB_SLOTS_NOT_BUILT}</Text>
        </Pane>
      }
    >
      {(l) => {
        const advice = l.items.find((f) => f.kind === 'repo.slots');
        return (
          <Pane title="Job slots">
            {advice ? (
              <Stack>
                <Text>{advice.fix}</Text>
                <Text tone="muted">{`About ${advice.minutes_saved_week} min a week (estimate).`}</Text>
                <LinkButton to={changePath(advice)}>Review the change</LinkButton>
              </Stack>
            ) : (
              <Text>
                No advice: the limit of this repository did not hold jobs back while slots
                were free.
              </Text>
            )}
          </Pane>
        );
      }}
    </Load>
  );
}
