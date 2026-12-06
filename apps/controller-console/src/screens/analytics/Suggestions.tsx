// Analytics > Suggestions (LOOK181, prototype SuggestionsScreen): the ranked list with a Review before applying fold
// per row, Details, Hide is on the suggestion page, and the "Hidden for 7 days" fold with Show it again (P9).
// Minutes are the API's estimate a week (Q-A7). No repository chips (Q-A4).
import {
  Button,
  Disclosure,
  Empty,
  LinkButton,
  Message,
  Page,
  PageHeader,
  Pane,
  Section,
  Stack,
  Status,
  Strong,
  Text,
  TextLink,
} from '@crsp/ui';
import { useState } from 'react';
import { useClient } from '../../api/api';
import { useCommand } from '../../api/hooks';
import { Load } from '../common';
import { unhideFinding, useFindings } from '../insights/api';
import {
  BACKLOG_WORDS,
  SUGGESTION_WORDS as W,
  confidenceOf,
  ranked,
  savesWords,
  suggestionsLead,
  titleWithRepository,
  type Finding,
} from '../insights/words';
import { ReviewBlock } from './ReviewBlock';

export const suggestionPath = (f: Pick<Finding, 'id'>): string =>
  `/analytics/suggestions/${f.id}`;

function Row({
  f,
  rank,
  applied,
  onApplied,
}: {
  f: Finding;
  rank: number;
  applied: boolean;
  onApplied: () => void;
}) {
  return (
    <Stack gap="tight">
      <Text>
        <Status kind={applied ? 'ok' : 'info'} word={applied ? 'applied' : `#${rank}`} />{' '}
        <TextLink to={suggestionPath(f)}>
          <Strong>{titleWithRepository(f)}</Strong>
        </TextLink>
      </Text>
      <Text tone="muted">
        {`${f.fix} ${savesWords(f.minutes_saved_week)} Confidence: ${confidenceOf(f)}.`}
      </Text>
      <Text>
        <LinkButton to={suggestionPath(f)}>{W.details}</LinkButton>
      </Text>
      {f.action_kind && !applied ? (
        <Disclosure summary={`${W.review}: ${f.title}`}>
          <ReviewBlock finding={f} onApplied={onApplied} />
        </Disclosure>
      ) : null}
    </Stack>
  );
}

function HiddenRow({ f, onShown }: { f: Finding; onShown: () => void }) {
  const client = useClient();
  const show = useCommand(async () => {
    await unhideFinding(client, f.id);
    onShown();
  });
  return (
    <Stack gap="tight">
      <Text>
        {titleWithRepository(f)}{' '}
        <Button onPress={() => void show.run()} busy={show.busy} busyLabel={W.showing}>
          {W.showAgain}
        </Button>
      </Text>
      {show.error ? (
        <Message tone="problem" dismissible={false}>
          {show.error}
        </Message>
      ) : null}
    </Stack>
  );
}

export function Suggestions() {
  const open = useFindings(undefined);
  const hidden = useFindings(undefined, 'hidden');
  const [applied, setApplied] = useState<ReadonlySet<number>>(new Set());
  const reloadAll = () => {
    open.reload();
    hidden.reload();
  };
  return (
    <Page>
      {open.result.state === 'failed' ? <PageHeader title={W.title} /> : null}
      <Load result={open.result} what="the suggestions" reload={open.reload}>
        {(page) => {
          const items = ranked(page.items);
          const still = items.filter((f) => !applied.has(f.id)).length;
          const list = hidden.result.state === 'ready' ? hidden.result.data.items : [];
          return (
            <>
              <PageHeader title={W.title} lead={suggestionsLead(still)} />
              {page.not_read_yet ? (
                <Message tone="note" dismissible={false}>
                  {BACKLOG_WORDS(page.not_read_yet.jobs, page.not_read_yet.until)}
                </Message>
              ) : null}
              <Section title={W.ranked} count={items.length}>
                {items.length === 0 ? (
                  <Empty title="Nothing to do. crsp found no waste in the last 7 days." />
                ) : (
                  <Stack>
                    {items.map((f, i) => (
                      <Row
                        key={f.id}
                        f={f}
                        rank={i + 1}
                        applied={applied.has(f.id)}
                        onApplied={() => setApplied((s) => new Set(s).add(f.id))}
                      />
                    ))}
                  </Stack>
                )}
              </Section>
              {list.length > 0 ? (
                <Pane
                  title={W.hidden}
                  count={list.length}
                  fold={{ summary: list.map((f) => f.title).join('; ') }}
                >
                  <Stack>
                    {list.map((f) => (
                      <HiddenRow key={f.id} f={f} onShown={reloadAll} />
                    ))}
                  </Stack>
                </Pane>
              ) : null}
            </>
          );
        }}
      </Load>
    </Page>
  );
}
