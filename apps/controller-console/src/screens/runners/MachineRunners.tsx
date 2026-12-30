// Runners of one machine, on the machine's setup page (LOOK185, prototype `RunnersScreen` row and `AddRunners` pane).
// LOOK-RUNNERS (owner 21 Dec 2026): runners are made only here, by the "Runners crsp suggests" pane; there is no Add form.
// LOOK508 (RES26, owner 27 Dec): the form pane's heading counts the rules and the runners running now ("Runners: 1 rule, 0 running now"), its
// button is named by the result ("Create 2 Linux runners"), and the list is "Made on this machine": a rule row for a per-job system, then one row per kept runner.
// The list rows open the runner page, which pauses, drains or removes it. The runner page `/pool/runners/:id` stays for what the row does not hold (Q-S9).
import { Button, Cluster, Message, Pane, Stack, Table, Text } from '@crsp/ui';
import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { unwrap, useClient, type Schemas } from '../../api/api';
import { useCommand, useLoad } from '../../api/hooks';
import { useVersion } from '../../live/LiveProvider';
import { Load } from '../common';
import { RUNNERS_PATH } from '../crsp/common/paths';
import { modelGet, type ProposalLine, type RunnerProposalData } from '../runnermodel/api';
import { HOLD } from '../runnermodel/capacity';
import { ProposalPane, proposalPath } from '../runnermodel/RunnerProposal';
import { rulesOf, runningNow } from '../runnermodel/runnerCounts';
import { KEPT_WORDS as K, PROPOSAL_WORDS as PW } from '../runnermodel/words';
import { REMOVE_WORDS as RW } from '../crsp/setup/runners/words';
import { RunnerListTable, canPause, resizeOf } from './Runners';
import { WAITING_WORDS, isOnline } from './waiting';

type Machine = Schemas['Machine'];
type Runner = Schemas['Runner'];

/** The words of a runner row: what it is, in one line under its name. */
export function runnerLine(r: Runner): string {
  const labels = r.labels.length > 0 ? `, labels ${r.labels.join(', ')}` : '';
  return `${r.backend}${labels}.`;
}

/** Pause or resume, drain and remove one runner; Remove opens the removal wizard (CRSP809, D626). */
export function RunnerActions({
  r,
  admin,
  why,
  onChanged,
}: {
  r: Runner;
  admin: boolean;
  why: string | undefined;
  onChanged: () => void;
}) {
  const client = useClient();
  const navigate = useNavigate();
  // CRSP712: a paused runner has the state `paused`; `stopped` is a stopped service, a different state.
  const paused = r.state === 'paused';
  const mayPause = r.managed && r.kind === 'persistent';
  const leaving = r.state === 'draining' || r.state === 'removing';
  const act = useCommand(async (what: 'pause' | 'resume' | 'drain') => {
    const path = {
      pause: '/api/v1/runners/{runnerId}/pause',
      resume: '/api/v1/runners/{runnerId}/resume',
      drain: '/api/v1/runners/{runnerId}/drain',
    } as const;
    await unwrap(client.POST(path[what], { params: { path: { runnerId: r.id } } }));
    onChanged();
  });
  const off = !admin;
  // LOOK498: a runner that is not online (waiting for GitHub, failed, stopped) has nothing to drain.
  const notOnline = !isOnline(r) && r.state !== 'paused' && !leaving;
  const removing = r.removal !== undefined && r.removal.state !== 'done';
  return (
    <Stack gap="tight">
      <Cluster>
        {paused ? (
          <Button
            onPress={() => void act.run('resume')}
            busy={act.busy}
            busyLabel="Resuming"
            disabled={off}
            reason={why}
          >
            Resume
          </Button>
        ) : mayPause ? (
          <Button
            onPress={() => void act.run('pause')}
            busy={act.busy}
            busyLabel="Pausing"
            disabled={off || !canPause(r)}
            reason={off ? why : !canPause(r) ? WAITING_WORDS.notOnline : undefined}
          >
            Pause
          </Button>
        ) : null}
        <Button
          onPress={() => void act.run('drain')}
          disabled={off || leaving || notOnline}
          reason={
            off
              ? why
              : leaving
                ? 'It is already draining.'
                : notOnline
                  ? WAITING_WORDS.notOnline
                  : undefined
          }
        >
          Drain
        </Button>
        <Button
          onPress={() =>
            void navigate(`${RUNNERS_PATH}/${encodeURIComponent(r.id)}/remove`)
          }
          disabled={off}
          reason={why}
        >
          {removing ? RW.open : 'Remove'}
        </Button>
      </Cluster>
      {act.error ? (
        <Message tone="problem">{`Could not change ${r.name}. ${act.error}`}</Message>
      ) : null}
    </Stack>
  );
}

/** The runners of one machine under crsp's suggestion. */
export function MachineRunners({ m, flat = false }: { m: Machine; flat?: boolean }) {
  const client = useClient();
  const v = useVersion('runners');
  const { result, reload } = useLoad(
    (signal) =>
      unwrap(
        client.GET('/api/v1/runners', {
          params: { query: { machine_id: m.id } },
          signal,
        }),
      ),
    [m.id],
    [v],
  );
  // A runner that drains to change size is read again every few seconds, so its row changes without a reload.
  const changing =
    result.state === 'ready' && result.data.items.some((r) => Boolean(resizeOf(r)));
  useEffect(() => {
    if (!changing) return;
    const t = setInterval(reload, 2000);
    return () => clearInterval(t);
  }, [changing, reload]);
  const proposal = useLoad(
    (signal) => modelGet<RunnerProposalData>(client, proposalPath(m.id), signal),
    [m.id],
  );
  return (
    <>
      {/* LOOK461 (D821): crsp suggests, the person changes and approves; nothing is made before. */}
      <Load result={proposal.result} what={PW.loadFailed} reload={proposal.reload}>
        {(data) => (
          <ProposalPane
            title={PW.heading(
              rulesOf(data),
              runningNow(
                result.state === 'ready'
                  ? result.data.items.filter((r) => r.machine_id === m.id)
                  : [],
              ),
            )}
            machineId={m.id}
            data={data}
            reload={() => {
              proposal.reload();
              reload();
            }}
            onMade={reload}
            notOnline={
              result.state === 'ready'
                ? result.data.items.filter(
                    (r) =>
                      r.machine_id === m.id &&
                      r.managed &&
                      r.kind === 'persistent' &&
                      r.state !== 'paused' &&
                      !isOnline(r),
                  ).length
                : 0
            }
          />
        )}
      </Load>
      <Load result={result} what="the runners" reload={reload}>
        {(data) => {
          const rows = data.items.filter((r) => r.machine_id === m.id);
          // LOOK463 (D823): the per-job runners (a container, a VM) are not listed one by one: one row each says they exist, per job, as many as fit.
          const lines =
            proposal.result.state === 'ready' ? proposal.result.data : undefined;
          const capacity = (lines?.lines ?? []).filter(
            (l) => l.available && l.kind === 'ephemeral' && l.made.count > 0,
          );
          const off = lines?.state === 'approved';
          return (
            <>
              <Pane
                title={PW.madeTitle}
                count={rows.length}
                {...(rows.length > 3 && !flat
                  ? { fold: { summary: `${rows.length} runners` } }
                  : {})}
              >
                {rows.length + capacity.length === 0 ? (
                  <Text>{off ? PW.turnedOff : K.noRunnersYet}</Text>
                ) : (
                  <>
                    {capacity.length > 0 ? (
                      <Table
                        caption={PW.capacityCaption(m.name)}
                        columns={[
                          {
                            id: 'name',
                            header: PW.colRunner,
                            cell: (l: ProposalLine) =>
                              PW.perJobRule(PW.capacityWhat[l.id] ?? l.how, l.made.count),
                            grow: 2,
                          },
                          {
                            id: 'kind',
                            header: PW.colKind,
                            cell: () => K.kindFresh,
                            kind: 'fit',
                          },
                          {
                            id: 'size',
                            header: PW.colSize,
                            cell: (l: ProposalLine) =>
                              l.made.cap
                                ? PW.capOption(
                                    HOLD[l.made.cap].name,
                                    HOLD[l.made.cap].cpus,
                                  )
                                : PW.capNone,
                            kind: 'fit',
                          },
                        ]}
                        rows={capacity}
                        rowKey={(l) => l.id}
                        rowLabel={(l) => PW.capacityWhat[l.id] ?? l.how}
                      />
                    ) : null}
                    {rows.length > 0 ? (
                      <RunnerListTable
                        rows={rows}
                        caption={`Runners on ${m.name}`}
                        hideMachine
                      />
                    ) : null}
                  </>
                )}
              </Pane>
            </>
          );
        }}
      </Load>
    </>
  );
}
