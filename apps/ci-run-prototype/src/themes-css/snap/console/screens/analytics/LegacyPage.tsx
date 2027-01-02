// CRSP754 (owner decision D394): the last tab of Analytics. It lists the console-only pages the prototype has no tab
// for, one row each with what it shows. The owner reviews them live and decides what to keep or delete. Each page
// keeps its address and works as before.
import { Page, PageHeader, RowList, type RowItem } from '@snap/ui';
import { INSIGHTS_PATH, TESTS_PATH, GUARDRAILS_PATH } from './paths';
import { QUEUE_ANALYSIS_PATH } from './queueRoute';
import { LEGACY_WORDS } from './analyticsWords';

const ITEMS: readonly RowItem[] = [
  { key: 'tests', to: TESTS_PATH, ...LEGACY_WORDS.tests },
  { key: 'guardrails', to: GUARDRAILS_PATH, ...LEGACY_WORDS.guardrails },
  { key: 'insights', to: INSIGHTS_PATH, ...LEGACY_WORDS.insights },
  { key: 'queue', to: QUEUE_ANALYSIS_PATH, ...LEGACY_WORDS.queue },
];

export function LegacyPage() {
  return (
    <Page>
      <PageHeader title={LEGACY_WORDS.title} lead={LEGACY_WORDS.lead} />
      <RowList items={ITEMS} />
    </Page>
  );
}
