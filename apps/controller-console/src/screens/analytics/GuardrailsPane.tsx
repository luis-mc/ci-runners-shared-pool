// Analytics > Guardrails (LOOK184, prototype `tests6.tsx` GuardrailsPane): one folded pane, one row per guardrail G1 to
// G7 with its state in words and 8 weeks of breaks as trend bars. The API answers per project; breaks are summed.
import { Empty, Pane, TrendRow, type StatusKind } from '@crsp/ui';
import { unwrap, useClient, type Schemas } from '../../api/api';
import { useLoad, type Loaded } from '../../api/hooks';
import { Load } from '../common';
import { useAnalyticsRange } from './range';

type Status_ = Schemas['GuardrailStatusList'];
type Id = Schemas['Guardrail'];

export const GUARDRAIL_IDS: readonly Id[] = ['G1', 'G2', 'G3', 'G4', 'G5', 'G6', 'G7'];
/** The names of the guardrails, one list (Q-A6). */
export const GUARDRAIL_NAMES: Record<Id, string> = {
  G1: 'Every test has a time limit',
  G2: 'Every CI job has a timeout',
  G3: 'No retries in CI',
  G4: 'No sleeps in tests',
  G5: 'At most 20 cases per test',
  G6: 'No slow property tests on pull requests',
  G7: 'Test times are reported',
};

export interface GuardRow {
  id: Id;
  name: string;
  breaks: number;
  series: number[];
}

/** One row per guardrail: breaks and the weekly series summed over every project. */
export function guardRows(list: Status_): GuardRow[] {
  return GUARDRAIL_IDS.map((id) => {
    const states = list.items.flatMap((r) =>
      r.guardrails.filter((g) => g.guardrail === id),
    );
    const breaks = states.reduce(
      (n, s) => n + (s.breaks ?? (s.state === 'break' ? (s.count ?? 1) : 0)),
      0,
    );
    const weeks = Math.max(0, ...states.map((s) => s.breaks_by_week?.length ?? 0));
    const series = Array.from({ length: weeks }, (_, w) =>
      states.reduce((n, s) => n + (s.breaks_by_week?.[w]?.value ?? 0), 0),
    );
    return { id, name: GUARDRAIL_NAMES[id], breaks, series };
  });
}

export const guardrailsSummary = (rows: readonly GuardRow[]): string => {
  const bad = rows.filter((g) => g.breaks > 0);
  const head = `${rows.length - bad.length} of ${rows.length} hold.`;
  return bad.length === 0
    ? head
    : `${head} ${bad.map((g) => `${g.id} has ${g.breaks} breaks`).join(', ')}.`;
};

export function useGuardrailRows(days: number): {
  result: Loaded<Status_>;
  reload: () => void;
} {
  const client = useClient();
  return useLoad(
    () =>
      unwrap(
        client.GET('/api/v1/insights/guardrails', {
          params: { query: { days: days as 1 | 7 | 14 | 30 | 90 } },
        }),
      ),
    [days],
  );
}

export function GuardrailsBody({ rows }: { rows: readonly GuardRow[] }) {
  return (
    <ul className="ds-trend-rows" aria-label="Guardrails">
      {rows.map((g) => {
        const kind: StatusKind = g.breaks ? 'waiting' : 'ok';
        return (
          <TrendRow
            key={g.id}
            row={{
              name: `${g.id} ${g.name}`,
              status: { kind, word: g.breaks ? `${g.breaks} breaks` : 'holds' },
              label: `${g.id} breaks over 8 weeks`,
              values: g.series,
              tone: g.breaks ? 'needs' : 'ok',
              unit: 'breaks',
            }}
          />
        );
      })}
    </ul>
  );
}

/** The folded pane on the landing; `open` makes it the page of its own More row (unfolded). */
export function GuardrailsPane({ open = false }: { open?: boolean }) {
  const { days } = useAnalyticsRange();
  const { result, reload } = useGuardrailRows(days);
  return (
    <Load result={result} what="the guardrails" reload={reload}>
      {(list) => {
        if (list.items.length === 0)
          return (
            <Pane title="Guardrails">
              <Empty title="No project reports its guardrails yet." />
            </Pane>
          );
        const rows = guardRows(list);
        return (
          <Pane
            title="Guardrails"
            count={rows.length}
            fold={{ summary: guardrailsSummary(rows), open }}
          >
            <GuardrailsBody rows={rows} />
          </Pane>
        );
      }}
    </Load>
  );
}
