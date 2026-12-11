// LOOK306 (D535): what the run page's Run Summary shows after the facts and the Timeline | Flow tabs, each only when it has
// content (CRSP733 WP-B kept these in a "More" fold; the fold is gone from the summary, the job's own More stays): why it
// waits (the layer a queued job needs), artifacts, the attempts, what started next, when it
// should end and the task. The same shared parts as before; nothing is drawn empty.
import { Facts, Message, Stack, Status, Tabs, Text, TextLink } from '@snap/ui';
import type { Schemas } from '../../../../api/api';
import { ArtifactsPane } from '../../../jobs/RunPanes';
import { basisFor } from '../../../jobs/runBasis';
import { waitBanner } from '../../../jobs/runWords';
import { FOLLOW_UP_RUNNING, etaWords, followUpWords } from '../../../jobs/words';
import { LAYER_WORDS, LayerStep } from '../../../repositories/layerStep';
import { runPath } from '../../common/paths';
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

export function RunExtras({
  data,
  onAttempt,
  onChanged,
}: {
  data: RunPageData;
  onAttempt: (a: number) => void;
  onChanged: () => void;
}) {
  const run = data.raw;
  const banner = waitBanner(run);
  const earlier = run.attempts.filter((a) => a < run.attempt);
  const facts = [
    ...(run.task_id ? [{ name: 'Task', value: run.task_id }] : []),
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
  ];
  return (
    <>
      {run.overall_state === 'follow_up_running' ? (
        <Text>
          <Status kind="running" word={FOLLOW_UP_RUNNING} />
        </Text>
      ) : null}
      {banner ? <Message tone="needs-you">{banner}</Message> : null}
      <WaitingForLayer run={run} onChanged={onChanged} />
      <ArtifactsPane runId={run.id} hideEmpty />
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
      {facts.length > 0 ? <Facts items={facts} /> : null}
    </>
  );
}
