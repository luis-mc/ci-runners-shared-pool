// CRSP964: the one part that says a repository's CI needs Postgres, on every page that shows it (the repository page and
// the Review of Turn on). Detected, offered, on, detection wrong, no database needed.
import { Button, Pane, StatusRow, StatusRows } from '@snap/ui';
import { useState } from 'react';
import { useClient } from '../../api/api';
import { useLoad } from '../../api/hooks';
import { useSession } from '../../auth/session';
import { modelGet, modelPost } from '../runnermodel/api';
import { DB_WORDS as W } from './jobDatabaseWords';

export interface JobDatabaseInfo {
  id: number;
  full_name: string;
  state: 'found' | 'on' | 'not_needed' | 'none';
  evidence: { file: string; job: string; text: string }[];
}

function Row({
  d,
  poolOn,
  named,
  onSet,
}: {
  d: JobDatabaseInfo;
  poolOn: boolean;
  named: boolean;
  onSet: () => void;
}) {
  const client = useClient();
  const session = useSession();
  const [busy, setBusy] = useState(false);
  const off = session.can('admin') ? undefined : session.whyNot('admin');
  const set = async (state: JobDatabaseInfo['state']) => {
    setBusy(true);
    await new Promise((r) => setTimeout(r, 800));
    await modelPost(client, `/api/v1/repositories/${d.id}/job-database`, { state });
    setBusy(false);
    onSet();
  };
  const press = (label: string, state: JobDatabaseInfo['state'], primary = false) => (
    <Button
      kind={primary ? 'primary' : 'default'}
      onPress={() => void set(state)}
      busy={busy}
      busyLabel={W.saving}
      disabled={off !== undefined}
      reason={off}
    >
      {label}
    </Button>
  );
  const seen = d.evidence.map((e) => W.evidence(e.file, e.job, e.text)).join(' · ');
  const name = named ? `${d.full_name.split('/').pop()}: ` : '';
  if (d.state === 'on')
    return (
      <StatusRow
        kind="ok"
        word={W.word.on}
        title={`${name}${W.title.on}`}
        detail={poolOn ? W.detail.on : W.detail.onLater}
        actions={press(W.turnOff, 'not_needed')}
      />
    );
  if (d.state === 'not_needed')
    return (
      <StatusRow
        kind="off"
        word={W.word.wrong}
        title={`${name}${W.title.wrong}`}
        detail={W.detail.wrong(seen)}
        actions={press(W.give, 'on')}
      />
    );
  if (d.state === 'none')
    return (
      <StatusRow
        kind="off"
        word={W.word.none}
        title={`${name}${W.title.none}`}
        actions={press(W.give, 'on')}
      />
    );
  return (
    <StatusRow
      kind="waiting"
      word={W.word.found}
      title={`${name}${W.title.found}`}
      detail={poolOn ? W.detail.found(seen) : W.detail.detected(seen)}
      actions={
        <>
          {press(W.give, 'on', true)}
          {press(W.wrong, 'not_needed')}
        </>
      }
    />
  );
}

/** One repository (its page), or several (the Review of Turn on, which names each that has a need). */
export function JobDatabase({
  repositoryIds,
  poolOn,
}: {
  repositoryIds: readonly number[];
  poolOn: boolean;
}) {
  const client = useClient();
  const [tick, setTick] = useState(0);
  const q = useLoad(
    () =>
      Promise.all(
        repositoryIds.map(async (id) => ({
          id,
          ...(await modelGet<Omit<JobDatabaseInfo, 'id'>>(
            client,
            `/api/v1/repositories/${id}/job-database`,
          )),
        })),
      ),
    [client, repositoryIds.join(',')],
    [tick],
  );
  if (q.result.state !== 'ready' || repositoryIds.length === 0) return null;
  const named = repositoryIds.length > 1;
  // In a list of several repositories one with no need takes no row; with no need at all, one row says so.
  const shown = named ? q.result.data.filter((d) => d.state !== 'none') : q.result.data;
  return (
    <Pane title={W.pane} id="job-database">
      <StatusRows label={W.pane}>
        {shown.length === 0 ? (
          <StatusRow kind="off" word={W.word.none} title={W.title.none} />
        ) : (
          shown.map((d) => (
            <Row
              key={d.id}
              d={d}
              poolOn={poolOn}
              named={named}
              onSet={() => setTick((n) => n + 1)}
            />
          ))
        )}
      </StatusRows>
    </Pane>
  );
}
