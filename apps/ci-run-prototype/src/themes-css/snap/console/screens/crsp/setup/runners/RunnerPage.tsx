// CRSP735 WP-C2, LOOK335 (owner D564, D565): Setup > Runners > one runner, ONE page, nothing collapsible: the head with
// its facts (system, type, size, state), what needs the person, Setup (labels, isolation, backend, machine, registered,
// runner version, GitHub runner id), Dependencies (the keep setting with its pool default, the cache size when measured,
// Clear now with one confirmation), the recommendations and the actions. The one primary is Save in the bottom bar for
// the keep setting; it says nothing until the setting changed. No Now pane, no last jobs (LOOK327).
// LOOK455, LOOK456 (D694, D816): Overview, Settings (the keep setting, persistent only), About (Setup) and Issues, always last.
import {
  ElementProblems,
  onRunner,
  useProblemCount,
} from '../../../doctor/ElementProblems';
import {
  DateTime,
  FactGrid,
  ActionBar,
  Button,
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
import type { Schemas } from '../../../../api/api';
import { KIND_NAMES, OS_WORD } from '../../../runners/kinds';
import { LARGEST_JOB, SIZE_WORD, type SizeName } from '../../../runnermodel/words';
import { RunnerDetail, TEMP_LINE, type RunnerParts } from '../../../runners/RunnerPage';
import { isolationText, runnerStatus } from '../../../runners/Runners';
import { useRecommendations } from '../../common/model/seams';
import { usePageCrumbs } from '../../common/crumbs';
import { issuesLabel } from '../../common/pageTabs';
import { MACHINES_PATH, RUNNERS_PATH } from '../../common/paths';
import { Recommendations } from '../../common/runnerParts';
import { RUNNER_WORDS as W } from './words';
import { RemoveRunnerPage, readRemoval } from './RemoveRunnerPage';
import { VmStartPane, vmStartOfRunner } from './VmStartPane';

type Runner = Schemas['Runner'];
type FactItem = { name: string; value: ReactNode };

const SYSTEM = (r: Runner) => `${OS_WORD[r.os]} ${r.arch}`;

export function RunnerPage() {
  const { id = '' } = useParams();
  // LOOK363: a runner that was removed has no page any more; its address shows the removal as done, not an error.
  const [removed, setRemoved] = useState<boolean | undefined>(undefined);
  useEffect(() => {
    let on = true;
    readRemoval(id)
      .then((p) => on && setRemoved(p?.status === 'done'))
      .catch(() => on && setRemoved(false));
    return () => {
      on = false;
    };
  }, [id]);
  if (removed === undefined) return null;
  if (removed) return <RemoveRunnerPage />;
  return <RunnerDetail compose={(p) => <RunnerBodyView {...p} />} />;
}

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
  const issueCount = useProblemCount(onRunner(r.name));
  const recommendations = useRecommendations({ runner: r.id });
  const s = runnerStatus(r);
  const persistent = r.kind === 'persistent';
  // CRSP921: a Windows VM runner shows the start stage times of its machine.
  const vmStart = vmStartOfRunner(r);
  // LOOK456 (D816): Overview, Settings, About, Issues. A tab with nothing to show is left out (no controls on an ephemeral runner, no jobs or
  // events are kept for a runner), the order of the rest stays and Issues is always last.
  const tabIds = [
    'overview',
    ...(persistent ? ['settings'] : []),
    'about',
    'issues',
  ] as const;
  const { hash } = useLocation();
  const tab =
    tabIds.find((t) => t === query.get('tab')) ??
    (hash.startsWith('#problem-') ? 'issues' : 'overview');
  const facts: FactItem[] = [
    { name: 'System', value: SYSTEM(r) },
    {
      name: 'Runs as',
      // CRSP921: a Windows VM runner is a fresh virtual machine for every job, not a container.
      value: r.backend === 'hyperv' ? 'Ephemeral VM' : KIND_NAMES[r.kind],
    },
    ...(r.size_class
      ? [
          {
            name: LARGEST_JOB,
            value: SIZE_WORD[r.size_class as SizeName] ?? r.size_class,
          },
        ]
      : []),
    { name: 'State', value: <Status kind={s.kind} word={s.word} /> },
  ];
  const setup: FactItem[] = [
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
      <PageTitle r={r} />
      <Tabs
        label="Runner sections"
        tabs={tabIds.map((t) =>
          t === 'issues'
            ? {
                id: t,
                label: issuesLabel(issueCount),
                tone: issueCount > 0 ? ('problem' as const) : undefined,
              }
            : {
                id: t,
                label:
                  { overview: 'Overview', settings: 'Settings', about: 'About' }[t] ?? t,
              },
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
          match={onRunner(r.name)}
          title="Runner issues"
          emptyText="This runner has no issue."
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
          {vmStart ? <VmStartPane report={vmStart} /> : null}
          {gate}
          {actions}
        </>
      ) : null}
      {tab === 'about' ? (
        <Pane title="Setup">
          <FactGrid dense items={setup} />
        </Pane>
      ) : null}
      {tab === 'settings' && persistent ? (
        <>
          <Pane title="Dependencies">
            <Stack>
              <SettingRows>
                <SettingRow
                  follows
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

function PageTitle({ r }: { r: Runner }) {
  return (
    <PageHeader
      title={r.name}
      lead={`${SYSTEM(r)}, ${(r.backend === 'hyperv' ? 'Ephemeral VM' : KIND_NAMES[r.kind]).toLowerCase()}.`}
    />
  );
}
