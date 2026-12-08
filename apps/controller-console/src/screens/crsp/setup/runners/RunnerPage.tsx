// CRSP735 WP-C2 (prototype `runner12.RunnerPageScreen`): Setup > Runners > one runner. The head is the prototype's:
// the title, the facts (system, type, size, state, current job), what needs the person, the Now pane, the last 10 jobs,
// the setup with its setting row, and the recommendations the controller has for this runner. Everything else the console
// keeps for a runner (its actions, the dependency cache, the listener gate) is in the one More section at the end.
import { ElementProblems, onRunner } from '../../../doctor/ElementProblems';
import {
  DateTime,
  FactGrid,
  PageHeader,
  Message,
  MoreSection,
  Pane,
  SettingRow,
  SettingRows,
  Status,
  Table,
  TextLink,
} from '@crsp/ui';
import type { ReactNode } from 'react';
import type { Schemas } from '../../../../api/api';
import { Load } from '../../../common';
import { KIND_NAMES, OS_WORD } from '../../../runners/kinds';
import { RunnerDetail, keepsText } from '../../../runners/RunnerPage';
import { isolationText, runnerStatus } from '../../../runners/Runners';
import { JobDetail, jobColumns } from '../../common/JobRows';
import { dur } from '../../common/format';
import { JobLink, MachineLink, RunLink, jobPath } from '../../common/links';
import { useFinishedJobs, useLiveJobs } from '../../common/model/hooks';
import { useRecommendations } from '../../common/model/seams';
import { usePageCrumbs } from '../../common/crumbs';
import { MACHINES_PATH, RUNNERS_PATH } from '../../common/paths';
import { WORDS } from '../../common/words';
import { Recommendations } from '../../common/runnerParts';
import { RUNNER_WORDS as W } from './words';

type Runner = Schemas['Runner'];
type FactItem = { name: string; value: ReactNode };

const SYSTEM = (r: Runner) => `${OS_WORD[r.os]} ${r.arch}`;

function NowPane({ r }: { r: Runner }) {
  const live = useLiveJobs({ runner: r.name });
  const item =
    live.state === 'ready'
      ? live.data.rows.find((j) => j.state === 'running')
      : undefined;
  const step = item?.view.steps.find((s) => s.state === 'running');
  const facts: FactItem[] = [
    {
      name: 'Job',
      value: item ? <JobLink job={{ id: item.id, name: item.job.name }} /> : W.nothing,
    },
    {
      name: 'Run',
      value: item ? <RunLink run={item.run} job={item.id} /> : W.none,
    },
    { name: 'Step', value: step ? step.name : W.none },
    { name: 'Elapsed', value: item ? dur(item.ran) : W.none },
    {
      name: 'Log',
      value: item ? <TextLink to={jobPath(item.id)}>{W.openLog}</TextLink> : W.none,
    },
    {
      name: 'Machine',
      value: <MachineLink id={r.machine_id} name={r.machine_name} />,
    },
    ...(r.runner_version ? [{ name: 'Runner version', value: r.runner_version }] : []),
  ];
  return (
    <Pane title="Now">
      <FactGrid dense items={facts} />
    </Pane>
  );
}

function LastJobs({ r }: { r: Runner }) {
  const done = useFinishedJobs({ runner: r.name }, 10);
  return (
    <Load result={done} what="the jobs of this runner" reload={() => undefined}>
      {(page) => {
        const rows = page.rows.slice(0, 10);
        return (
          <Pane title="Last 10 jobs" count={rows.length}>
            {rows.length === 0 ? (
              <Message tone="note">{W.noJobs}</Message>
            ) : (
              <Table
                caption={W.jobsCaption}
                columns={jobColumns(true)}
                rows={rows}
                rowKey={(j) => j.job.id}
                rowLabel={(j) => j.job.name}
                fold="lines"
                detail={{
                  label: 'Timeline',
                  rowOpen: true,
                  render: (j) => <JobDetail item={j} />,
                }}
              />
            )}
          </Pane>
        );
      }}
    </Load>
  );
}

export function RunnerPage() {
  return (
    <RunnerDetail
      compose={({ r, problems, keepControl, keeps, saveKeeps, rest }) => (
        <RunnerBodyView
          r={r}
          problems={problems}
          keepControl={keepControl}
          keeps={keeps}
          saveKeeps={saveKeeps}
          rest={rest}
        />
      )}
    />
  );
}

function RunnerBodyView({
  r,
  problems,
  keepControl,
  keeps,
  saveKeeps,
  rest,
}: {
  r: Runner;
  problems: ReactNode;
  keepControl: ReactNode;
  keeps: boolean;
  saveKeeps: (next: boolean) => void;
  rest: ReactNode;
}) {
  usePageCrumbs([
    { label: 'Pool', to: '/repositories' },
    { label: 'Runners', to: RUNNERS_PATH },
    { label: r.name },
  ]);
  const recommendations = useRecommendations({ runner: r.id });
  const s = runnerStatus(r);
  const persistent = r.kind === 'persistent';
  const facts: FactItem[] = [
    { name: 'System', value: SYSTEM(r) },
    {
      name: 'Type',
      value: [KIND_NAMES[r.kind], keepsText(r)].filter(Boolean).join('. '),
    },
    ...(r.size_class ? [{ name: 'Size', value: r.size_class }] : []),
    { name: 'State', value: <Status kind={s.kind} word={s.word} /> },
    {
      name: 'Current job',
      value: r.current_job ? (
        <JobLink job={{ id: r.current_job.id, name: r.current_job.job_name }} />
      ) : (
        W.nothing
      ),
    },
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
    ...(r.github_runner_id !== undefined
      ? [{ name: 'GitHub runner id', value: String(r.github_runner_id) }]
      : []),
  ];
  return (
    <>
      <PageTitle r={r} />
      <FactGrid dense items={facts} />
      <ElementProblems match={onRunner(r.name)} />
      {problems}
      <NowPane r={r} />
      <LastJobs r={r} />
      <Pane title="Setup">
        <FactGrid dense items={setup} />
        {persistent ? (
          <SettingRows>
            <SettingRow
              name={W.keepName}
              scope={W.keepScope}
              defaultText={W.keepDefault}
              same={keeps}
              onUseDefault={() => saveKeeps(true)}
              control={keepControl}
            />
          </SettingRows>
        ) : null}
      </Pane>
      {recommendations && recommendations.length > 0 ? (
        <Pane title="Recommendations" count={recommendations.length}>
          <Recommendations items={recommendations} />
        </Pane>
      ) : null}
      <MoreSection title={WORDS.more}>{rest}</MoreSection>
    </>
  );
}

function PageTitle({ r }: { r: Runner }) {
  return <PageHeader title={r.name} lead={`${SYSTEM(r)}, ${KIND_NAMES[r.kind]}.`} />;
}
