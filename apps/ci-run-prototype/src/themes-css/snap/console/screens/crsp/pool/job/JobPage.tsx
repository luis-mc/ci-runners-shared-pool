// LOOK295, LOOK297: the job address `/jobs/<id>` shows the run screen (`pool/run/RunPage.tsx`) with that job picked, so the
// Jobs tab stays lit and the address stays; `?step=` and `?line=` are kept. This file only finds the run of the job.
import { useParams } from 'react-router-dom';
import { Load } from '../../../common';
import { useJobDetail } from '../../../jobs/api';
import { WORDS } from '../../common/words';
import { RunScreen } from '../run/RunPage';

export function JobPage() {
  const { id = '' } = useParams();
  const { result, reload } = useJobDetail(Number(id));
  return (
    <Load result={result} what="the job" reload={reload} heading={WORDS.job}>
      {(d) => <RunScreen key={d.id} runId={d.run_id} jobId={d.id} base="jobs" />}
    </Load>
  );
}
