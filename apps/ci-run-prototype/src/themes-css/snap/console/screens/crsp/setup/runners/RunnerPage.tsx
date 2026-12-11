// CRSP735 WP-C2 (prototype `runner12.RunnerPageScreen`): Setup > Runners > one runner. The head is the prototype's:
// the title, the facts (system, type, size, state), what needs the person, the setup with its setting row, and the
// recommendations the controller has for this runner. LOOK327 (owner): no Now pane, no last jobs and no current job; Setup
// is the pool's management, and the Pool section says what runs. Everything else the console
// keeps for a runner (its actions, the dependency cache, the listener gate) is in the one More section at the end.
import { ElementProblems, onRunner } from '../../../doctor/ElementProblems';
import {
  DateTime,
  FactGrid,
  PageHeader,
  MoreSection,
  Pane,
  SettingRow,
  SettingRows,
  Status,
  TextLink,
} from '@snap/ui';
import type { ReactNode } from 'react';
import type { Schemas } from '../../../../api/api';
import { KIND_NAMES, OS_WORD } from '../../../runners/kinds';
import { RunnerDetail, keepsText } from '../../../runners/RunnerPage';
import { isolationText, runnerStatus } from '../../../runners/Runners';
import { useRecommendations } from '../../common/model/seams';
import { usePageCrumbs } from '../../common/crumbs';
import { MACHINES_PATH, RUNNERS_PATH } from '../../common/paths';
import { WORDS } from '../../common/words';
import { Recommendations } from '../../common/runnerParts';
import { RUNNER_WORDS as W } from './words';

type Runner = Schemas['Runner'];
type FactItem = { name: string; value: ReactNode };

const SYSTEM = (r: Runner) => `${OS_WORD[r.os]} ${r.arch}`;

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
      ? [{ name: 'GitHub runner id', value: String(r.github_runner_id) }]
      : []),
  ];
  return (
    <>
      <PageTitle r={r} />
      <FactGrid dense items={facts} />
      <ElementProblems match={onRunner(r.name)} />
      {problems}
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
