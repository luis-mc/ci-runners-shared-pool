// One suggestion (CRSP746, prototype LOOK215 `SuggestionScreen`): what was measured and the change, its one action
// and Hide 7 days, then the steps folded. Apply reads the plan of the finding first (Now and After in numbers).
import {
  CodeBlock,
  FactGrid,
  Message,
  Page,
  PageHeader,
  Pane,
  RowPressAction,
  Steps,
  Table,
  type Column,
} from '@crsp/ui';
import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { errorText, useClient, type Schemas } from '../../api/api';
import { useSession } from '../../auth/session';
import { usePageCrumbs } from '../../shell/pageCrumbs';
import { Load } from '../common';
import { dismissFinding, planFor, useFinding } from '../insights/api';
import { stepsFor } from '../insights/steps';
import { confidenceOf, type Finding } from '../insights/words';
import { ANALYTICS_WORDS as W } from './analyticsWords';
import { ANALYTICS_PATH, SUGGESTIONS_PATH } from './paths';
import { SuggestionAction, stateOf, suggestionFacts } from './SuggestionParts';

type Change = Schemas['InsightPlanChange'];

const changeColumns: Column<Change>[] = [
  { id: 'target', header: 'What', cell: (c) => c.target_name ?? c.target, grow: 2 },
  { id: 'from', header: W.now, cell: (c) => String(c.from) },
  { id: 'to', header: W.after, cell: (c) => String(c.to) },
];

function usePlanChanges(f: Finding): readonly Change[] {
  const client = useClient();
  const [changes, setChanges] = useState<readonly Change[]>([]);
  const can = Boolean(f.action_kind) && stateOf(f) === 'open';
  useEffect(() => {
    if (!can) return;
    let on = true;
    planFor(client, f.id)
      .then((p) => on && setChanges(p.changes))
      .catch(() => on && setChanges([]));
    return () => {
      on = false;
    };
  }, [client, f.id, can]);
  return changes;
}

function View({ f, reload }: { f: Finding; reload: () => void }) {
  const client = useClient();
  const session = useSession();
  const why = session.whyNot('admin');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | undefined>(undefined);
  const changes = usePlanChanges(f);
  const st = stateOf(f);
  const steps = stepsFor(f);
  const hide = async () => {
    setBusy(true);
    setProblem(undefined);
    try {
      await dismissFinding(client, f.id);
      reload();
    } catch (e) {
      setProblem(errorText(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <PageHeader
        title={f.title}
        lead={`Saves about ${f.minutes_saved_week} min a week. Confidence ${confidenceOf(f)}.`}
      />
      {st === 'applied' ? (
        <Message tone="done">Applied. crsp checks the saving on the next runs.</Message>
      ) : null}
      {st === 'hidden' ? (
        <Message tone="note">Hidden for 7 days. It comes back if it still holds.</Message>
      ) : null}
      {problem ? (
        <Message tone="problem" dismissible={false}>
          {problem}
        </Message>
      ) : null}
      <Pane
        title={W.measured}
        tone={st === 'open' ? 'needs' : undefined}
        actions={
          <>
            <SuggestionAction f={f} onChanged={reload} primary />
            {st === 'open' ? (
              <RowPressAction
                label={W.hide}
                name={f.title}
                press={{
                  onPress: () => void hide(),
                  busy,
                  busyLabel: W.hiding,
                  disabled: why !== undefined,
                  reason: why,
                }}
              />
            ) : null}
          </>
        }
      >
        <FactGrid dense items={suggestionFacts(f)} />
        {changes.length > 0 ? (
          <Table<Change>
            caption={`Changes for ${f.title}`}
            columns={changeColumns}
            rows={changes}
            rowKey={(c) => `${c.target}-${c.field}`}
          />
        ) : null}
        {f.snippet ? (
          <CodeBlock label={`Change for ${f.title}`} text={f.snippet} />
        ) : null}
      </Pane>
      <Pane title={W.steps} count={steps.length} fold={{ summary: steps[0] ?? '' }}>
        <Steps label={`Steps for ${f.title}`} steps={steps} />
      </Pane>
    </>
  );
}

export function SuggestionPage() {
  const { id } = useParams();
  const { result, reload } = useFinding(Number(id));
  // The frame's one breadcrumb names the suggestion, not its number (UX-112).
  usePageCrumbs(
    result.state === 'ready'
      ? [
          { label: 'Analytics', to: ANALYTICS_PATH },
          { label: W.suggestions, to: SUGGESTIONS_PATH },
          { label: result.data.title },
        ]
      : undefined,
  );
  return (
    <Page>
      {result.state === 'failed' && result.data === undefined ? (
        <PageHeader title="No such suggestion" lead="It was applied or removed." />
      ) : (
        <Load result={result} what="this suggestion" reload={reload} heading="Suggestion">
          {(f) => <View key={f.id} f={f} reload={reload} />}
        </Load>
      )}
    </Page>
  );
}
