// Runners of one machine, on the machine's setup page (LOOK185). LOOK388: the list is the Runners list part.
// LOOK461 (D821): crsp does not place runners by itself: the tab opens with the proposal (what crsp suggests, to change and approve),
// then the list of what is made. No Change largest job.
// LOOK508 (RES26, owner 27 Dec): this tab is the only place runners are created, changed and removed. The form is the first pane: its heading counts
// the rules and the runners running now ("1 rule, 0 running now"), its button is named by the result ("Create 2 Linux runners").
// The runner page `/pool/runners/:id` stays for what the row does not hold (Q-S9).
import { Button, Cluster, Message, Pane, Stack, Table, Text } from '@snap/ui';
import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { unwrap, useClient, type Schemas } from '../../api/api';
import { useCommand, useLoad } from '../../api/hooks';
import { useVersion } from '../../live/LiveProvider';
import { Load } from '../common';
import { budgetInUnits } from '../budgetWords';
import { modelGet, type ProposalLine, type RunnerProposalData } from '../runnermodel/api';
import { HOLD } from '../runnermodel/capacity';
import { ProposalPane, proposalPath } from '../runnermodel/RunnerProposal';
import { KEPT_WORDS as K, PROPOSAL_WORDS as PW } from '../runnermodel/words';
import { RunnerListTable, canPause, resizeOf } from './Runners';

type Machine = Schemas['Machine'];
type Runner = Schemas['Runner'];

/** Pause or resume, drain and remove one runner; Remove opens the removal wizard (LOOK363, D626). */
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
  const navigate = useNavigate();
  const off = !admin;
  const error = act.error;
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
            reason={off ? why : !canPause(r) ? 'It is not online.' : undefined}
          >
            Pause
          </Button>
        ) : null}
        <Button
          onPress={() => void act.run('drain')}
          disabled={off || leaving}
          reason={off ? why : leaving ? 'It is already draining.' : undefined}
        >
          Drain
        </Button>
        <Button
          onPress={() =>
            void navigate(`/pool/runners/${encodeURIComponent(r.id)}/remove`)
          }
          disabled={off || r.state === 'removing'}
          reason={off ? why : r.state === 'removing' ? 'It is being removed.' : undefined}
        >
          Remove
        </Button>
      </Cluster>
      {error ? (
        <Message tone="problem">{`Could not change ${r.name}. ${error}`}</Message>
      ) : null}
    </Stack>
  );
}

/**
 * The runners of one machine. LOOK388 (owner D687): the list is the Setup > Runners list part (`RunnerListTable`), filtered to
 * this machine, so both pages look the same. LOOK461 (owner D821): above the list is the proposal, "Runners crsp suggests": what
 * crsp would make for each system the machine can serve, with the counts and sizes to change, and the button that makes them.
 * Nothing is made before that, and a change of the share asks again; the list below holds what is made.
 */
export function MachineRunners({ m }: { m: Machine }) {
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
  // LOOK463 (D823): the share is the one the Settings tab sets (the same two numbers), so the proposal, the verdict and the table follow it.
  const share = budgetInUnits(m);
  const proposal = useLoad(
    (signal) => modelGet<RunnerProposalData>(client, proposalPath(m.id), signal),
    [m.id, share.cpus, share.gb],
  );
  // A runner that drains to change size is read again every few seconds, so its row changes without a reload.
  const changing =
    result.state === 'ready' && result.data.items.some((r) => Boolean(resizeOf(r)));
  useEffect(() => {
    if (!changing) return;
    const t = setInterval(reload, 2000);
    return () => clearInterval(t);
  }, [changing, reload]);
  return (
    <Stack>
      <Load result={proposal.result} what={PW.loadFailed} reload={proposal.reload}>
        {(data) => (
          <ProposalPane
            title={PW.heading(
              data.lines.filter((l) => l.available && l.made.count > 0).length,
              (result.state === 'ready' ? result.data.items : []).filter(
                (r) => r.machine_id === m.id && r.state === 'busy',
              ).length,
            )}
            machineId={m.id}
            data={{ ...data, budget: { cpus: share.cpus, memory_gb: share.gb } }}
            reload={proposal.reload}
            onMade={reload}
          />
        )}
      </Load>
      <Load result={result} what="the runners" reload={reload}>
        {(data) => {
          const rows = data.items.filter((r) => r.machine_id === m.id);
          // The per-job runners (a container, a VM) are not listed one by one: one row each says they exist, per job, as many as fit.
          const lines =
            proposal.result.state === 'ready' ? proposal.result.data : undefined;
          const capacity = (lines?.lines ?? []).filter(
            (l) => l.available && l.kind === 'ephemeral' && l.made.count > 0,
          );
          const off = lines?.state === 'approved';
          return (
            <Pane title={PW.madeTitle}>
              {rows.length + capacity.length === 0 ? (
                <Text>{off ? PW.turnedOff : K.noRunnersYet}</Text>
              ) : (
                <Stack>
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
                              ? PW.capOption(HOLD[l.made.cap].name, HOLD[l.made.cap].cpus)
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
                </Stack>
              )}
            </Pane>
          );
        }}
      </Load>
    </Stack>
  );
}
