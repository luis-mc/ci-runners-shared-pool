// LOOK300 (D530): a job has one address, `/runs/<run>/jobs/<job>`. The old `/jobs/<id>` finds the job's run and moves
// there, keeping the query (`step`, `line` and the review settings), so every link to a job lands on that address.
import { Navigate, useLocation, useParams } from 'react-router-dom';
import { Load } from '../../../common';
import { useJobDetail } from '../../../jobs/api';
import { runPath } from '../../common/paths';
import { WORDS } from '../../common/words';

export function JobPage() {
  const { id = '' } = useParams();
  const { search } = useLocation();
  const { result, reload } = useJobDetail(Number(id));
  return (
    <Load result={result} what="the job" reload={reload} heading={WORDS.job}>
      {(d) => <Navigate to={`${runPath(d.run_id, d.id)}${search}`} replace />}
    </Load>
  );
}
