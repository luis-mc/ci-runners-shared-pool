// CRSP746 (prototype LOOK215): the parts the Suggestions list, one suggestion and the Overview share: the state of a
// suggestion (open, applied, hidden), its one action, its columns and its facts. A suggestion is a finding of the
// insights API: open, hidden for 7 days (`dismissed_until`) or applied (resolved). Minutes are the API's estimate
// a week (Q-A7).
import {
  ActionBar,
  Button,
  FactGrid,
  RowPressAction,
  Status,
  Table,
  TextLink,
  formatShortDateTime,
  type Column,
} from '@crsp/ui';
import { useState } from 'react';
import { errorText, useClient } from '../../api/api';
import { useSession } from '../../auth/session';
import { getPlan, planFor, startPlan, unhideFinding } from '../insights/api';
import { confidenceOf, type Finding } from '../insights/words';
import { ANALYTICS_WORDS as W } from './analyticsWords';
import { suggestionPath } from './paths';

export type SuggestionState = 'open' | 'applied' | 'hidden';

export function stateOf(f: Finding, now = Date.now()): SuggestionState {
  if (f.resolved_at) return 'applied';
  if (f.dismissed_until && Date.parse(f.dismissed_until) > now) return 'hidden';
  return 'open';
}

/** What was measured, in one line: the evidence of the finding. */
export function measuredLine(f: Finding): string {
  return Object.entries(f.evidence)
    .map(
      ([k, v]) =>
        `${k.replaceAll('_', ' ')} ${Array.isArray(v) ? v.join(', ') : String(v)}`,
    )
    .join('; ');
}

export function suggestionFacts(f: Finding): { name: string; value: string }[] {
  const measured = measuredLine(f);
  return [
    { name: W.why, value: f.fix },
    ...(measured ? [{ name: W.measured, value: measured }] : []),
    {
      name: W.firstSeen,
      value: `${formatShortDateTime(f.first_seen)}, last ${formatShortDateTime(f.last_seen)}`,
    },
  ];
}

const POLL_MS = 2000;

/** Apply: the plan of the finding's setup change, started; it waits while the plan runs. */
export function useApply(f: Finding, onDone: () => void) {
  const client = useClient();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | undefined>(undefined);
  const run = async () => {
    setBusy(true);
    setProblem(undefined);
    try {
      let plan = await startPlan(client, await planFor(client, f.id));
      while (plan.state === 'running') {
        await new Promise((r) => setTimeout(r, POLL_MS));
        plan = await getPlan(client, plan.id);
      }
      if (plan.state !== 'done') setProblem(W.applyFailed);
      onDone();
    } catch (e) {
      setProblem(errorText(e));
    } finally {
      setBusy(false);
    }
  };
  return { run, busy, problem };
}

/** Show again: a hidden suggestion comes back now. */
export function useShow(f: Finding, onDone: () => void) {
  const client = useClient();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | undefined>(undefined);
  const run = async () => {
    setBusy(true);
    setProblem(undefined);
    try {
      await unhideFinding(client, f.id);
      onDone();
    } catch (e) {
      setProblem(errorText(e));
    } finally {
      setBusy(false);
    }
  };
  return { run, busy, problem };
}

/** The one action of a suggestion: Show again (hidden), the applied mark, Apply (a change crsp can make), or Details. */
export function SuggestionAction({
  f,
  onChanged,
  primary = false,
}: {
  f: Finding;
  onChanged?: (() => void) | undefined;
  /** The suggestion's own page: Apply is the screen's one primary (UX-4); in a list it is a row action. */
  primary?: boolean | undefined;
}) {
  const session = useSession();
  const done = onChanged ?? (() => undefined);
  const apply = useApply(f, done);
  const show = useShow(f, done);
  const st = stateOf(f);
  const why = session.whyNot('admin');
  if (st === 'hidden')
    return (
      <RowPressAction
        label={W.show}
        name={f.title}
        press={{
          onPress: () => void show.run(),
          busy: show.busy,
          busyLabel: W.showing,
          disabled: why !== undefined,
          reason: why,
        }}
      />
    );
  if (st === 'applied') return <Status kind="ok" word={W.applied} />;
  if (f.action_kind && primary)
    return (
      // The suggestion page's one primary, in the action bar (UX-4, UX-71).
      <ActionBar
        label={W.apply}
        primary={
          <Button
            kind="primary"
            onPress={() => void apply.run()}
            busy={apply.busy}
            busyLabel={W.applying}
            disabled={why !== undefined}
            reason={apply.problem ?? why}
          >
            {W.apply}
          </Button>
        }
      />
    );
  if (f.action_kind)
    return (
      <RowPressAction
        label={W.apply}
        name={f.title}
        press={{
          onPress: () => void apply.run(),
          busy: apply.busy,
          busyLabel: W.applying,
          disabled: why !== undefined,
          reason: apply.problem ?? why,
        }}
      />
    );
  return <TextLink to={suggestionPath(f.id)}>{W.details}</TextLink>;
}

export function suggestionColumns(onChanged?: () => void): Column<Finding>[] {
  return [
    {
      id: 'title',
      header: W.suggestions,
      grow: 3,
      cell: (f) => <TextLink to={suggestionPath(f.id)}>{f.title}</TextLink>,
      title: (f) => f.title,
      line: 1,
    },
    {
      id: 'saves',
      header: W.saves,
      cell: (f) => `${f.minutes_saved_week} min`,
      sort: (f) => f.minutes_saved_week,
      title: () => 'About, a week',
      line: 2,
    },
    { id: 'conf', header: W.confidence, cell: (f) => confidenceOf(f), secondary: true },
    {
      id: 'act',
      header: W.action,
      cell: (f) => <SuggestionAction f={f} onChanged={onChanged} />,
      line: 2,
    },
  ];
}

/** The suggestions as the shared table, folded to lines on a phone; `detail` adds the row detail (the list page). */
export function SuggestionTable({
  rows,
  onChanged,
  detail = false,
}: {
  rows: readonly Finding[];
  onChanged?: (() => void) | undefined;
  detail?: boolean | undefined;
}) {
  return (
    <Table<Finding>
      caption={W.suggestions}
      columns={suggestionColumns(onChanged)}
      rows={rows}
      rowKey={(f) => String(f.id)}
      rowLabel={(f) => f.title}
      fold="lines"
      {...(detail
        ? {
            detail: {
              label: W.details,
              render: (f: Finding) => <FactGrid dense items={suggestionFacts(f)} />,
            },
          }
        : {})}
    />
  );
}
