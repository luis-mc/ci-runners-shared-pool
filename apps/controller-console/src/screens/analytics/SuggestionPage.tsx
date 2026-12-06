// One suggestion (LOOK181, prototype SuggestionScreen): what was measured, the steps, the estimate a week, first
// and last seen, Review before applying (Apply with the plan state) and Hide for 7 days / Show it now (P9).
import {
  Breadcrumbs,
  Button,
  Message,
  Page,
  PageHeader,
  Pane,
  Steps,
  Table,
  Text,
  formatShortDateTime,
  type Column,
} from '@crsp/ui';
import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useClient } from '../../api/api';
import { useCommand } from '../../api/hooks';
import { Load } from '../common';
import { dismissFinding, unhideFinding, useFinding } from '../insights/api';
import { stepsFor } from '../insights/steps';
import {
  SUGGESTION_WORDS as W,
  confidenceOf,
  savesWords,
  type Finding,
} from '../insights/words';
import { ReviewBlock } from './ReviewBlock';

interface Evidence {
  name: string;
  value: string;
}

const evidenceRows = (f: Finding): Evidence[] =>
  Object.entries(f.evidence).map(([name, value]) => ({
    name: name.replaceAll('_', ' '),
    value: Array.isArray(value) ? value.join(', ') : String(value),
  }));

const evidenceColumns: Column<Evidence>[] = [
  { id: 'name', header: 'What was measured', cell: (e) => e.name, sort: (e) => e.name },
  { id: 'value', header: 'Value', cell: (e) => e.value, kind: 'grow', grow: 2 },
];

const trail = [
  { label: 'Analytics', to: '/analytics' },
  { label: W.title, to: '/analytics/suggestions' },
];

function View({ f }: { f: Finding }) {
  const client = useClient();
  const [until, setUntil] = useState<string | undefined>(f.dismissed_until);
  const [applied, setApplied] = useState(false);
  const hide = useCommand(async () => {
    setUntil((await dismissFinding(client, f.id)).dismissed_until);
  });
  const show = useCommand(async () => {
    await unhideFinding(client, f.id);
    setUntil(undefined);
  });
  const steps = stepsFor(f);
  return (
    <>
      <Breadcrumbs trail={[...trail, { label: f.title }]} />
      <PageHeader
        title={f.title}
        lead={`${savesWords(f.minutes_saved_week)} Confidence: ${confidenceOf(f)}. First seen ${formatShortDateTime(f.first_seen)}, last seen ${formatShortDateTime(f.last_seen)}.`}
      />
      {until ? (
        <Message
          tone="note"
          dismissible={false}
          action={
            <Button
              onPress={() => void show.run()}
              busy={show.busy}
              busyLabel={W.showing}
            >
              Show it now
            </Button>
          }
        >
          {`Hidden until ${formatShortDateTime(until)}. It comes back on its own.`}
        </Message>
      ) : null}
      {hide.error || show.error ? (
        <Message tone="problem" dismissible={false}>
          {hide.error ?? show.error}
        </Message>
      ) : null}
      <Pane title="What was measured">
        <Text>{f.fix}</Text>
        <Table
          caption="What was measured"
          columns={evidenceColumns}
          rows={evidenceRows(f)}
          rowKey={(e) => e.name}
        />
      </Pane>
      <Pane title="Steps" count={steps.length}>
        <Steps label={`Steps for ${f.title}`} steps={steps} />
      </Pane>
      {f.action_kind && !f.resolved_at && !applied ? (
        <Pane title={W.review} tone="needs">
          <ReviewBlock finding={f} showPlan onApplied={() => setApplied(true)} />
        </Pane>
      ) : null}
      {!until && !applied && !f.resolved_at ? (
        <Pane title="Not now">
          <Text>Hide this suggestion for 7 days. It comes back if it still holds.</Text>
          <Button onPress={() => void hide.run()} busy={hide.busy} busyLabel={W.hiding}>
            {W.hide}
          </Button>
        </Pane>
      ) : null}
    </>
  );
}

export function SuggestionPage() {
  const { id } = useParams();
  const { result, reload } = useFinding(Number(id));
  return (
    <Page>
      {result.state === 'failed' && result.data === undefined ? (
        <>
          <Breadcrumbs trail={[...trail, { label: 'No such suggestion' }]} />
          <PageHeader
            title="No such suggestion"
            lead="It may have been applied or removed."
          />
        </>
      ) : null}
      <Load result={result} what="this suggestion" reload={reload}>
        {(f) => <View key={f.id} f={f} />}
      </Load>
    </Page>
  );
}
