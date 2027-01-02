// LOOK141: "Get this machine ready", the wizard that finds and installs what a machine lacks (the console's GetReady).
// Opened from the Doctor Docker fix. The step, lock, Stop and busy state come from the shared Wizard; this page passes
// data only: the phase, the step content and the list of what is installed. Demo timing; it never calls a controller.
import { useEffect, useRef, useState } from 'react';
import {
  Message,
  Pane,
  Wizard,
  type WizardPhase,
  type WizardProgressRow,
} from '@crsp/ui';
import { demoValue } from './demo';
import { log, runFix } from './store';

interface Need {
  name: string;
  /** What it is and what it changes, one line. */
  what: string;
  /** Present on the machine already. */
  have: boolean;
  /** Seconds the demo takes. */
  secs: number;
  needsAdmin?: boolean;
}

const NEEDS: readonly Need[] = [
  {
    name: 'WSL 2',
    what: 'Windows part that runs Linux containers.',
    have: true,
    secs: 0,
  },
  {
    name: 'Docker Desktop 4.39',
    what: 'Installs the Docker engine and starts it with Windows. Windows asks once for an administrator.',
    have: false,
    secs: 3,
    needsAdmin: true,
  },
  {
    name: 'Docker engine running',
    what: 'Starts the engine and waits for "Engine running".',
    have: false,
    secs: 2,
  },
  {
    name: 'Linux runner image (1.4 GB)',
    what: 'Downloads the image the 6 runners of GameRoomPC start from.',
    have: false,
    secs: 4,
  },
  {
    name: 'One test job',
    what: 'Runs a job that prints one line, to prove a runner takes work.',
    have: false,
    secs: 2,
  },
];
const TODO = NEEDS.filter((n) => !n.have);
const held = new URLSearchParams(window.location.search).get('pause') === '1';

type Phase = Extract<
  WizardPhase,
  'ready-to-review' | 'running' | 'stopped' | 'failed' | 'done'
>;
const KNOWN: readonly Phase[] = [
  'ready-to-review',
  'running',
  'stopped',
  'failed',
  'done',
];

function startPhase(): Phase {
  const v = demoValue('ready') as Phase;
  return KNOWN.includes(v) ? v : 'ready-to-review';
}

export function ReadyWizard({ onClose }: { onClose: () => void }) {
  const first = useRef(startPhase());
  const [phase, setPhase] = useState<Phase>(first.current);
  // The index in TODO that is working; a failed run stops there.
  const [at, setAt] = useState(first.current === 'running' ? 1 : 0);
  const [failedAt, setFailedAt] = useState<number | undefined>(
    first.current === 'failed' ? 2 : undefined,
  );
  const [stopping, setStopping] = useState(false);

  // The demo work: one item every few seconds.
  useEffect(() => {
    // `?pause=1` holds the demo (for screenshots), as it holds the clock.
    if (phase !== 'running' || held) return undefined;
    const item = TODO[at];
    if (!item) return undefined;
    const id = window.setTimeout(() => {
      if (stopping) {
        setStopping(false);
        setPhase('stopped');
        return;
      }
      if (at + 1 >= TODO.length) {
        setPhase('done');
        runFix('docker', 50, {
          kind: 'person',
          who: 'luis-mc',
          text: 'luis-mc got GameRoomPC ready: Docker Desktop installed and running.',
          code: 'machine.ready machine=gameroompc installed=docker actor=luis-mc',
        });
        return;
      }
      setAt(at + 1);
    }, item.secs * 1000);
    return () => window.clearTimeout(id);
  }, [phase, at, stopping]);

  const rows: WizardProgressRow[] = NEEDS.map((n) => {
    const i = TODO.indexOf(n);
    if (n.have)
      return { name: n.name, status: 'done', detail: 'Already on the machine.' };
    if (phase === 'done') return { name: n.name, status: 'done' };
    if (phase === 'ready-to-review') return { name: n.name, status: 'later' };
    if (phase === 'failed' && i === failedAt)
      return {
        name: n.name,
        status: 'failed',
        detail:
          'The download stopped at 61%: the network dropped. Nothing else was changed.',
      };
    if (i < (failedAt ?? at)) return { name: n.name, status: 'done' };
    if (i === at && phase === 'running')
      return { name: n.name, status: 'active', detail: n.what };
    return { name: n.name, status: 'later' };
  });

  const primary =
    phase === 'ready-to-review'
      ? { label: 'Get GameRoomPC ready', onPress: () => setPhase('running') }
      : { label: 'Working', busyLabel: 'Installing', onPress: () => undefined };

  return (
    <Pane title="Get this machine ready" tone="needs">
      <Wizard
        name="Get GameRoomPC ready"
        steps={['Review', 'Install', 'Done']}
        current={phase === 'ready-to-review' ? 0 : 1}
        phase={phase}
        embedded
        review
        {...(phase === 'failed' ? { failedAt: 1 } : {})}
        guide={
          phase === 'ready-to-review'
            ? 'crsp found what GameRoomPC lacks to run its 6 Linux runners. Nothing is installed until you press the button.'
            : undefined
        }
        progressList={rows}
        progress={{
          text: `${TODO[at]?.name ?? 'Finishing'}: ${at + 1} of ${TODO.length}`,
          value: at,
          max: TODO.length,
        }}
        canStop
        stopping={stopping}
        onStop={() => setStopping(true)}
        onBack={onClose}
        backLabel="Not now"
        primary={primary}
        donePrimary={{ label: 'Back to Doctor', onPress: onClose }}
        onStartAgain={() => {
          setAt(0);
          setPhase('ready-to-review');
        }}
        endPrimary={{
          label: 'Continue',
          onPress: () => {
            setStopping(false);
            setPhase('running');
          },
        }}
        onTryAgain={() => {
          setFailedAt(undefined);
          setAt(2);
          first.current = 'ready-to-review';
          setPhase('running');
          log({
            kind: 'person',
            who: 'luis-mc',
            text: 'luis-mc tried again to get GameRoomPC ready.',
            code: 'machine.ready.retry machine=gameroompc actor=luis-mc',
          });
        }}
      >
        {phase === 'ready-to-review' ? (
          <div>
            <p className="p-fold-line">
              {TODO.length} things will be installed or started on GameRoomPC. Jobs that
              run now are not interrupted.
            </p>
            <ul className="p-plain">
              {NEEDS.map((n) => (
                <li key={n.name}>
                  <b>{n.name}</b>: {n.have ? 'already there.' : n.what}
                  {n.needsAdmin ? ' Needs an administrator.' : ''}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        {phase === 'done' ? (
          <Message tone="done">
            GameRoomPC is ready. Docker runs and its 6 Linux runners take jobs again.
          </Message>
        ) : null}
        {phase === 'stopped' ? (
          <Message tone="note">
            Stopped before the next step. What was installed stays; Continue picks up
            where it stopped.
          </Message>
        ) : null}
        {phase === 'failed' ? (
          <Message tone="problem">
            The Linux runner image did not download. Check the network of GameRoomPC, then
            Try again; the steps that finished are not repeated.
          </Message>
        ) : null}
      </Wizard>
    </Pane>
  );
}
