// Analytics > Suggestions (CRSP746, prototype LOOK215 `SuggestionsScreen`): every suggestion ranked by the minutes it
// saves, with the Status chips (All, open, applied, hidden), its one action and a row detail. Nothing changes until
// a person presses an action. A suggestion is a finding of the insights API.
import { Message, Page, PageHeader, Pane, useQueryFilters } from '@crsp/ui';
import { Load } from '../common';
import { useFindings } from '../insights/api';
import { ranked, type Finding } from '../insights/words';
import { ANALYTICS_WORDS as W, plural } from './analyticsWords';
import { AnalyticsFilters } from './filters';
import { SuggestionTable, stateOf, type SuggestionState } from './SuggestionParts';

export const SUGGESTIONS_LEAD =
  'Ranked by minutes saved a week. Nothing changes until you press its action.';

export function Suggestions() {
  const open = useFindings(undefined);
  const hidden = useFindings(undefined, 'hidden');
  const resolved = useFindings(undefined, 'resolved');
  const [fv, setFv] = useQueryFilters(['status']);
  const status = (fv.status || 'open') as SuggestionState | 'all';
  const reload = () => {
    open.reload();
    hidden.reload();
    resolved.reload();
  };
  const items = (r: typeof open): Finding[] =>
    r.result.state === 'ready' ? r.result.data.items : [];
  const byId = new Map<number, Finding>();
  for (const f of [...items(resolved), ...items(hidden), ...items(open)])
    byId.set(f.id, f);
  const all = ranked([...byId.values()]);
  const count = (st: SuggestionState) => all.filter((f) => stateOf(f) === st).length;
  const rows = all.filter((f) => status === 'all' || stateOf(f) === status);
  return (
    <Page>
      <PageHeader title={W.suggestions} lead={SUGGESTIONS_LEAD} />
      <AnalyticsFilters
        label={W.suggestions}
        filters={[
          {
            id: 'status',
            label: W.status,
            kind: 'chips',
            value: status,
            options: [
              { value: 'all', label: 'All', count: all.length },
              { value: 'open', label: W.open, count: count('open') },
              { value: 'applied', label: W.applied, count: count('applied') },
              { value: 'hidden', label: W.hidden, count: count('hidden') },
            ],
          },
        ]}
        onChange={(id, v) => setFv(id, v === 'open' ? '' : v)}
        count={plural(rows.length, 'suggestion', 'suggestions')}
      />
      <Load result={open.result} what="the suggestions" reload={reload}>
        {() => (
          <Pane title={W.suggestions} count={rows.length}>
            {rows.length === 0 ? (
              <Message tone="note">{W.noSuggestion}</Message>
            ) : (
              <SuggestionTable rows={rows} onChanged={reload} detail />
            )}
          </Pane>
        )}
      </Load>
    </Page>
  );
}
