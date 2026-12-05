// LOOK138 (D215, D216, D223): what the Setup pages had in the console and lost in the prototype, put back with the
// rule "problems first, the rest folded": machine actions and limits, runner trouble with one fix each, the repository's
// rules and checks, images and caches detail, demand, the ways to add a machine, the pool summary and Cloud overflow.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Button,
  CheckRow,
  ChoiceField,
  FactGrid,
  Message,
  NumberField,
  Page,
  PageHeader,
  Pane,
  Segmented,
  Status,
  Switch,
  Table,
  TextField,
  type Column,
} from '@crsp/ui';
import {
  JOBS,
  MACHINES,
  clock,
  jobAt,
  machineLoadAt,
  machineWindowAt,
  repoShort,
  type MachineDef,
} from './data';
import { Live, runsOnLine } from './pages5';
import {
  machineHealthAt,
  flip,
  log,
  renamePool,
  runFix,
  saveSetting,
  SETTING_DEFS,
  useStore,
  type Store,
} from './store';
import { useSim } from './sim';
import { Crumbs } from './ui6';

/** Demo trouble is switched on by a preset (`?problem=runners`, `image`, `repooff`), as the machine problems are. */
export const hasProblem = (k: string) =>
  (new URLSearchParams(window.location.search).get('problem') ?? '').includes(k);

const person = (text: string, code: string) =>
  log({ kind: 'person', who: 'luis-mc', text, code: `${code} actor=luis-mc` });

// ---------------------------------------------------------------------------------------------------------------
// Runners in trouble: failed, offline and unmanaged first, with the reason and one fix (audit section 2)

export interface Trouble {
  id: string;
  machineId: string;
  name: string;
  kind: 'failed' | 'unmanaged' | 'record' | 'labels';
  word: string;
  reason: string;
  fix: string;
  busy: string;
  audit: string;
}

export function troubleOf(s: Store): Trouble[] {
  if (!hasProblem('runners')) return [];
  const all: Trouble[] = [
    {
      id: 'rt-reg',
      machineId: 'gameroompc',
      name: 'pool-7',
      kind: 'failed',
      word: 'failed',
      reason: 'GitHub refused the registration: the one-time token had expired.',
      fix: 'Register again',
      busy: 'Registering',
      audit: 'luis-mc registered runner pool-7 on GameRoomPC again.',
    },
    {
      id: 'rt-gh',
      machineId: 'linuxsrv',
      name: 'old-linuxsrv-runner',
      kind: 'unmanaged',
      word: 'not managed',
      reason: 'It is on GitHub, but no machine runs it and crsp did not make it.',
      fix: 'Delete registration',
      busy: 'Deleting',
      audit: 'luis-mc deleted the GitHub registration of old-linuxsrv-runner.',
    },
    {
      id: 'rt-rec',
      machineId: 'macmini',
      name: 'tart-3',
      kind: 'record',
      word: 'offline',
      reason:
        'crsp has a record of it, but the machine no longer has the VM and GitHub has no runner.',
      fix: 'Remove',
      busy: 'Removing',
      audit: 'luis-mc removed the record of runner tart-3 on Mac mini.',
    },
    {
      id: 'rt-lab',
      machineId: 'rpi5',
      name: 'pool-1',
      kind: 'labels',
      word: 'wrong labels',
      reason: 'It has the labels linux and arm64 but no crsp-pool, so no job picks it.',
      fix: 'Replace',
      busy: 'Replacing',
      audit:
        'luis-mc replaced runner pool-1 on Raspberry Pi 5 with one that has the right labels.',
    },
  ];
  return all.filter((x) => !s.fixed[x.id]);
}

export function TroubleRows({ items, s }: { items: readonly Trouble[]; s: Store }) {
  return (
    <ul className="p-plain">
      {items.map((x) => {
        const m = MACHINES.find((y) => y.id === x.machineId);
        return (
          <li key={x.id} className="p-row">
            <span className="p-row__main">
              <Status kind="failed" word={x.word} /> <b>{x.name}</b>
              <span className="p-sub">
                {m?.name}. {x.reason}
              </span>
            </span>
            <span className="p-row__act">
              <Button
                kind="primary"
                busy={Boolean(s.busy[x.id])}
                busyLabel={x.busy}
                onPress={() =>
                  runFix(x.id, 1500, {
                    kind: 'person',
                    who: 'luis-mc',
                    text: x.audit,
                    code: `runner.fix id=${x.id} actor=luis-mc`,
                  })
                }
              >
                {x.fix}
              </Button>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// Machine page: problems first, then folded actions and limits

export function MachineProblems({
  m,
  state,
  s,
  t,
}: {
  m: MachineDef;
  state: string;
  s: Store;
  t: number;
}) {
  const win = machineWindowAt(m, t);
  const running = JOBS.filter(
    (j) => j.machine === m.id && jobAt(j, t).state === 'running',
  );
  const stopped = s.flags[`stop-${m.id}`];
  const longer = s.flags[`wait-${m.id}`];
  const cpuCap = hasProblem('runners') && m.id === 'winbuild' && !s.fixed['cpucap'];
  const items: React.ReactNode[] = [];
  if (state === 'offline')
    items.push(
      <li key="rec" className="p-row">
        <span className="p-row__main">
          <Status kind="failed" word="offline" /> <b>Recovery</b>
          <span className="p-sub">
            No report since {clock(win?.from ?? t)}: {win?.why ?? 'no heartbeat'}. crsp
            can ask the machine's agent to start again; if it does not answer, restart the
            computer.
          </span>
        </span>
        <span className="p-row__act">
          <Button
            kind="primary"
            busy={Boolean(s.busy[`m-${m.id}`])}
            busyLabel="Reaching it"
            onPress={() =>
              runFix(`m-${m.id}`, 1800, {
                kind: 'person',
                who: 'luis-mc',
                text: `luis-mc ran Recovery on ${m.name}.`,
                code: `machine.recover machine=${m.id} actor=luis-mc`,
              })
            }
          >
            Try to reach it again
          </Button>
        </span>
      </li>,
    );
  if (state === 'draining')
    items.push(
      <li key="held" className="p-row">
        <span className="p-row__main">
          <Status kind="waiting" word="draining" />{' '}
          <b>
            Drain is held by {running.length} {running.length === 1 ? 'job' : 'jobs'}
          </b>
          <span className="p-sub">
            {win?.why ?? 'A restart is pending'}.{' '}
            {running
              .map((j) => `${j.name} (running since ${clock(jobAt(j, t).def.startAt)})`)
              .join(', ') || 'Nothing holds it now.'}{' '}
            {longer
              ? 'crsp waits 30 more minutes before it stops them.'
              : 'crsp waits 15 minutes, then stops them.'}
          </span>
        </span>
        <span className="p-row__act">
          <Button
            busy={Boolean(s.busy[`wait-${m.id}`])}
            busyLabel="Waiting longer"
            disabled={longer}
            reason="Already waiting 30 more minutes."
            reasonQuiet
            onPress={() =>
              flip(`wait-${m.id}`, true, 900, {
                kind: 'person',
                who: 'luis-mc',
                text: `luis-mc let ${m.name} wait 30 more minutes for its jobs.`,
                code: `machine.drain_wait machine=${m.id} minutes=30 actor=luis-mc`,
              })
            }
          >
            Wait longer
          </Button>
        </span>
      </li>,
    );
  if (stopped)
    items.push(
      <li key="stop" className="p-row">
        <span className="p-row__main">
          <Status kind="off" word="stopped" /> <b>New jobs are stopped on {m.name}</b>
          <span className="p-sub">
            Running jobs finish. Open Machine actions to resume.
          </span>
        </span>
      </li>,
    );
  if (cpuCap)
    items.push(
      <li key="cap" className="p-row">
        <span className="p-row__main">
          <Status kind="failed" word="problem" /> <b>CPU cap failed</b>
          <span className="p-sub">
            Windows kept its own limit, so jobs may use more than {m.cpuBudget}% of the
            processor.
          </span>
        </span>
        <span className="p-row__act">
          <Button
            busy={Boolean(s.busy['cpucap'])}
            busyLabel="Setting it"
            onPress={() =>
              runFix('cpucap', 1400, {
                kind: 'person',
                who: 'luis-mc',
                text: `luis-mc set the CPU cap on ${m.name} again.`,
                code: `machine.cpucap machine=${m.id} actor=luis-mc`,
              })
            }
          >
            Set it again
          </Button>
        </span>
      </li>,
    );
  if (items.length === 0) return null;
  return (
    <Pane title="Needs you" count={items.length} tone="problem">
      <ul className="p-plain">{items}</ul>
    </Pane>
  );
}

export function MachineActionsPane({ m, s }: { m: MachineDef; s: Store }) {
  const stopped = Boolean(s.flags[`stop-${m.id}`]);
  const gone = Boolean(s.flags[`gone-${m.id}`]);
  const [confirm, setConfirm] = useState(false);
  return (
    <Pane
      title="Machine actions"
      fold={{
        summary: 'Stop or resume new jobs, restart the service, remove from the pool',
      }}
    >
      <ul className="p-plain">
        <li className="p-row">
          <span className="p-row__main">
            <b>{stopped ? 'Resume new jobs' : 'Stop new jobs'}</b>
            <span className="p-sub">
              {stopped
                ? 'No new job starts here. Resume lets the next waiting job in.'
                : 'Running jobs finish; no new job starts here until you resume.'}
            </span>
          </span>
          <span className="p-row__act">
            <Button
              busy={Boolean(s.busy[`stop-${m.id}`])}
              busyLabel={stopped ? 'Resuming' : 'Stopping'}
              onPress={() =>
                flip(`stop-${m.id}`, !stopped, 900, {
                  kind: 'person',
                  who: 'luis-mc',
                  text: `luis-mc ${stopped ? 'resumed' : 'stopped'} new jobs on ${m.name}.`,
                  code: `machine.${stopped ? 'resume' : 'stop'} machine=${m.id} actor=luis-mc`,
                })
              }
            >
              {stopped ? 'Resume' : 'Stop new jobs'}
            </Button>
          </span>
        </li>
        <li className="p-row">
          <span className="p-row__main">
            <b>Restart the crsp service</b>
            <span className="p-sub">
              Restarts the agent on {m.name}; runners keep their jobs.
            </span>
          </span>
          <span className="p-row__act">
            {s.fixed[`restart-${m.id}`] ? (
              <Status kind="ok" word="restarted" />
            ) : (
              <Button
                busy={Boolean(s.busy[`restart-${m.id}`])}
                busyLabel="Restarting"
                onPress={() =>
                  runFix(`restart-${m.id}`, 1600, {
                    kind: 'person',
                    who: 'luis-mc',
                    text: `luis-mc restarted the crsp service on ${m.name}.`,
                    code: `machine.restart_service machine=${m.id} actor=luis-mc`,
                  })
                }
              >
                Restart
              </Button>
            )}
          </span>
        </li>
        <li className="p-row">
          <span className="p-row__main">
            <b>Remove from the pool</b>
            <span className="p-sub">
              Deletes its {m.runners.length} runners from GitHub and forgets the machine.
              You can add it again.
            </span>
          </span>
          <span className="p-row__act">
            {gone ? (
              <Status kind="off" word="removed" />
            ) : confirm ? (
              <>
                <span>Remove {m.name}?</span>
                <Button
                  kind="danger"
                  busy={Boolean(s.busy[`gone-${m.id}`])}
                  busyLabel="Removing"
                  onPress={() => {
                    setConfirm(false);
                    flip(`gone-${m.id}`, true, 1600, {
                      kind: 'person',
                      who: 'luis-mc',
                      text: `luis-mc removed ${m.name} from the pool.`,
                      code: `machine.remove machine=${m.id} actor=luis-mc`,
                    });
                  }}
                >
                  Remove
                </Button>
                <Button onPress={() => setConfirm(false)}>Cancel</Button>
              </>
            ) : (
              <Button onPress={() => setConfirm(true)}>Remove from pool</Button>
            )}
          </span>
        </li>
      </ul>
    </Pane>
  );
}

const BACKEND_NAMES: Record<string, string> = {
  container: 'Docker containers',
  'tart-vm': 'Tart VMs',
  host: 'Host runners',
  native: 'Native Windows',
};

export function MachineLimitsPane({ m }: { m: MachineDef }) {
  const { t } = useSim();
  const s = useStore();
  const h = machineHealthAt(m.id, t, s);
  const mine = [...new Set(m.runners.map((r) => r.backend))];
  const [mem, setMem] = useState(m.memoryBudget);
  const [cpu, setCpu] = useState(m.cpuBudget);
  const [slots, setSlots] = useState(m.slots);
  const [finish, setFinish] = useState(15);
  const [hook, setHook] = useState(120);
  const [keep, setKeep] = useState(20);
  const [backends, setBackends] = useState<readonly string[]>(mine);
  const [battery, setBattery] = useState(true);
  const [cap, setCap] = useState(30);
  const [until, setUntil] = useState('');
  const [compact, setCompact] = useState('idle');
  const [saved, setSaved] = useState(false);
  const off = mine.filter((b) => !backends.includes(b));
  return (
    <Pane
      title="Limits and schedule"
      fold={{
        summary: `Memory ${mem}%, CPU ${cpu}%, ${slots} slots; ${battery ? 'pauses on battery' : 'runs on battery'}`,
      }}
    >
      {off.length ? (
        <Message tone="problem">
          {off.map((b) => BACKEND_NAMES[b]).join(' and ')}{' '}
          {off.length === 1 ? 'is' : 'are'} not allowed here, but runners use{' '}
          {off.length === 1 ? 'it' : 'them'}. Their jobs wait until you allow{' '}
          {off.length === 1 ? 'it' : 'them'} again.
        </Message>
      ) : null}
      <div className="p-two">
        <div>
          <NumberField
            label="Memory jobs may use"
            unit="%"
            min={30}
            max={95}
            value={mem}
            onChange={(v) => {
              setMem(v);
              setSaved(false);
            }}
          />
          <NumberField
            label="CPU jobs may use"
            unit="%"
            min={20}
            max={95}
            value={cpu}
            onChange={(v) => {
              setCpu(v);
              setSaved(false);
            }}
          />
          <NumberField
            label="Slots (jobs at once)"
            min={1}
            max={12}
            value={slots}
            onChange={(v) => {
              setSlots(v);
              setSaved(false);
            }}
          />
          <NumberField
            label="Time a draining machine gives jobs to finish"
            unit="min"
            min={1}
            max={240}
            value={finish}
            onChange={(v) => {
              setFinish(v);
              setSaved(false);
            }}
          />
          <NumberField
            label="Wait for the job-started hook"
            unit="s"
            min={10}
            max={600}
            value={hook}
            onChange={(v) => {
              setHook(v);
              setSaved(false);
            }}
          />
          <NumberField
            label="Free disk to keep"
            unit="GB"
            min={5}
            max={200}
            value={keep}
            onChange={(v) => {
              setKeep(v);
              setSaved(false);
            }}
          />
        </div>
        <div>
          <p className="p-fold-line">Allowed backends on {m.name}</p>
          {mine.map((b) => (
            <CheckRow
              key={b}
              label={BACKEND_NAMES[b] ?? b}
              checked={backends.includes(b)}
              onChange={(on) => {
                setBackends(on ? [...backends, b] : backends.filter((x) => x !== b));
                setSaved(false);
              }}
            />
          ))}
          <p className="p-fold-line">When it works</p>
          <Switch
            label="Pause new jobs on battery"
            on={battery}
            onChange={(v) => {
              setBattery(v);
              setSaved(false);
            }}
          />
          <NumberField
            label="CPU cap while someone uses the computer"
            unit="%"
            min={10}
            max={90}
            value={cap}
            onChange={(v) => {
              setCap(v);
              setSaved(false);
            }}
          />
          <TextField
            label="Paused until"
            value={until}
            onChange={(v) => {
              setUntil(v);
              setSaved(false);
            }}
            help="A date and time, or empty for no pause."
            width="short"
          />
          {h.dockerUse ? (
            <ChoiceField
              label="Compact the Docker disk"
              value={compact}
              onChange={(v) => {
                setCompact(v);
                setSaved(false);
              }}
              choices={[
                { value: 'idle', label: 'When idle, weekly' },
                { value: 'low', label: 'When free disk is under the limit' },
                { value: 'never', label: 'Never' },
              ]}
            />
          ) : null}
        </div>
      </div>
      <p className="p-fold-line">
        <Button
          kind="primary"
          disabled={saved}
          reason="Nothing changed yet."
          reasonQuiet
          onPress={() => {
            setSaved(true);
            person(
              `luis-mc changed the limits of ${m.name}.`,
              `machine.limits machine=${m.id} mem=${mem} cpu=${cpu} slots=${slots}`,
            );
          }}
        >
          Save limits
        </Button>
      </p>
    </Pane>
  );
}

/** Runners of one machine that do not need a fix: identical lines are one line with a count. */
export function groupLine(names: readonly string[]): string {
  return names.length === 1 ? names[0]! : `${names.length} runners`;
}

// ---------------------------------------------------------------------------------------------------------------
// Repository page

export const DETECT = (labels: readonly string[]) =>
  labels.includes('macos')
    ? { name: 'macos15-xcode16 (Tart VM)', layers: 'macOS 15, Xcode 16' }
    : labels.includes('windows')
      ? { name: 'Windows host', layers: 'MSBuild 17, Windows SDK 10.0.26100' }
      : {
          name: 'crsp-linux:24.04',
          layers: 'Ubuntu 24.04, Node 22, pnpm, Go 1.24, Docker CLI',
        };

export function RepoOffPane({
  repo,
  off,
  why,
}: {
  repo: string;
  off: boolean;
  why: string;
}) {
  const s = useStore();
  const [confirm, setConfirm] = useState(false);
  const key = `off-${repo}`;
  return (
    <>
      {off ? (
        <Message tone="problem">
          {repoShort(repo)} is off the pool. {why} Its jobs run on GitHub-hosted runners
          until you turn it on.{' '}
          <Button
            kind="primary"
            busy={Boolean(s.busy[key])}
            busyLabel="Turning on"
            onPress={() =>
              flip(key, false, 1200, {
                kind: 'person',
                who: 'luis-mc',
                text: `luis-mc turned the pool on for ${repoShort(repo)}.`,
                code: `repo.enable repo=${repo}`,
              })
            }
          >
            Turn on
          </Button>
        </Message>
      ) : (
        <Pane
          title="Stop using the pool"
          fold={{ summary: 'Turn this repository off; its jobs go back to GitHub' }}
        >
          <p className="p-fold-line">
            Turning {repoShort(repo)} off tells crsp to stop serving it. Nothing in the
            repository changes; jobs that ask for the pool wait until you turn it on
            again.
          </p>
          {confirm ? (
            <p className="p-fold-line">
              Turn {repoShort(repo)} off?{' '}
              <Button
                kind="danger"
                busy={Boolean(s.busy[key])}
                busyLabel="Turning off"
                onPress={() => {
                  setConfirm(false);
                  flip(key, true, 1200, {
                    kind: 'person',
                    who: 'luis-mc',
                    text: `luis-mc turned the pool off for ${repoShort(repo)}.`,
                    code: `repo.disable repo=${repo}`,
                  });
                }}
              >
                Turn off
              </Button>{' '}
              <Button onPress={() => setConfirm(false)}>Cancel</Button>
            </p>
          ) : (
            <Button onPress={() => setConfirm(true)}>Turn off for this repository</Button>
          )}
        </Pane>
      )}
    </>
  );
}

export function RepoCloudRow({ repo }: { repo: string }) {
  const s = useStore();
  const pool = s.settings.cloud ?? 'off';
  const [v, setV] = useState('follow');
  const [saved, setSaved] = useState('follow');
  return (
    <Pane
      title="Cloud overflow"
      fold={{
        summary:
          v === 'follow'
            ? `Follows the pool: ${pool === 'off' ? 'off' : `after ${pool} minutes`}`
            : v === 'never'
              ? 'Never for this repository'
              : 'Allowed for this repository',
      }}
    >
      <p className="p-fold-line">
        The pool setting is{' '}
        {pool === 'off' ? 'off' : `on, after ${pool} minutes of waiting`}.{' '}
        <Link className="ds-link" to="/setup/cloud">
          Change it in Setup
        </Link>
        . Here you only set an exception for {repoShort(repo)}.
      </p>
      <Segmented<string>
        label="Exception for this repository"
        allLabel={null}
        value={v}
        onChange={(x) => x && setV(x)}
        options={[
          { value: 'follow', label: 'Follow the pool' },
          { value: 'never', label: 'Never overflow' },
          { value: 'allow', label: 'Always allow' },
        ]}
      />
      <p className="p-fold-line">
        <Button
          disabled={v === saved}
          reason="Nothing changed yet."
          reasonQuiet
          onPress={() => {
            setSaved(v);
            person(
              `luis-mc set the Cloud overflow exception of ${repoShort(repo)} to ${v}.`,
              `repo.cloud repo=${repo} value=${v}`,
            );
          }}
        >
          Save
        </Button>
      </p>
    </Pane>
  );
}

export function DetectedImageRow({ labels }: { labels: readonly string[] }) {
  const d = DETECT(labels);
  return (
    <p className="p-fold-line">
      <b>Detected image:</b> {d.name}, with {d.layers}. Found in the workflows; crsp keeps
      it up to date.{' '}
      <Link className="ds-link" to="/setup/images">
        Override it in Setup &gt; Images
      </Link>
      .
    </p>
  );
}

export function RepoRulesPane({ repo }: { repo: string }) {
  const [type, setType] = useState('pool');
  const [forks, setForks] = useState(false);
  const [labels, setLabels] = useState('crsp-pool, linux, x64');
  const [group, setGroup] = useState('crsp-pool');
  const [max, setMax] = useState(6);
  const [prio, setPrio] = useState('normal');
  const [saved, setSaved] = useState(true);
  const ch =
    <T,>(f: (v: T) => void) =>
    (v: T) => {
      f(v);
      setSaved(false);
    };
  return (
    <Pane
      title="Rules"
      fold={{
        summary: `Runs on the pool, ${forks ? 'public forks allowed' : 'no public forks'}, at most ${max} at once, ${prio} priority`,
      }}
    >
      <ChoiceField
        label="Runner type"
        value={type}
        onChange={ch(setType)}
        choices={[
          { value: 'pool', label: 'Your machines (the pool)' },
          {
            value: 'hosted',
            label: 'GitHub-hosted runners',
            description: 'Costs money per minute; the pool does not serve it.',
          },
        ]}
      />
      <Switch
        label="Run pull requests from public forks"
        on={forks}
        onChange={ch(setForks)}
      />
      <p className="p-fold-line">
        {forks
          ? 'Code from strangers can run on your machines.'
          : 'Off: fork pull requests do not run on the pool.'}
      </p>
      <TextField
        label="Labels"
        value={labels}
        onChange={ch(setLabels)}
        help="The labels runs-on asks for after self-hosted."
      />
      <TextField
        label="Runner group"
        value={group}
        onChange={ch(setGroup)}
        width="short"
      />
      <NumberField
        label="Most jobs at once"
        min={1}
        max={12}
        value={max}
        onChange={ch(setMax)}
      />
      <ChoiceField
        label="Priority in the queue"
        value={prio}
        onChange={ch(setPrio)}
        choices={[
          { value: 'high', label: 'High', description: 'Its jobs start before others.' },
          { value: 'normal', label: 'Normal' },
          {
            value: 'low',
            label: 'Low',
            description: 'Its jobs start when nothing else waits.',
          },
        ]}
      />
      <p className="p-fold-line">
        <Button
          kind="primary"
          disabled={saved}
          reason="Nothing changed yet."
          reasonQuiet
          onPress={() => {
            setSaved(true);
            person(
              `luis-mc changed the rules of ${repoShort(repo)}.`,
              `repo.rules repo=${repo} max=${max} priority=${prio}`,
            );
          }}
        >
          Save rules
        </Button>
      </p>
    </Pane>
  );
}

/** The extra checks of a repository, as rows of "Checked live": variables, last webhook, webhook or polling. */
export function LiveExtras({
  repo,
  polling,
  t,
}: {
  repo: string;
  polling: boolean;
  t: number;
}) {
  void repo;
  return (
    <>
      <li>
        <Status kind="ok" word="ok" /> Repository variables are set (CRSP_RUNS_ON_*: 3 of
        3).
      </li>
      <li>
        <Status kind={polling ? 'waiting' : 'ok'} word={polling ? 'polling' : 'ok'} />{' '}
        Last webhook: {polling ? 'none arrived' : `push, ${clock(Math.max(0, t - 12))}`}.{' '}
        {polling
          ? 'crsp asks GitHub every 60 seconds instead; jobs start up to a minute later.'
          : 'Webhooks arrive; polling every 60 seconds is the backup.'}
      </li>
    </>
  );
}

export function RepairRow({ repo, s }: { repo: string; s: Store }) {
  const id = `repair-${repo}`;
  return (
    <p className="p-fold-line">
      {s.fixed[id] ? (
        <>
          <Status kind="ok" word="repaired" /> crsp checked the App, the webhook and the
          variables again and fixed what it could.{' '}
        </>
      ) : (
        <>
          Repair checks the App, the webhook and the variables again and fixes what it
          can.{' '}
        </>
      )}
      <Button
        busy={Boolean(s.busy[id])}
        busyLabel="Repairing"
        disabled={Boolean(s.fixed[id])}
        reason="Repaired just now."
        reasonQuiet
        onPress={() =>
          runFix(id, 1800, {
            kind: 'person',
            who: 'luis-mc',
            text: `luis-mc ran Repair on ${repoShort(repo)}.`,
            code: `repo.repair repo=${repo}`,
          })
        }
      >
        Repair
      </Button>
    </p>
  );
}

export function StuckPane({ repo, stuck, s }: { repo: string; stuck: number; s: Store }) {
  const id = `stuck-${repo}`;
  if (stuck === 0 || s.fixed[id]) return null;
  return (
    <Pane title="Stuck runs" count={stuck} tone="problem">
      <p className="p-fold-line">
        {stuck}{' '}
        {stuck === 1 ? 'line of its workflows asks' : 'lines of its workflows ask'} for
        labels no online machine has, so its runs wait. Run them again once a machine is
        back, or after you change the line.
      </p>
      <Button
        busy={Boolean(s.busy[id])}
        busyLabel="Asking GitHub"
        onPress={() =>
          runFix(id, 1500, {
            kind: 'person',
            who: 'luis-mc',
            text: `luis-mc ran the stuck runs of ${repoShort(repo)} again.`,
            code: `repo.rerun_stuck repo=${repo}`,
          })
        }
      >
        Run again
      </Button>
    </Pane>
  );
}

export function RolloutAndSizes({
  lines,
  jobsSeen,
}: {
  lines: readonly {
    file: string;
    labels: readonly string[];
    jobs: string[];
    served: boolean;
  }[];
  jobsSeen: number;
}) {
  const steps = [
    { done: true, text: 'The crsp App is installed on the repository.' },
    { done: lines.length > 0, text: 'A workflow asks for the pool.' },
    {
      done: lines.length > 0 && lines.every((l) => l.served),
      text: 'Every line has a runner that serves it.',
    },
    { done: jobsSeen > 0, text: 'A job has run on the pool.' },
  ];
  const at = steps.filter((x) => x.done).length;
  type Row = { job: string; file: string; size: string };
  const rows: Row[] = lines.flatMap((l) =>
    l.jobs.map((j) => ({
      job: j,
      file: l.file.replace('.github/workflows/', ''),
      size: l.labels.find((x) => x.startsWith('size-')) ?? 'size-medium (default)',
    })),
  );
  const cols: Column<Row>[] = [
    { id: 'job', header: 'Job', cell: (r) => r.job, grow: 2 },
    { id: 'file', header: 'Workflow', cell: (r) => r.file },
    { id: 'size', header: 'Size', cell: (r) => <code>{r.size}</code> },
  ];
  return (
    <>
      <Pane title="Rollout" fold={{ summary: `Step ${at} of ${steps.length}` }}>
        <ul className="p-plain">
          {steps.map((x) => (
            <li key={x.text}>
              <Status kind={x.done ? 'ok' : 'off'} word={x.done ? 'done' : 'next'} />{' '}
              {x.text}
            </li>
          ))}
        </ul>
      </Pane>
      <Pane
        title="Job sizes"
        count={rows.length}
        fold={{ summary: 'The size each job asks for' }}
      >
        {rows.length ? (
          <Table<Row>
            caption="Job sizes"
            columns={cols}
            rows={rows}
            rowKey={(r) => `${r.file}${r.job}`}
          />
        ) : (
          <p className="p-empty">No job asks for the pool yet.</p>
        )}
      </Pane>
    </>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// Images and caches

export function ImageProblems({ s }: { s: Store }) {
  if (!hasProblem('image') || s.fixed['img-mac']) return null;
  return (
    <Pane title="Needs you" count={1} tone="problem">
      <ul className="p-plain">
        <li className="p-row">
          <span className="p-row__main">
            <Status kind="failed" word="build failed" /> <b>macos15-xcode16 (Tart VM)</b>
            <span className="p-sub">
              The build on Mac mini stopped at 08:01: the Xcode download timed out. The
              last good image, from 5 days ago, is still used.
            </span>
          </span>
          <span className="p-row__act">
            <Button
              kind="primary"
              busy={Boolean(s.busy['img-mac'])}
              busyLabel="Building"
              onPress={() =>
                runFix('img-mac', 2200, {
                  kind: 'person',
                  who: 'luis-mc',
                  text: 'luis-mc built the macOS image again.',
                  code: 'image.build image=macos15-xcode16',
                })
              }
            >
              Build again
            </Button>
          </span>
        </li>
      </ul>
    </Pane>
  );
}

export function ImageFolds() {
  const [kinds, setKinds] = useState({ pnpm: true, go: true, docker: true });
  const [imp, setImp] = useState<'idle' | 'busy' | 'done'>('idle');
  const [freed, setFreed] = useState<'idle' | 'busy' | 'done'>('idle');
  const [repo, setRepo] = useState('luis-mc/moobable');
  const [pk, setPk] = useState('');
  const [pkSaved, setPkSaved] = useState('');
  const go = (set: (v: 'busy' | 'done') => void) => {
    set('busy');
    window.setTimeout(() => set('done'), 1600);
  };
  return (
    <>
      <Pane
        title="Image for each repository"
        fold={{ summary: 'Detected from the workflows; override or add packages here' }}
      >
        <ChoiceField
          label="Repository"
          value={repo}
          onChange={setRepo}
          choices={[
            'luis-mc/moobable',
            'luis-mc/ci-runners-shared-pool',
            'luis-mc/personal-finances-management',
            'luis-mc/home-automation',
          ].map((r) => ({ value: r, label: repoShort(r) }))}
        />
        <p className="p-fold-line">
          Detected:{' '}
          {DETECT(repo.includes('home-automation') ? ['linux'] : ['linux']).layers}. Add
          packages only when a job needs one the workflows do not install.
        </p>
        <TextField
          label="Extra packages"
          value={pk}
          onChange={setPk}
          help="System packages, space apart, for example ffmpeg imagemagick."
        />
        <Button
          kind="primary"
          disabled={pk === pkSaved}
          reason="Nothing changed yet."
          reasonQuiet
          onPress={() => {
            setPkSaved(pk);
            person(
              `luis-mc set the extra packages of ${repoShort(repo)} to ${pk || 'none'}.`,
              `image.packages repo=${repo} packages=${pk}`,
            );
          }}
        >
          Save packages
        </Button>
      </Pane>
      <Pane
        title="Cache use"
        fold={{ summary: 'Hit rate 87% over 7 days; 14 GB of the 60 GB budget' }}
      >
        <FactGrid
          items={[
            { name: 'Hit rate, 7 days', value: '87%' },
            { name: 'Shared budget', value: '14 GB of 60 GB' },
            {
              name: 'Warm repositories',
              value: 'moobable, finance, ci-runners-shared-pool',
            },
            { name: 'Cold repositories', value: 'home-automation (no cache yet)' },
          ]}
        />
        <Switch
          label="pnpm store"
          on={kinds.pnpm}
          onChange={(v) => setKinds((k) => ({ ...k, pnpm: v }))}
        />
        <Switch
          label="Go build cache"
          on={kinds.go}
          onChange={(v) => setKinds((k) => ({ ...k, go: v }))}
        />
        <Switch
          label="Docker layers"
          on={kinds.docker}
          onChange={(v) => setKinds((k) => ({ ...k, docker: v }))}
        />
      </Pane>
      <Pane
        title="Registry"
        fold={{ summary: 'Mirror on, 8.4 GB of 20 GB, 118 pulls today' }}
      >
        <FactGrid
          items={[
            { name: 'Mirror', value: 'On: pulls come from the pool first' },
            { name: 'Budget', value: '8.4 GB of 20 GB' },
            { name: 'Pulls today', value: '118, 112 from the mirror' },
            { name: 'Space freed', value: 'About 12 GB of pulls a day' },
          ]}
        />
        <Button
          busy={freed === 'busy'}
          busyLabel="Cleaning"
          onPress={() => go((v) => setFreed(v))}
        >
          {freed === 'done' ? 'Cleaned just now' : 'Clean the registry'}
        </Button>
      </Pane>
      <Pane title="Downloads" fold={{ summary: 'Files for a machine without internet' }}>
        <ul className="p-plain">
          <li>actions-runner-linux-x64-2.330.0.tar.gz, 187 MB</li>
          <li>actions-runner-osx-arm64-2.330.0.tar.gz, 191 MB</li>
          <li>actions-runner-win-x64-2.330.0.zip, 203 MB</li>
        </ul>
        <Button
          busy={imp === 'busy'}
          busyLabel="Importing"
          onPress={() => go((v) => setImp(v))}
        >
          {imp === 'done' ? 'Imported just now' : 'Import from a folder'}
        </Button>
      </Pane>
    </>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// Size and backends

export function DemandPane() {
  const { t } = useSim();
  const waits = new Map<string, number>();
  for (const j of JOBS)
    if (jobAt(j, t).state === 'waiting') {
      const k = j.labels.join(' ');
      waits.set(k, (waits.get(k) ?? 0) + 1);
    }
  const rows = [...waits.entries()];
  return (
    <Pane
      title="Demand"
      fold={{
        summary: rows.length ? `${rows.length} label sets wait now` : 'Nothing waits now',
      }}
    >
      {rows.length ? (
        <ul className="p-plain">
          {rows.map(([k, n]) => (
            <li key={k}>
              <Status kind="waiting" word="waiting" />{' '}
              <code>{runsOnLine(k.split(' '))}</code>: {n}{' '}
              {n === 1 ? 'job waits' : 'jobs wait'}. {Math.min(4, n)} more{' '}
              {Math.min(4, n) === 1 ? 'slot' : 'slots'} would start{' '}
              {n === 1 ? 'it' : 'them'} at once.
            </li>
          ))}
        </ul>
      ) : (
        <p className="p-empty">No job waits for a slot or a label now.</p>
      )}
    </Pane>
  );
}

export function MachineSlotLines() {
  const { t } = useSim();
  const s = useStore();
  return (
    <Pane title="Each machine" count={MACHINES.length}>
      <ul className="p-plain">
        {MACHINES.map((m) => {
          const h = machineHealthAt(m.id, t, s);
          const backs = new Set(m.runners.map((r) => r.backend)).size;
          const load = machineLoadAt(m, t);
          return (
            <li key={m.id}>
              <b>{m.name}</b>: {load.busy} of {m.slots} slots in use;{' '}
              {h.docker ? `Docker ${h.docker}` : m.backendText}; allowed on {backs} of 4
              backends.
            </li>
          );
        })}
      </ul>
    </Pane>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// Pool summary and Cloud overflow

export function PoolSummary({ s, runnerCount }: { s: Store; runnerCount: number }) {
  const [name, setName] = useState(s.poolName);
  const persistent = MACHINES.flatMap((m) => m.runners).filter(
    (r) => r.backend === 'host' || r.backend === 'native',
  ).length;
  return (
    <Pane
      title={`Pool ${s.poolName}`}
      fold={{
        summary: `${runnerCount - persistent} ephemeral and ${persistent} persistent runners; GitHub connected`,
      }}
    >
      <FactGrid
        items={[
          { name: 'Name', value: s.poolName },
          {
            name: 'Ephemeral runners',
            value: `${runnerCount - persistent} (containers and VMs, new for each job)`,
          },
          {
            name: 'Persistent runners',
            value: `${persistent} (host and Windows services)`,
          },
          {
            name: 'GitHub',
            value: 'Connected as luis-mc; the crsp App sees 11 repositories',
          },
        ]}
      />
      <TextField label="Pool name" value={name} onChange={setName} width="short" />
      <Button
        disabled={name.trim() === s.poolName || !name.trim()}
        reason="Type a new name."
        reasonQuiet
        onPress={() => renamePool(name)}
      >
        Rename
      </Button>
    </Pane>
  );
}

export function CloudScreen() {
  const s = useStore();
  const d = SETTING_DEFS.find((x) => x.key === 'cloud');
  const saved = s.settings.cloud ?? 'off';
  const [v, setV] = useState(saved);
  const [target, setTarget] = useState('hosted');
  if (!d) return null;
  return (
    <Page>
      <Crumbs trail={[{ to: '/setup', label: 'Setup' }]} here="Cloud overflow" />
      <PageHeader
        title="Cloud overflow"
        lead="When a job waits very long, crsp can let someone else's runner take it. It costs money per minute; off keeps every job on your machines. A repository can set its own exception on its page."
      />
      <Live
        text={`Now: ${saved === 'off' ? 'off, every job stays on your machines' : `after ${saved} minutes of waiting`}. Money used this month: $0.00.`}
      />
      <Pane title="When">
        <ChoiceField
          label="Send a waiting job away"
          value={v}
          onChange={setV}
          choices={d.field.t === 'choice' ? d.field.options : []}
        />
      </Pane>
      <Pane title="Where to">
        <ChoiceField
          label="Where it runs"
          value={target}
          onChange={setTarget}
          choices={[
            {
              value: 'hosted',
              label: 'GitHub-hosted runners',
              description: 'Billed by GitHub per minute.',
            },
            {
              value: 'aws',
              label: 'AWS',
              description: 'Your own cloud account.',
              disabledReason: 'Coming later.',
            },
          ]}
        />
      </Pane>
      <p className="p-fold-line">
        <Button
          kind="primary"
          disabled={v === saved}
          reason="Nothing changed yet."
          reasonQuiet
          onPress={() => saveSetting('cloud', v)}
        >
          Save
        </Button>
      </p>
    </Page>
  );
}
