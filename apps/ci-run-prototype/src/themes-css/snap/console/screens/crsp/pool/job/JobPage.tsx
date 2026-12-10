// LOOK295 (D525): the job page and the run page are one screen. An old job address (`/jobs/<id>`) opens its run with the job
// picked (`/runs/<run>?job=<id>`), keeping `?step=` and `?line=`. The screen is `pool/run/RunPage.tsx`.
import { Navigate, useLocation, useParams } from 'react-router-dom';
import { Load } from '../../../common';
import { useJobPage } from '../../common/model/pages';
import { runPath } from '../../common/paths';
import { WORDS } from '../../common/words';
import { Page } from '@snap/ui';

export function JobPage() {
  const { id = '' } = useParams();
  const { search } = useLocation();
  const { result, reload } = useJobPage(Number(id));
  return (
    <Page>
      <Load result={result} what="the job" reload={reload} heading={WORDS.job}>
        {(d) => {
          const [path, query = ''] = runPath(d.run.def.id, d.view.def.id).split('?');
          const keep = new URLSearchParams(search);
          const to = new URLSearchParams(query);
          for (const k of ['step', 'line'])
            if (keep.has(k)) to.set(k, keep.get(k) ?? '');
          return <Navigate to={`${path}?${to.toString()}`} replace />;
        }}
      </Load>
    </Page>
  );
}
