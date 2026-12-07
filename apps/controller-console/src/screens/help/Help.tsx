// The Help page (LOOK132, port of the prototype `help6.tsx`): four tabs, each about one screen. What crsp is, How crsp
// decides (the flow of a job and the live count of why jobs wait), How do I… (each answer has its steps and the
// copyable values of this pool inline; a link only as "Also:") and Words. `/help?tab=decides` opens the second tab.
// Pages pass data only: the flow, the answer fold and the lists are shared parts (component 117).
import {
  CodeBlock,
  HelpAnswer,
  HelpFlow,
  HelpList,
  HelpNote,
  Page,
  PageHeader,
  Pane,
  PaneColumns,
  Steps,
  Tabs,
  Text,
  TextLink,
} from '@crsp/ui';
import { useEffect, type ReactNode } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import {
  HELP_WORDS,
  TABS,
  runsOnExpression,
  runsOnVariable,
  timerLine,
  waitLine,
  type TabId,
} from './helpContent';
import { useHelpData, type HelpData } from './useHelpData';

function What({ d }: { d: HelpData }) {
  const w = HELP_WORDS.what;
  return (
    <>
      <Pane title={w.title}>
        <Text>{w.text}</Text>
        <HelpFlow label={w.title} boxes={w.flow} />
        <HelpNote>
          Right now: {d.online} of {d.machines} machines online, {d.running} jobs running,{' '}
          {d.waiting.total} waiting. Every job costs $0 a minute because it runs on your
          hardware.
        </HelpNote>
      </Pane>
      <PaneColumns>
        <Pane title="What you do">
          <Steps label="Setting up" steps={w.youDo} />
        </Pane>
        <Pane title="What crsp does">
          <Steps label="For every job" steps={w.crspDoes} />
        </Pane>
      </PaneColumns>
    </>
  );
}

function Decides({ d }: { d: HelpData }) {
  const w = HELP_WORDS.decides;
  return (
    <>
      <Pane title={w.flowTitle} count={w.flow.length}>
        <HelpFlow label={w.flowTitle} boxes={w.flow} />
        <HelpNote>{waitLine(d.waiting)}</HelpNote>
      </Pane>
      <PaneColumns>
        <Pane title="Why a job waits" id="why-waits">
          <HelpList items={w.why} />
        </Pane>
        <Pane title="Limits" id="limits">
          <HelpList
            items={[
              {
                lead: 'Memory jobs may use',
                text: (
                  <>
                    {d.memoryPct ?? 'a share'} of each machine. <b>CPU</b>:{' '}
                    {d.cpuPct ?? 'a share'}. Your own work keeps the rest.
                  </>
                ),
              },
              {
                lead: 'Slots',
                text: 'one job per slot. A Mac runs 2 VMs at a time (an Apple limit).',
              },
              {
                lead: 'Timers',
                text: d.timers
                  ? timerLine(d.timers)
                  : 'a job timer and a run timer stop a job that runs too long.',
              },
              {
                text: (
                  <>
                    Change them in <TextLink to="/settings">Settings</TextLink>.
                  </>
                ),
              },
            ]}
          />
        </Pane>
        <Pane title="Images" id="images">
          <HelpList items={w.images.map((text) => ({ text }))} />
        </Pane>
        <Pane title="Order" id="order">
          <HelpList items={w.order.map((text) => ({ text }))} />
        </Pane>
      </PaneColumns>
    </>
  );
}

interface How {
  q: string;
  steps: string[];
  code?: { label: string; text: string | undefined }[];
  extra?: { to: string; label: string };
}

function howTo(d: HelpData): How[] {
  return [
    {
      q: 'Make a workflow run on the pool',
      steps: [
        'Open Repositories and press Switch to crsp runners. crsp opens a pull request that changes each runs-on line to read a repository variable, and you merge it.',
        `crsp writes the variable ${runsOnVariable('linux')} on the repository (and one for each job, CRSP_<JOB>) with the labels below. A job reads its own variable first, then this one, then a GitHub-hosted runner.`,
        'Push. The job shows on Now within a second.',
      ],
      code: [
        { label: `Value of ${runsOnVariable('linux')}`, text: d.linuxLabels },
        {
          label: 'The runs-on line in the workflow',
          text: runsOnExpression('linux', 'ubuntu-latest'),
        },
      ],
      extra: {
        to: '/pool/repositories',
        label: 'Open Repositories',
      },
    },
    {
      q: 'Add a machine',
      steps: [
        'Open Setup > Add a machine and pick its system.',
        'Follow the steps it shows on that computer.',
        'Wait about 5 seconds. crsp makes its runners and the machine shows as online.',
      ],
      extra: { to: '/pool/machines/add', label: 'Open Add a machine' },
    },
    {
      q: 'See why my job waits',
      steps: [
        'Open Now and find the job; its row says why in words.',
        'A slot or memory wait ends by itself; the time shows next to it.',
        'A label or machine wait needs you: Doctor lists it with the fix.',
      ],
      extra: { to: '/overview', label: 'Open the overview' },
    },
    {
      q: 'See why my job failed',
      steps: [
        'Open the job on Now.',
        'The failed step is marked and its last lines show.',
        'The note says whether it was the code, a flaky test or the runner.',
      ],
      extra: { to: '/overview', label: 'Open the overview' },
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
        `Switch the repository to crsp runners; crsp writes ${runsOnVariable('macos')} with these labels:`,
      ],
      code: [{ label: `Value of ${runsOnVariable('macos')}`, text: d.macLabels }],
    },
    {
      q: 'Give CI less of my PC',
      steps: [
        'Open Settings > Pool > CPU jobs may use.',
        'Type a lower value, for example 40.',
        'Press Save. Jobs over the limit wait.',
      ],
      code: [{ label: 'Value to enter', text: '40' }],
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
}

function Howto({ d }: { d: HelpData }) {
  const list = howTo(d);
  return (
    <Pane title={HELP_WORDS.how.title} count={list.length}>
      {list.map((h, i) => (
        <HelpAnswer key={h.q} question={h.q} open={i === 0}>
          <Steps label={h.q} steps={h.steps} />
          {(h.code ?? []).map((c) =>
            c.text ? <CodeBlock key={c.label} label={c.label} text={c.text} /> : null,
          )}
          {h.extra ? (
            <HelpNote>
              {HELP_WORDS.how.also}
              <TextLink to={h.extra.to}>{h.extra.label}</TextLink>
            </HelpNote>
          ) : null}
        </HelpAnswer>
      ))}
    </Pane>
  );
}

function Words() {
  const w = HELP_WORDS.words;
  return (
    <Pane title={w.title}>
      <HelpList
        items={w.items.map((i) => ({
          lead: i.lead,
          text: <span id={`word-${i.id}`}>{i.text}</span>,
        }))}
      />
    </Pane>
  );
}

export function HelpScreen() {
  const [q, setQ] = useSearchParams();
  const { hash } = useLocation();
  const d = useHelpData();
  const tab: TabId = TABS.find((x) => x.id === q.get('tab'))?.id ?? 'what';

  // An address that ends in a section brings it into view once its tab is drawn.
  useEffect(() => {
    const id = hash.replace(/^#/, '');
    if (!id) return;
    const t = setTimeout(
      () => document.getElementById(id)?.scrollIntoView?.({ block: 'center' }),
      0,
    );
    return () => clearTimeout(t);
  }, [hash, tab]);

  const body: Record<TabId, ReactNode> = {
    what: <What d={d} />,
    decides: <Decides d={d} />,
    how: <Howto d={d} />,
    words: <Words />,
  };
  return (
    <Page>
      <PageHeader title="Help" lead={HELP_WORDS.lead} />
      <Tabs
        label={HELP_WORDS.tabs}
        tabs={TABS}
        current={tab}
        onChange={(id) => setQ(id === 'what' ? {} : { tab: id })}
      />
      {body[tab]}
    </Page>
  );
}
