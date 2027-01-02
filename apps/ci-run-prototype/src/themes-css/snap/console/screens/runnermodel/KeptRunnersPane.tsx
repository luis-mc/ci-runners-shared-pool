// LOOK368 (D94, D95): Pool configuration's values of the runner model, open like every frame (LOOK402, D732: frames never fold): start a persistent runner
// clean after 100 jobs or 7 days (a drain and a register again from clean) (LOOK403, D734: no pre-started runners). Plain fields with a quiet reset line when a value differs from crsp's default (LOOK402); a number saves on its own,
// as the Pool pane's numbers do.
import { Message, NumberField, Pane, SettingRow, SettingRows } from '@snap/ui';
import { useClient } from '../../api/api';
import { useCommand, useLoad } from '../../api/hooks';
import { useSession } from '../../auth/session';
import { modelGet, modelPut, type KeptRunnerSettings } from './api';
import { MODEL_WORDS, jobsWord } from './words';

const PATH = '/api/v1/settings/kept-runners';
export const KEPT_DEFAULTS: KeptRunnerSettings = {
  recycle_jobs: 100,
  recycle_days: 7,
};

export function KeptRunnersPane() {
  const client = useClient();
  const session = useSession();
  const locked = session.can('admin') ? undefined : session.whyNot('admin');
  const { result, reload } = useLoad(
    (signal) => modelGet<KeptRunnerSettings>(client, PATH, signal),
    [],
  );
  const v = result.state === 'ready' ? result.data : KEPT_DEFAULTS;
  const save = useCommand(async (next: Partial<KeptRunnerSettings>) => {
    await modelPut<KeptRunnerSettings>(client, PATH, next);
    reload();
  });
  return (
    <Pane title={MODEL_WORDS.advancedTitle}>
      <SettingRows>
        <SettingRow
          name={MODEL_WORDS.recycleJobs}
          defaultText={jobsWord(KEPT_DEFAULTS.recycle_jobs)}
          same={v.recycle_jobs === KEPT_DEFAULTS.recycle_jobs}
          locked={locked}
          onUseDefault={() => void save.run({ recycle_jobs: KEPT_DEFAULTS.recycle_jobs })}
          control={
            <NumberField
              label={MODEL_WORDS.recycleJobs}
              help={MODEL_WORDS.recycleJobsHelp}
              value={v.recycle_jobs}
              unit="jobs"
              min={1}
              max={10000}
              onChange={(n) => void save.run({ recycle_jobs: n })}
            />
          }
        />
        <SettingRow
          name={MODEL_WORDS.recycleDays}
          defaultText={`${KEPT_DEFAULTS.recycle_days} days`}
          same={v.recycle_days === KEPT_DEFAULTS.recycle_days}
          locked={locked}
          onUseDefault={() => void save.run({ recycle_days: KEPT_DEFAULTS.recycle_days })}
          control={
            <NumberField
              label={MODEL_WORDS.recycleDays}
              value={v.recycle_days}
              unit="days"
              min={1}
              max={90}
              onChange={(n) => void save.run({ recycle_days: n })}
            />
          }
        />
      </SettingRows>
      {save.error ? (
        <Message tone="problem">{`Could not save. ${save.error}`}</Message>
      ) : null}
    </Pane>
  );
}
