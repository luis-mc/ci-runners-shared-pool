// CRSP735 WP-C2, LOOK335 (owner D564, D565): Setup > Runners > one runner, nothing collapsible: the head with its facts
// (system, type, size, state), what needs the person, Setup (labels, isolation, backend, machine, registered, runner version,
// GitHub runner id), Dependencies (the keep setting with its pool default, the cache size when measured, Clear now with one
// confirmation), the recommendations and the actions. The one primary is Save in the bottom bar for the keep setting; it says
// nothing until the setting changed. No Now pane, no last jobs (LOOK327, D599).
// LOOK455, LOOK456 (D694, D816): the page is tabs: Overview, Settings (the keep setting, persistent runners only)
// and Issues, always last. CRSP935: Overview holds the Setup facts too (no About tab). There is no Activity tab: no job or event is kept for a runner. The tab is in the address (`?tab=`).
import {
  ActionBar,
  Button,
  DateTime,
  FactGrid,
  Message,
  PageHeader,
  Pane,
  SettingRow,
  SettingRows,
  Stack,
  Status,
  Tabs,
  Text,
  TextLink,
} from '@snap/ui';
import { useEffect, useState, type ReactNode } from 'react';
import { useLocation, useParams, useSearchParams } from 'react-router-dom';
import { unwrap, useClient, type Schemas } from '../../../../api/api';
import { usePageCrumbs } from '../../../../shell/pageCrumbs';
import {
  ElementProblems,
  onRunner,
  useProblemCount,
} from '../../../doctor/ElementProblems';
import type { Finding } from '../../../doctor/fixClient';
import { OS_WORD, kindWord } from '../../../runners/kinds';
import { LARGEST_JOB, SIZE_WORD, type SizeName } from '../../../runnermodel/words';
import { RunnerDetail, TEMP_LINE, type RunnerParts } from '../../../runners/RunnerPage';
import { isolationText, runnerStatus } from '../../../runners/Runners';
import { issuesLabel } from '../../common/pageTabs';
import { MACHINES_PATH, RUNNERS_PATH } from '../../common/paths';
import { Recommendations } from '../../common/runnerParts';
import { useRecommendations } from '../../common/model/seams';
import { RemoveRunnerPage } from './RemoveRunnerPage';
import { RUNNER_WORDS as W } from './words';

type Runner = Schemas['Runner'];
type FactItem = { name: string; value: ReactNode };

const SYSTEM = (r: Runner) => `${OS_WORD[r.os]} ${r.arch}`;

export function RunnerPage() {
  const { id = '' } = useParams();
  const client = useClient();
  // CRSP809: a runner that was removed has no page any more; its address shows the removal as done, never an error.
  // The controller keeps the plan for a while after the record is gone (runners R5.218).
  const [removed, setRemoved] = useState<boolean | undefined>(undefined);
  useEffect(() => {
    let on = true;
    unwrap(
      client.GET('/api/v1/runners/{runnerId}/removal', {
        params: { path: { runnerId: id } },
      }),
    ).then(
      (p) => on && setRemoved(p.record_gone),
      () => on && setRemoved(false),
    );
    return () => {
      on = false;
    };
  }, [client, id]);
  // While the removal check is out the runner page draws its own loading state (one h1, UX-1), never a blank page.
  if (removed) return <RemoveRunnerPage />;
  return <RunnerDetail compose={(p) => <RunnerBodyView {...p} />} />;
}

/** LOOK498: the Doctor names a runner by its id or by its own name; the page shows the name GitHub shows, so it matches both. */
const onThisRunner =
  (r: { id: string; name: string }): ((f: Finding) => boolean) =>
  (f) =>
    onRunner(r.name)(f) || onRunner(r.id)(f);

function RunnerBodyView({
  r,
  admin,
  why,
  problems,
  keepControl,
  keeps,
  keepSaved,
  setKeeps,
  saveDraft,
  saving,
  saveError,
  cache,
  actions,
  gate,
}: RunnerParts) {
  usePageCrumbs([
    { label: 'Pool', to: '/repositories' },
    { label: 'Runners', to: RUNNERS_PATH },
    { label: r.name },
  ]);
  const [query, setQuery] = useSearchParams();
  const { hash } = useLocation();
  const issueCount = useProblemCount(onThisRunner(r));
  const recommendations = useRecommendations({ runner: r.id });
  const s = runnerStatus(r);
  const persistent = r.kind === 'persistent';
  // LOOK456 (D816): a tab with nothing to show is left out (no controls on an ephemeral runner); the order of the rest stays and
  // Issues is always last.
  // CRSP935: Overview and About are one screen (the facts once); an old `?tab=about` address falls back to it.
  const tabIds: readonly ('overview' | 'settings' | 'issues')[] = [
    'overview',
    ...(persistent ? (['settings'] as const) : []),
    'issues',
  ];
  const tab =
    tabIds.find((t) => t === query.get('tab')) ??
    (hash.startsWith('#problem-') ? 'issues' : 'overview');
  // CRSP935: the facts once. System is in the labels, so it is not a row; Runs as is a row only for an Ephemeral VM.
  const facts: FactItem[] = [
    { name: 'State', value: <Status kind={s.kind} word={s.word} /> },
    // CRSP928 (D296) with CRSP935: the labels say ephemeral but not "a virtual machine", so that one kind word keeps its row.
    ...(kindWord(r) === 'Ephemeral VM' ? [{ name: 'Runs as', value: kindWord(r) }] : []),
    ...(r.size_class
      ? [
          {
            name: LARGEST_JOB,
            value: SIZE_WORD[r.size_class as SizeName] ?? r.size_class,
          },
        ]
      : []),
    { name: 'Labels (runs-on)', value: r.labels.join(', ') },
    { name: 'Isolation', value: isolationText(r) },
    { name: 'Backend', value: r.backend },
    {
      name: 'Machine',
      value: (
        <TextLink to={`${MACHINES_PATH}/${r.machine_id}`}>{r.machine_name}</TextLink>
      ),
    },
    ...(r.created_at
      ? [{ name: 'Registered', value: <DateTime value={r.created_at} /> }]
      : []),
    ...(r.runner_version ? [{ name: 'Runner version', value: r.runner_version }] : []),
    ...(r.github_runner_id !== undefined
      ? [{ name: 'GitHub runner ID', value: String(r.github_runner_id) }]
      : []),
  ];
  return (
    <>
      <PageHeader title={r.name} lead={`${SYSTEM(r)}, ${kindWord(r).toLowerCase()}.`} />
      <Tabs
        label={W.sections}
        tabs={tabIds.map((t) =>
          t === 'issues'
            ? {
                id: t,
                label: issuesLabel(issueCount),
                tone: issueCount > 0 ? ('problem' as const) : undefined,
              }
            : { id: t, label: W.tab[t] },
        )}
        current={tab}
        onChange={(next) =>
          setQuery(
            (q) => {
              const n = new URLSearchParams(q);
              if (next === 'overview') n.delete('tab');
              else n.set('tab', next);
              return n;
            },
            { replace: true },
          )
        }
      />
      {tab === 'issues' ? (
        <ElementProblems
          match={onThisRunner(r)}
          title={W.issuesPane}
          emptyText={W.issuesNone}
        />
      ) : null}
      {tab === 'overview' ? (
        <>
          <FactGrid dense items={facts} />
          {problems}
          {recommendations && recommendations.length > 0 ? (
            <Pane title="Recommendations" count={recommendations.length}>
              <Recommendations items={recommendations} />
            </Pane>
          ) : null}
          {gate}
          {actions}
        </>
      ) : null}
      {tab === 'settings' && persistent ? (
        <>
          <Pane title="Dependencies">
            <Stack>
              <SettingRows>
                <SettingRow
                  name={W.keepName}
                  scope={W.keepScope}
                  defaultText={W.keepDefault}
                  same={keeps}
                  onUseDefault={() => setKeeps(true)}
                  control={keepControl}
                />
              </SettingRows>
              <Text>
                {keeps
                  ? `${TEMP_LINE} Downloaded dependencies stay for the next job.`
                  : `${TEMP_LINE} Downloaded dependencies are removed after each job too.`}
              </Text>
              {cache}
            </Stack>
          </Pane>
          {saveError ? (
            <Message tone="problem">{`Could not save. ${saveError}`}</Message>
          ) : null}
          <ActionBar
            label="Runner"
            status={
              keeps !== keepSaved
                ? `Keep downloaded dependencies: ${keeps ? 'Yes' : 'No'}`
                : ''
            }
            primary={
              <Button
                kind="primary"
                busy={saving}
                busyLabel="Saving"
                disabled={!admin || keeps === keepSaved}
                reason={admin ? undefined : why}
                onPress={saveDraft}
              >
                Save
              </Button>
            }
          />
        </>
      ) : null}
    </>
  );
}
