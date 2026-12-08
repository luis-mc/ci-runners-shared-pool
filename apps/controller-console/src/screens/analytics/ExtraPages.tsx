// CRSP746: the Analytics pages the prototype has no route for (Tests, Guardrails, Insights). CRSP754 (D394): they are
// listed on the last tab, Legacy, and keep their addresses. Each draws its own page top with the range filter, as every
// Analytics page does. Insights also lists the findings, so each finding page stays reachable from it.
import { FindingList, Page, PageHeader, Section, type FindingItem } from '@crsp/ui';
import type { ReactNode } from 'react';
import { Load } from '../common';
import { useFindings } from '../insights/api';
import {
  confidenceOf,
  minutesWords,
  ranked,
  titleWithRepository,
} from '../insights/words';
import { LEGACY_WORDS } from './analyticsWords';
import { AnalyticsFilters } from './filters';
import { GuardrailsPane } from './GuardrailsPane';
import { Insights } from './Insights';
import { TestsPane } from './TestsPane';

function Frame({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Page>
      <PageHeader title={title} controls={<AnalyticsFilters label={title} />} />
      {children}
    </Page>
  );
}

export const TestsPage = () => (
  <Frame title="Tests">
    <TestsPane open />
  </Frame>
);

export const GuardrailsPage = () => (
  <Frame title="Guardrails">
    <GuardrailsPane open />
  </Frame>
);

/** The open findings, best first; each links to its page (`/analytics/finding/:id`). */
function Findings() {
  const findings = useFindings(undefined, 'open');
  return (
    <Section title={LEGACY_WORDS.findings}>
      <Load result={findings.result} what="the findings" reload={findings.reload}>
        {(list) => {
          const items: FindingItem[] = ranked(list.items).map((f) => ({
            key: String(f.id),
            title: titleWithRepository(f),
            minutes: minutesWords(f.minutes_saved_week),
            confidence: confidenceOf(f),
            fix: f.fix,
            to: `/analytics/finding/${f.id}`,
            linkLabel: `Open the finding ${f.title}`,
          }));
          return (
            <FindingList
              label={LEGACY_WORDS.findings}
              items={items}
              empty={LEGACY_WORDS.findingNone}
            />
          );
        }}
      </Load>
    </Section>
  );
}

export const InsightsPage = () => (
  <Page>
    <PageHeader title="Insights" />
    <Insights />
    <Findings />
  </Page>
);
