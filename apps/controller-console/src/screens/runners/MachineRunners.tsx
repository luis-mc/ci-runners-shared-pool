// Runners of one machine, on the machine's setup page (LOOK185, prototype `RunnersScreen` row and `AddRunners` pane).
// The list rows pause, drain or remove a runner; Add runners is one inline form with a real Review inside the pane
// (Q-S1). The runner page `/pool/runners/:id` stays for what the row does not hold (Q-S9).
import {
  BulletList,
  Button,
  CheckRow,
  Cluster,
  LinkButton,
  Message,
  Pane,
  Segmented,
  Stack,
  Status,
  Table,
  Text,
  TextLink,
  type Column,
} from '@crsp/ui';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { unwrap, useClient, type Schemas } from '../../api/api';
import { useCommand, useLoad } from '../../api/hooks';
import { useSession } from '../../auth/session';
import { useVersion } from '../../live/LiveProvider';
import { TIMING } from '../../timing';
import { Load } from '../common';
import { needsYes, type Plan } from '../repositories/plans';
import { RUNNERS_PATH } from '../crsp/common/paths';
import { modelGet, type ProposalLine, type RunnerProposalData } from '../runnermodel/api';
import { HOLD } from '../runnermodel/capacity';
import { ProposalPane, proposalPath } from '../runnermodel/RunnerProposal';
import { KEPT_WORDS as K, PROPOSAL_WORDS as PW } from '../runnermodel/words';
import { REMOVE_WORDS as RW } from '../crsp/setup/runners/words';
import { canPause, runnerStatus } from './Runners';

type Machine = Schemas['Machine'];
type Runner = Schemas['Runner'];

/** A machine takes at most this many runners (prototype `MAX_RUNNERS`); the controller refuses a plan over it. */
export const MAX_RUNNERS = 8;
type Count = '1' | '2' | '3' | '4';

/** The words of a runner row: what it is, in one line under its name. */
export function runnerLine(r: Runner): string {
  const labels = r.labels.length > 0 ? `, labels ${r.labels.join(', ')}` : '';
  return `${r.backend}${labels}.`;
}

/** Room for more runners on a machine, never below 0. */
export function roomFor(count: number): number {
  return Math.max(MAX_RUNNERS - count, 0);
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

/** Add runners inline: how many, which labels, Review the steps, then Create. */
export function AddRunnersInline({
  m,
  count,
  baseLabels,
  onChanged,
  flat = false,
}: {
  m: Machine;
  count: number;
  baseLabels: readonly string[];
  onChanged: () => void;
  /** No fold: the pane is always open. */
  flat?: boolean;
}) {
  const client = useClient();
  const session = useSession();
  const admin = session.can('admin');
  const why = session.whyNot('admin');
  const all = [...new Set([...baseLabels, ...(m.os === 'linux' ? ['gpu'] : [])])];
  const [n, setN] = useState<Count>('1');
  const [labels, setLabels] = useState<readonly string[]>(baseLabels);
  const [plan, setPlan] = useState<Plan | undefined>(undefined);
  const [state, setState] = useState<'form' | 'review' | 'working' | 'done'>('form');
  const room = roomFor(count);
  const over = Number(n) > room;
  const refusal = over
    ? `Only ${room} more fit on this machine.`
    : labels.length === 0
      ? 'Pick at least one label.'
      : !admin
        ? why
        : undefined;
  const review = useCommand(async () => {
    const p = await unwrap(
      client.POST('/api/v1/runner-plans', {
        body: {
          os: m.os,
          kind: 'ephemeral',
          machine_id: m.id,
          count: Number(n),
          labels: [...labels],
        },
      }),
    );
    if (p.steps.length === 0)
      throw new Error('Nothing would be added with these choices.');
    setPlan(p);
    setState('review');
  });
  const create = useCommand(async () => {
    if (!plan) return;
    setState('working');
    let p = await unwrap(
      client.POST('/api/v1/runner-plans/{planId}/apply', {
        params: { path: { planId: plan.id } },
        body: { approved_steps: needsYes(plan) },
      }),
    );
    for (
      let i = 0;
      i < 600 && (p.state === 'applying' || p.state === 'planned');
      i += 1
    ) {
      await new Promise((r) => setTimeout(r, TIMING.planPollMs));
      p = await unwrap(
        client.GET('/api/v1/runner-plans/{planId}', {
          params: { path: { planId: p.id } },
        }),
      );
    }
    setPlan(p);
    if (p.state !== 'done')
      throw new Error('The runners were not all added. Try Add runners again.');
    setState('done');
    onChanged();
  });
  useEffect(() => {
    // A failed create returns the form's Review so the person can press it again.
    if (create.error && state === 'working') setState('review');
  }, [create.error, state]);
  return (
    <Pane
      title="Add runners"
      {...(flat ? {} : { fold: { summary: `Room for ${room} more on ${m.name}` } })}
    >
      <Text tone="muted">{`Room for ${room} more on ${m.name}.`}</Text>
      {state === 'form' ? (
        <>
          <Segmented<Count>
            label="How many runners"
            allLabel={null}
            value={n}
            onChange={(v) => v && setN(v)}
            options={(['1', '2', '3', '4'] as const).map((v) => ({
              value: v,
              label: `${v} ${v === '1' ? 'runner' : 'runners'}`,
            }))}
          />
          {all.map((l) => (
            <CheckRow
              key={l}
              label={l}
              checked={labels.includes(l)}
              onChange={(on) =>
                setLabels(on ? [...labels, l] : labels.filter((x) => x !== l))
              }
              {...(l === 'gpu' ? { help: 'Only jobs that ask for gpu use it.' } : {})}
            />
          ))}
          <Text tone="muted">
            {`crsp makes the runner, registers it with GitHub and keeps it clean after each job. A machine takes at most ${MAX_RUNNERS} runners; its ${m.settings.job_slots} slots decide how many jobs run at once.`}
          </Text>
          <Button
            onPress={() => void review.run()}
            busy={review.busy}
            busyLabel="Reading the steps"
            disabled={refusal !== undefined}
            reason={refusal}
          >
            {`Review ${n} ${n === '1' ? 'runner' : 'runners'}`}
          </Button>
        </>
      ) : null}
      {state === 'review' || state === 'working' ? (
        <>
          <Text>
            Review: these steps run on {m.name}. Your code and workflows are not touched.
          </Text>
          <BulletList items={(plan?.steps ?? []).map((s) => s.text)} />
          <Button
            onPress={() => void create.run()}
            busy={state === 'working'}
            busyLabel="Creating"
          >
            {`Create ${n} ${n === '1' ? 'runner' : 'runners'}`}
          </Button>
          <Button onPress={() => setState('form')} disabled={state === 'working'}>
            Back
          </Button>
        </>
      ) : null}
      {state === 'done' ? (
        <>
          <Message tone="done">The runners are added and registered with GitHub.</Message>
          <Button onPress={() => setState('form')}>Add more</Button>
        </>
      ) : null}
      {review.error ? (
        <Message tone="problem">{`Could not plan the runners. ${review.error}`}</Message>
      ) : null}
      {create.error ? (
        <Message tone="problem">{`Could not add the runners. ${create.error}`}</Message>
      ) : null}
    </Pane>
  );
}

function columns(): Column<Runner>[] {
  return [
    {
      id: 'state',
      header: 'State',
      cell: (r) => {
        const s = runnerStatus(r);
        return <Status kind={s.kind} word={s.word} />;
      },
      kind: 'fit',
      sort: (r) => r.state,
    },
    {
      id: 'name',
      header: 'Runner',
      cell: (r) => (
        <Stack gap="tight">
          <TextLink to={`/pool/runners/${r.id}`}>{r.name}</TextLink>
          <Text tone="muted">{runnerLine(r)}</Text>
        </Stack>
      ),
      // The runner's reason can be a long engine message with a path in it: the table cuts it to one line and offers the
      // whole text under the row (a path inside a narrow line is never broken between its letters).
      long: (r) => (r.reason ? { full: r.reason } : null),
      title: (r) => r.name,
      sort: (r) => r.name,
    },
    {
      id: 'act',
      header: 'Actions',
      // The row opens the runner's own page; Pause, Drain and Remove are there (design system, Row action words: Open).
      cell: (r) => <LinkButton to={`/pool/runners/${r.id}`}>Open</LinkButton>,
    },
  ];
}

/** The runners of one machine and the inline Add runners pane. */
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
            machineId={m.id}
            data={data}
            reload={() => {
              proposal.reload();
              reload();
            }}
            onMade={reload}
          />
        )}
      </Load>
      <Load result={result} what="the runners" reload={reload}>
        {(data) => {
          const rows = data.items.filter((r) => r.machine_id === m.id);
          const labels = rows[0]?.labels ?? [];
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
                title="Runners"
                count={rows.length}
                {...(rows.length > 3 && !flat
                  ? { fold: { summary: `${rows.length} runners` } }
                  : {})}
              >
                {rows.length + capacity.length === 0 ? (
                  <Text>{off ? PW.turnedOff : 'No runners yet. Add runners below.'}</Text>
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
                              PW.capacityName(PW.capacityWhat[l.id] ?? l.how),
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
                      <Table
                        caption={`Runners on ${m.name}`}
                        columns={columns()}
                        rows={rows}
                        rowKey={(r) => r.id}
                        rowLabel={(r) => r.name}
                      />
                    ) : null}
                  </>
                )}
                <Text tone="muted">
                  Open a runner to pause it, drain it or remove it.
                </Text>
                <LinkButton to={`/pool/runners?machine=${m.id}`}>
                  See this machine&apos;s runners
                </LinkButton>
              </Pane>
              <AddRunnersInline
                m={m}
                count={rows.length}
                baseLabels={labels}
                onChanged={reload}
                flat={flat}
              />
            </>
          );
        }}
      </Load>
    </>
  );
}
