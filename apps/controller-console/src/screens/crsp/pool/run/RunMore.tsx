// CRSP733 WP-B: the "More" section of the run page. Every console feature of the run page that the prototype's page has no
// place for stays here, the same parts as before, nothing dropped (owner, Q2): why it waits (the layer a queued job needs),
// what went wrong (the failed step's log), annotations, artifacts, the attempts, what started next, when it should end, the
// savings of this run, and the checks of the commit. The page opens it only when the person asks.
import {
  Facts,
  Message,
  Stack,
  Status,
  Tabs,
  Text,
  TextLink,
  formatDateTime,
} from '@crsp/ui';
import type { Schemas } from '../../../../api/api';
import { SavingsPane } from '../../../insights/JobInsights';
import { AnnotationsPane, ArtifactsPane, WhatWentWrong } from '../../../jobs/RunPanes';
import { basisFor } from '../../../jobs/runBasis';
import { failedOf, waitBanner } from '../../../jobs/runWords';
import {
  FOLLOW_UP_RUNNING,
  etaWords,
  followUpWords,
  sourceWords,
  taskOf,
} from '../../../jobs/words';
import { LAYER_WORDS, LayerStep } from '../../../repositories/layerStep';
import { checksPath, runPath } from '../../common/paths';
import { RUN_WORDS } from '../../common/runPageWords';
import type { RunPageData } from '../../common/model/pages';

type RunItem = Schemas['RunItem'];

/** The layers the queued jobs of a run wait for, once each (CRSP522): the line and the same button as the Needs row. */
function WaitingForLayer({ run, onChanged }: { run: RunItem; onChanged: () => void }) {
  const seen = new Map<string, NonNullable<RunItem['jobs'][number]['wait_layer']>>();
  for (const j of run.jobs)
    if (j.state === 'queued' && j.wait_reason === 'missing_layer' && j.wait_layer)
      seen.set(`${j.wait_layer.repository_id}/${j.wait_layer.need_id}`, j.wait_layer);
  if (seen.size === 0) return null;
  return (
    <Stack>
      <Text>Why it waits</Text>
      {[...seen.values()].map((w) => (
        <Stack key={`${w.repository_id}/${w.need_id}`}>
          <Text>{LAYER_WORDS.waitsFor(w.layer)}</Text>
          <Text tone="muted">{LAYER_WORDS.runNeeds(w.layer)}</Text>
          <LayerStep
            repositoryId={w.repository_id}
            needId={w.need_id}
            layer={{ id: w.layer, route: w.route, state: w.state }}
            onNeeds={onChanged}
          />
        </Stack>
      ))}
    </Stack>
  );
}

export function RunMore({
  data,
  onAttempt,
  onChanged,
}: {
  data: RunPageData;
  onAttempt: (a: number) => void;
  onChanged: () => void;
}) {
  const run = data.raw;
  const first = failedOf(run)[0];
  const banner = waitBanner(run);
  const earlier = run.attempts.filter((a) => a < run.attempt);
  return (
    <Stack>
      {run.overall_state === 'follow_up_running' ? (
        <Text>
          <Status kind="running" word={FOLLOW_UP_RUNNING} />
        </Text>
      ) : null}
      {banner ? <Message tone="needs-you">{banner}</Message> : null}
      <WaitingForLayer run={run} onChanged={onChanged} />
      {first ? <WhatWentWrong job={first} /> : null}
      <AnnotationsPane runId={run.id} />
      <ArtifactsPane runId={run.id} />
      {run.attempts.length > 1 ? (
        <Tabs
          label="Attempts of this run"
          tabs={run.attempts.map((a) => ({ id: String(a), label: `Attempt ${a}` }))}
          current={String(run.attempt)}
          onChange={(a) => onAttempt(Number(a))}
        />
      ) : null}
      {earlier.length > 0 ? (
        <Text>
          Earlier attempts:{' '}
          {earlier.map((a, i) => (
            <span key={a}>
              {i > 0 ? ', ' : ''}
              <TextLink to={runPath(run.id, undefined, a)}>attempt {a}</TextLink>
            </span>
          ))}
          .
        </Text>
      ) : null}
      <Facts
        items={[
          { name: 'Task', value: taskOf(run) },
          { name: 'Commit and event', value: sourceWords(run) },
          {
            name: 'Pull request',
            value: run.pull_request
              ? `#${run.pull_request}${run.pull_request_title ? `, ${run.pull_request_title}` : ''}`
              : 'none',
          },
          { name: 'Started', value: formatDateTime(run.started_at ?? run.created_at) },
          ...(run.started_next.length > 0
            ? [
                {
                  name: 'Started next',
                  value: (
                    <Stack>
                      {run.started_next.map((f) => (
                        <Text key={f.run_id}>
                          <TextLink to={runPath(f.run_id)}>{f.workflow_name}</TextLink>
                          {followUpWords(f).slice(f.workflow_name.length)}
                        </Text>
                      ))}
                    </Stack>
                  ),
                },
              ]
            : []),
          ...(run.eta
            ? [{ name: 'Should end', value: `${etaWords(run.eta)}, ${basisFor(run)}` }]
            : []),
          {
            name: RUN_WORDS.checksOfCommit,
            value: (
              <TextLink to={checksPath(run.head_sha, run.repository)}>
                all checks of {run.head_sha.slice(0, 7)}
              </TextLink>
            ),
          },
          { name: RUN_WORDS.githubRunId, value: String(run.id) },
        ]}
      />
      <SavingsPane runId={run.id} />
    </Stack>
  );
}
