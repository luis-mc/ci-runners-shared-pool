// The savings of a run (spec 4.6).
import {
  Empty,
  Message,
  Section,
  Stack,
  Text,
} from '@snap/ui';
import { Load } from '../common';
import { useRunSavings } from './api';
import type { Schemas } from '../../api/api';

const WASTE_TITLE: Record<Schemas['RunWaste']['kind'], string> = {
  superseded: 'This run was superseded',
  duplicate_event: 'This commit ran twice',
  retested_tree: 'This code was tested again',
  fail_fast: 'This run went on after its first failure',
};

/** Savings of a run: up to 3 lines, and a Note for superseded, twice-run or past-first-failure runs (UX-26). */
export function SavingsPane({ runId }: { runId: number }) {
  const { result, reload } = useRunSavings(runId);
  return (
    <Load result={result} what="the savings" reload={reload}>
      {(s) => (
        <Section title="Savings">
          <Stack>
            {s.waste.map((w) => (
              <Message key={w.kind} tone="note" dismissible={false}>
                {`${WASTE_TITLE[w.kind]}: ${w.words}`}
              </Message>
            ))}
            {s.savings.length === 0 ? (
              <Empty title={s.reason ?? 'No change would end this run sooner.'} />
            ) : (
              s.savings.slice(0, 3).map((x) => <Text key={x.job}>{x.words}</Text>)
            )}
          </Stack>
        </Section>
      )}
    </Load>
  );
}
