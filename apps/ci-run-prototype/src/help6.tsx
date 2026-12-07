// LOOK122: Help, round 2 (D174). Help teaches: what crsp is, how crsp decides (with a small diagram), and "How do I"
// answers that carry the actual steps and values inline, with a link only as an extra. One tab at a time keeps each
// view to about one screen.
import { Fragment } from 'react';
import { ExpandAll, useFold } from './parts';
import { Link, useSearchParams } from 'react-router-dom';
import { CodeBlock, Page, PageHeader, Pane, Steps, Tabs } from '@crsp/ui';
import { JOBS, MACHINES, jobAt, machineStateAt } from './data';
import { useSim } from './sim';
import { NOW_PATH } from './pool';

type TabId = 'what' | 'decides' | 'how' | 'words';
const TABS: readonly { id: TabId; label: string }[] = [
  { id: 'what', label: 'What crsp is' },
  { id: 'decides', label: 'How crsp decides' },
  { id: 'how', label: 'How do I…' },
  { id: 'words', label: 'Words' },
];

function Flow({
  boxes,
}: {
  boxes: readonly { title: string; text: string; end?: boolean; stop?: boolean }[];
}) {
  return (
    <div className="p-flow" role="list">
      {boxes.map((b, i) => (
        <Fragment key={b.title}>
          {i ? (
            <span className="p-flow__arrow" aria-hidden="true">
              →
            </span>
          ) : null}
          <div
            className="p-flow__box"
            role="listitem"
            data-end={b.end || undefined}
            data-stop={b.stop || undefined}
          >
            <b>{b.title}</b>
            {b.text}
          </div>
        </Fragment>
      ))}
    </div>
  );
}

function What() {
  const { t } = useSim();
  const online = MACHINES.filter((m) => machineStateAt(m, t) === 'online').length;
  const states = JOBS.map((d) => jobAt(d, t));
  const running = states.filter((j) => j.state === 'running').length;
  const waiting = states.filter((j) => j.state === 'waiting').length;
  return (
    <>
      <Pane title="What crsp is">
        <p className="ds-text">
          crsp turns your own computers into one shared pool of CI runners for all your
          repositories. A repository sends a job, the job waits in one line, and crsp
          gives it to a free machine that can run it. You do not tie a runner to a
          repository.
        </p>
        <Flow
          boxes={[
            { title: 'Your repositories', text: 'send jobs when you push' },
            { title: 'The pool', text: 'one line, one set of rules' },
            { title: 'Your machines', text: 'run the jobs, one slot each', end: true },
          ]}
        />
        <p className="p-fold-line">
          Right now: {online} of {MACHINES.length} machines online, {running} jobs
          running, {waiting} waiting. Every job costs $0 a minute because it runs on your
          hardware.
        </p>
      </Pane>
      <div className="p-two">
        <Pane title="What you do">
          <Steps
            label="Setting up"
            steps={[
              'Add a machine (Setup > Add a machine).',
              'Add a repository and let crsp change its runs-on line.',
              'Push. Watch the job on Now.',
            ]}
          />
        </Pane>
        <Pane title="What crsp does">
          <Steps
            label="For every job"
            steps={[
              'Makes and registers the runners.',
              'Picks the machine and keeps it under your CPU and memory limits.',
              'Shows each step live, and says why a job waits.',
            ]}
          />
        </Pane>
      </div>
    </>
  );
}

function Decides() {
  const { t } = useSim();
  const states = JOBS.map((d) => jobAt(d, t)).filter((j) => j.state === 'waiting');
  const n = (r: string) => states.filter((j) => j.def.waitReason === r).length;
  return (
    <>
      <Pane title="Where a job goes" count={5}>
        <Flow
          boxes={[
            { title: '1. The job asks', text: 'The labels in its runs-on line.' },
            {
              title: '2. A machine has them?',
              text: 'No: it waits, "no runner with labels".',
              stop: true,
            },
            { title: '3. A slot is free?', text: 'No: it waits for a slot.', stop: true },
            {
              title: '4. Under the limits?',
              text: 'No: it waits for memory or CPU.',
              stop: true,
            },
            {
              title: '5. It runs',
              text: 'On a clean runner. Steps show live.',
              end: true,
            },
          ]}
        />
        <p className="p-fold-line">
          Right now {states.length} jobs wait: {n('free_slot')} for a slot,{' '}
          {n('over_memory')} for memory, {n('machine_drained')} for a machine that
          restarts, {n('no_runner_with_labels')} with no runner that has its labels.
        </p>
      </Pane>
      <div className="p-two">
        <Pane title="Why a job waits">
          <ul className="p-plain">
            <li>
              <b>For a slot</b>: every runner that fits is busy. The oldest job goes
              first.
            </li>
            <li>
              <b>For memory or CPU</b>: the machine is at your limit (Settings → Pool). It
              starts the job when another ends.
            </li>
            <li>
              <b>For a machine</b>: it restarts or is offline. Doctor shows it with its
              fix.
            </li>
            <li>
              <b>For a label</b>: no machine has all the labels. Fix the runs-on line or
              add a machine.
            </li>
          </ul>
        </Pane>
        <Pane title="Limits">
          <ul className="p-plain">
            <li>
              <b>Memory jobs may use</b>: 85% of each machine. <b>CPU</b>: 60%. Your own
              work keeps the rest.
            </li>
            <li>
              <b>Slots</b>: one job per slot. A Mac runs 2 VMs at a time (an Apple limit).
            </li>
            <li>
              <b>Timeout</b>: a job is stopped after 360 minutes.
            </li>
            <li>
              Change them in{' '}
              <Link className="ds-link" to="/settings">
                Settings
              </Link>
              .
            </li>
          </ul>
        </Pane>
        <Pane title="Images">
          <ul className="p-plain">
            <li>
              One image per system: Linux (Docker), macOS (a Tart VM) and none for native
              Windows.
            </li>
            <li>
              crsp finds the tools your workflows install (Node, Go, Xcode) and builds
              them into the image, so jobs start warm.
            </li>
            <li>
              Every job starts clean: a new container or VM clone, or a wiped folder.
            </li>
          </ul>
        </Pane>
        <Pane title="Order">
          <ul className="p-plain">
            <li>
              Oldest waiting job first, by default. Change it under Settings → Advanced →
              Queue order.
            </li>
            <li>
              A newer push to the same branch cancels the older run, so it frees its
              place.
            </li>
          </ul>
        </Pane>
      </div>
    </>
  );
}

interface How {
  q: string;
  steps: string[];
  code?: { label: string; text: string };
  extra?: { to: string; label: string };
}

const HOW: readonly How[] = [
  {
    q: 'Make a workflow run on the pool',
    steps: [
      'Open the workflow file of the repository, for example .github/workflows/ci.yml.',
      "Replace the job's runs-on line with the one below.",
      'Commit and push. The job shows on Now within a second.',
    ],
    code: {
      label: 'The runs-on line',
      text: 'runs-on: [self-hosted, crsp-pool, linux, x64]',
    },
    extra: {
      to: '/pool/repositories/add',
      label: 'Or let crsp change it with a pull request: Add a repository',
    },
  },
  {
    q: 'Add a machine',
    steps: [
      'Open Setup > Add a machine and pick its system.',
      'Run the one command it shows on that computer, below for Linux.',
      'Wait about 5 seconds. crsp makes its runners and the machine shows as online.',
    ],
    code: {
      label: 'Install on Linux',
      text: 'curl -fsSL https://crsp.local:8443/install.sh | sudo sh -s -- --join crsp-home --token CRSP-7Q4F-92KD',
    },
    extra: { to: '/pool/configuration/machines/add', label: 'Open Add a machine' },
  },
  {
    q: 'See why my job waits',
    steps: [
      'Open Now and find the job; its row says why in words.',
      'A slot or memory wait ends by itself; the time shows next to it.',
      'A label or machine wait needs you: Doctor lists it with the fix.',
    ],
    extra: { to: NOW_PATH, label: 'Open Now' },
  },
  {
    q: 'See why my job failed',
    steps: [
      'Open the job on Now.',
      'The failed step is marked and its last lines show.',
      'The note says whether it was the code, a flaky test or the runner.',
    ],
    extra: { to: NOW_PATH, label: 'Open Now' },
  },
  {
    q: 'Re-run a failed job',
    steps: [
      'Open the job.',
      'Press Re-run this job.',
      'If it passes, crsp marks the first failure as flaky.',
    ],
  },
  {
    q: 'Run macOS jobs',
    steps: [
      'Add a Mac in Setup (Apple silicon).',
      'crsp makes its Tart VM runners.',
      'Use these labels in the job:',
    ],
    code: { label: 'macOS runs-on', text: 'runs-on: [self-hosted, macos, arm64]' },
  },
  {
    q: 'Give CI less of my PC',
    steps: [
      'Open Settings > Pool > CPU jobs may use.',
      'Type a lower value, for example 40.',
      'Press Save. Jobs over the limit wait.',
    ],
    code: { label: 'Value to enter', text: '40' },
    extra: { to: '/settings/cpu', label: 'Open CPU jobs may use' },
  },
  {
    q: 'Fix a problem',
    steps: [
      'Open Doctor.',
      'Each problem has its fix: a button that does it, or steps with the exact command.',
      'The check turns green by itself when it is fixed.',
    ],
    extra: { to: '/doctor', label: 'Open Doctor' },
  },
];

function Howto() {
  const fold = useFold(
    HOW.map((h) => h.q),
    HOW.slice(0, 1).map((h) => h.q),
  );
  return (
    <Pane
      title="How do I"
      count={HOW.length}
      actions={
        <ExpandAll
          what="answers"
          allOpen={fold.allOpen}
          allClosed={fold.allClosed}
          onExpand={fold.expandAll}
          onCollapse={fold.collapseAll}
        />
      }
    >
      {HOW.map((h) => (
        <details
          className="ds-details"
          key={h.q}
          open={fold.isOpen(h.q)}
          onToggle={(e) => fold.set(h.q, e.currentTarget.open)}
        >
          <summary>{h.q}</summary>
          <Steps label={h.q} steps={h.steps} />
          {h.code ? <CodeBlock label={h.code.label} text={h.code.text} /> : null}
          {h.extra ? (
            <p className="p-fold-line">
              Also:{' '}
              <Link className="ds-link" to={h.extra.to}>
                {h.extra.label}
              </Link>
            </p>
          ) : null}
        </details>
      ))}
    </Pane>
  );
}

function Words() {
  return (
    <Pane title="Words">
      <ul className="p-plain">
        <li>
          <b>Run</b>: one start of a workflow, for a push or a pull request.
        </li>
        <li>
          <b>Job</b>: one part of a run; it needs one runner.
        </li>
        <li>
          <b>Runner</b>: the program that takes one job at a time.
        </li>
        <li>
          <b>Machine</b>: a computer in the pool; it has slots.
        </li>
        <li>
          <b>Slot</b>: room for one job on a machine.
        </li>
        <li>
          <b>Label</b>: a word in runs-on; a job goes to a runner with all its labels.
        </li>
        <li>
          <b>Limit</b>: the share of memory and CPU jobs may use.
        </li>
        <li>
          <b>Drain</b>: let a runner finish its job, then stop it.
        </li>
      </ul>
    </Pane>
  );
}

export function HelpScreen() {
  const [q, setQ] = useSearchParams();
  const tab = (TABS.find((x) => x.id === q.get('tab'))?.id ?? 'what') as TabId;
  return (
    <Page>
      <PageHeader
        title="Help"
        lead="What crsp is, how it decides where a job goes, and how to do the things you do."
      />
      <Tabs
        label="Help sections"
        tabs={TABS}
        current={tab}
        onChange={(id) => setQ(id === 'what' ? {} : { tab: id })}
      />
      {tab === 'what' ? <What /> : null}
      {tab === 'decides' ? <Decides /> : null}
      {tab === 'how' ? <Howto /> : null}
      {tab === 'words' ? <Words /> : null}
    </Page>
  );
}
