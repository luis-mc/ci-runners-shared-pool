// LOOK214: Help as a documentation site inside the frame (owner, 07 Dec: "help is bad; a docs site is good"). The shared
// docs layout draws the tree, the search, On this page and Previous and Next; this page passes the topics as data.
// Every topic has its own address, /help/<topic-id>; helpPath() builds it (with a heading) for Doctor, empty states and
// tooltips; fixTopicOf() names the guide of a Doctor problem.
import { Fragment } from 'react';
import { Navigate, useLocation, useParams } from 'react-router-dom';
import {
  CodeBlock,
  DocsLayout,
  LinkButton,
  Message,
  Page,
  PageHeader,
  Steps,
  type DocsGroup,
} from '@crsp/ui';
import {
  HELP_TOPIC_IDS,
  SECTION_ORDER,
  TOPICS,
  type Block,
  type FlowBox,
  type HelpTopicId,
} from './helptopics214';
import { HELP_WORDS } from './words';

export { HELP_TOPIC_IDS, type HelpTopicId };

export const HELP_PATH = '/help';

/** The address of a topic, and of one heading in it (the heading's id, as On this page lists it). */
export function helpPath(topic: HelpTopicId, heading?: string): string {
  return `${HELP_PATH}/${topic}${heading ? `#${heading}` : ''}`;
}

/**
 * The guide of each Doctor problem, by the start of its id. A key that ends in a dash matches the ids that begin with
 * it (a machine id, a repository, a runner trouble); the others match the whole id.
 */
export const FIX_TOPIC: Record<string, HelpTopicId> = {
  'm-': 'fix-offline',
  'drain-': 'fix-draining',
  'perm-': 'fix-permission',
  'rt-': 'fix-runner',
  docker: 'fix-docker',
  disk: 'fix-disk',
  'mac-queue': 'fix-mac-queue',
  cpucap: 'fix-cpu-cap',
  service: 'fix-service',
  'gh-only': 'fix-github-only',
  'crsp-only': 'fix-crsp-only',
  webhook: 'fix-webhook',
  leftovers: 'fix-leftovers',
};

export function fixTopicOf(problemId: string): HelpTopicId | undefined {
  const whole = FIX_TOPIC[problemId];
  if (whole) return whole;
  const key = Object.keys(FIX_TOPIC).find(
    (k) => k.endsWith('-') && problemId.startsWith(k),
  );
  return key ? FIX_TOPIC[key] : undefined;
}

const isTopic = (id: string | undefined): id is HelpTopicId =>
  (HELP_TOPIC_IDS as readonly string[]).includes(id ?? '');

const GROUPS: readonly DocsGroup[] = SECTION_ORDER.map((section) => ({
  title: HELP_WORDS.sections[section],
  items: HELP_TOPIC_IDS.map((id) => TOPICS[id])
    .filter((t) => t.section === section)
    .map((t) => ({
      to: helpPath(t.id),
      label: t.title,
      keywords: `${t.keywords} ${t.intro}`,
    })),
}));

const LABELS = {
  topics: HELP_WORDS.topics,
  onThisPage: HELP_WORDS.onThisPage,
  previous: HELP_WORDS.previous,
  next: HELP_WORDS.next,
  nothing: HELP_WORDS.nothing,
};

function Flow({ boxes }: { boxes: readonly FlowBox[] }) {
  return (
    <div className="p-flow" role="list">
      {boxes.map((box, i) => (
        <Fragment key={box.title}>
          {i ? (
            <span className="p-flow__arrow" aria-hidden="true">
              →
            </span>
          ) : null}
          <div
            className="p-flow__box"
            role="listitem"
            data-end={box.end || undefined}
            data-stop={box.stop || undefined}
          >
            <b>{box.title}</b>
            {box.text}
          </div>
        </Fragment>
      ))}
    </div>
  );
}

function Blocks({ blocks }: { blocks: readonly Block[] }) {
  return (
    <>
      {blocks.map((x, i) => {
        switch (x.k) {
          case 'h':
            return (
              <h2 key={i} id={x.id}>
                {x.text}
              </h2>
            );
          case 'p':
            return <p key={i}>{x.text}</p>;
          case 'steps':
            return <Steps key={i} label={x.label} steps={x.steps} />;
          case 'code':
            return <CodeBlock key={i} label={x.label} text={x.text} />;
          case 'flow':
            return <Flow key={i} boxes={x.boxes} />;
          case 'list':
            return (
              <ul key={i}>
                {x.items.map((item, j) => (
                  <li key={j}>{item}</li>
                ))}
              </ul>
            );
          case 'go':
            return (
              <div
                key={i}
                className="p-row__act"
                role="group"
                aria-label={HELP_WORDS.openIn}
              >
                {x.links.map((l) => (
                  <LinkButton key={l.to + l.label} to={l.to}>
                    {l.label}
                  </LinkButton>
                ))}
              </div>
            );
        }
      })}
    </>
  );
}

export function HelpScreen() {
  const { topic } = useParams();
  const { hash } = useLocation();
  if (topic === undefined) return <Navigate to={`${helpPath('what')}${hash}`} replace />;
  const open = isTopic(topic) ? TOPICS[topic] : undefined;
  const at = open ? HELP_TOPIC_IDS.indexOf(open.id) : -1;
  const near = (i: number) => {
    const id = HELP_TOPIC_IDS[i];
    return id ? { to: helpPath(id), label: TOPICS[id].title } : undefined;
  };
  return (
    <Page>
      <DocsLayout
        label={HELP_WORDS.menu}
        groups={GROUPS}
        searchLabel={HELP_WORDS.search}
        words={LABELS}
        header={
          open ? (
            <PageHeader title={open.title} lead={open.intro} />
          ) : (
            <PageHeader title={HELP_WORDS.notFoundTitle} />
          )
        }
        onThisPage={open?.blocks.flatMap((x) =>
          x.k === 'h' ? [{ id: x.id, label: x.text }] : [],
        )}
        prev={open ? near(at - 1) : undefined}
        next={open ? near(at + 1) : undefined}
      >
        {open ? (
          <Blocks blocks={open.blocks} />
        ) : (
          <Message tone="note">{HELP_WORDS.notFoundText}</Message>
        )}
      </DocsLayout>
    </Page>
  );
}
