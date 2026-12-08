// CRSP746: the Analytics pages the prototype has no route for (Tests, Guardrails, Insights). They keep their addresses
// and are reached by address and from the Overview's More fold, out of the area's tab row. Each draws its own page
// top with the range filter, as every Analytics page does.
import { Page, PageHeader } from '@crsp/ui';
import type { ReactNode } from 'react';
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

export const InsightsPage = () => (
  <Page>
    <PageHeader title="Insights" />
    <Insights />
  </Page>
);
