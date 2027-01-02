// CRSP740: Help as a documentation site (port of the prototype `help214.tsx`): the tree of topics in four groups, search,
// one address per topic, Previous and Next, buttons that open console pages, no On this page column; and the terms that
// open their topics.
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { HelpTerm } from './HelpTerm';
import { renderApp, signedIn } from '../../testing/mock';
import { TERMS } from './helpContent';
import { HELP_WORDS } from './helpWords';
import { FIX_TOPIC, fixTopicOf, helpPath } from './Help';
import { HELP_TOPIC_IDS, SECTION_ORDER, TOPICS } from './topics';

afterEach(cleanup);

// CRSP742: the addresses of today (`screens/crsp/common/paths.ts`); the old /setup and /pool/now addresses are gone.
const routePaths = (): string[] => [
  '/',
  '/repositories',
  '/pool/timeline',
  '/pool/board',
  '/pool/history',
  '/pool/radar',
  '/pool/map',
  '/pool/machines',
  '/pool/machines/defaults',
  '/pool/configuration',
  '/pool/configuration/sizes',
  '/pool/configuration/where',
  '/pool/configuration/aws',
  '/pool/runners',
  '/pool/machines/add',
  '/pool/repositories',
  '/pool/repositories/add',
  '/pool/shared/github',
  '/doctor',
  '/analytics',
];

describe('Help (CRSP740)', () => {
  it('opens /help at the first topic and keeps a heading in the address', async () => {
    renderApp(signedIn(), '/help');
    expect(
      await screen.findByRole('heading', { level: 1, name: TOPICS.what.title }),
    ).toBeTruthy();
    expect(screen.getByText(TOPICS.what.intro)).toBeTruthy();
  });

  it('draws the four groups in order with a link per topic', async () => {
    renderApp(signedIn(), '/help/what');
    const nav = await screen.findByRole('navigation', { name: HELP_WORDS.menu });
    const groups = within(nav).getAllByRole('region');
    expect(groups.map((g) => g.getAttribute('aria-label'))).toEqual(
      SECTION_ORDER.map((s) => HELP_WORDS.sections[s]),
    );
    expect(within(nav).getAllByRole('link')).toHaveLength(HELP_TOPIC_IDS.length);
    expect(
      within(nav)
        .getByRole('link', { name: TOPICS.what.title })
        .getAttribute('aria-current'),
    ).toBe('page');
  });

  it('has no On this page column: the topic takes the full width', async () => {
    const { container } = renderApp(signedIn(), '/help/what');
    await screen.findByRole('heading', { level: 1, name: TOPICS.what.title });
    expect(screen.queryByText(HELP_WORDS.onThisPage)).toBeNull();
    expect(container.querySelector('.ds-docs__aside')).toBeNull();
  });

  it('shows the topic: headings, steps, the diagram and the buttons', async () => {
    renderApp(signedIn(), '/help/what');
    expect(
      await screen.findByRole('heading', { level: 2, name: 'How it works' }),
    ).toBeTruthy();
    expect(screen.getByRole('list', { name: HELP_WORDS.diagram })).toBeTruthy();
    const article = screen.getByRole('article');
    expect(
      within(article)
        .getAllByRole('button', { name: 'Add a machine' })
        .map((a) => a.getAttribute('href')),
    ).toContain('/pool/machines/add');
  });

  it('shows Previous and Next with the neighbours of the open topic', async () => {
    renderApp(signedIn(), '/help/add-machine');
    const pager = await screen.findByRole('navigation', {
      name: `${HELP_WORDS.previous} / ${HELP_WORDS.next}`,
    });
    expect(
      within(pager)
        .getByRole('link', { name: new RegExp(TOPICS.what.title) })
        .getAttribute('href'),
    ).toBe('/help/what');
    expect(
      within(pager)
        .getByRole('link', { name: new RegExp(TOPICS['add-repository'].title) })
        .getAttribute('href'),
    ).toBe('/help/add-repository');
  });

  it('filters the tree as you type and says so when nothing matches', async () => {
    renderApp(signedIn(), '/help/what');
    const user = userEvent.setup();
    const box = await screen.findByLabelText(HELP_WORDS.search);
    await user.type(box, 'docker');
    const nav = screen.getByRole('navigation', { name: HELP_WORDS.menu });
    expect(
      within(nav).getByRole('link', { name: TOPICS['fix-docker'].title }),
    ).toBeTruthy();
    expect(within(nav).queryByRole('link', { name: TOPICS.what.title })).toBeNull();
    await user.clear(box);
    await user.type(box, 'zzzzqq');
    expect(screen.getByRole('status').textContent).toBe(HELP_WORDS.nothing);
  });

  it('says so for an address that is not a topic', async () => {
    renderApp(signedIn(), '/help/nothing-here');
    expect(
      await screen.findByRole('heading', { level: 1, name: HELP_WORDS.notFoundTitle }),
    ).toBeTruthy();
    expect(screen.getByText(HELP_WORDS.notFoundText)).toBeTruthy();
  });

  it('opens every topic at its own address', async () => {
    for (const id of HELP_TOPIC_IDS) {
      const view = renderApp(signedIn(), helpPath(id));
      expect(
        await screen.findByRole('heading', { level: 1, name: TOPICS[id].title }),
      ).toBeTruthy();
      view.unmount();
      cleanup();
    }
  });

  it('lists every setting of the console in the Settings topic', async () => {
    renderApp(signedIn(), '/help/settings');
    expect(
      await screen
        .findByRole('link', { name: 'Defaults for new machines' })
        .then((a) => a.getAttribute('href')),
    ).toBe('/settings/budgets');
    // CRSP767: Job timeout, Queue order, Public repositories, Memory and CPU left the Settings list.
    expect(screen.queryByRole('link', { name: 'Job timeout' })).toBeNull();
    // LOOK401 (D729): the topic follows the five tabs of Settings.
    expect(screen.getByText(/Settings has five tabs/)).toBeTruthy();
    expect(
      screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent),
    ).toEqual(
      expect.arrayContaining([
        'You',
        'Access',
        'Updates and notices',
        'Data',
        'Network and jobs',
      ]),
    );
    expect(
      screen.getByRole('link', { name: 'Cloud overflow' }).getAttribute('href'),
    ).toBe('/pool/configuration/aws');
    expect(screen.getByRole('link', { name: 'Network ports' }).getAttribute('href')).toBe(
      '/settings/port',
    );
  });

  it('every button and link into the console goes to a route that exists', () => {
    const allowed = new Set(routePaths());
    const bad: string[] = [];
    for (const t of Object.values(TOPICS)) {
      for (const b of t.blocks) {
        if (b.k === 'go') {
          for (const l of b.links) {
            if (!allowed.has(l.to.split('?')[0] ?? '') && !l.to.startsWith('/settings/'))
              bad.push(`${t.id}: ${l.to}`);
          }
        }
      }
    }
    expect(bad).toEqual([]);
  });

  it('has the AWS article with both ways, worded for what the console does (CRSP885, LOOK479)', () => {
    expect(HELP_TOPIC_IDS).toContain('aws-two-ways');
    const topic = TOPICS['aws-two-ways'];
    expect(topic.title).toBe('AWS machines: pay per job, or persistent');
    expect(topic.intro).toBe('Two ways to use AWS. Both run in your own AWS account.');
    expect(topic.keywords).toContain('persistent aws machine');
    const headings = topic.blocks.flatMap((x) => (x.k === 'h' ? [x.text] : []));
    expect(headings).toEqual([
      'AWS as a place: pay per job',
      'Persistent AWS machine: always on',
    ]);
    const buttons = topic.blocks.flatMap((x) =>
      x.k === 'go' ? x.links.map((l) => l.label) : [],
    );
    expect(buttons).toEqual(['Open Where jobs run', 'Add a machine', 'Open the AWS tab']);
    // Nothing in the article says a thing is "not available yet", and nothing promises a Stop or a machine per job that crsp
    // does not start.
    const text = JSON.stringify(topic.blocks);
    expect(text).not.toMatch(/not available yet|cannot start AWS machines yet/);
    expect(text).toMatch(/There is no Stop/);
    expect(text).toMatch(/does not start a machine for a waiting job yet/);
    expect(text).not.toMatch(/until you stop it/);
  });

  it('names the guide of a Doctor problem', () => {
    expect(fixTopicOf('docker')).toBe('fix-docker');
    expect(fixTopicOf('m-berlin-1')).toBe('fix-offline');
    expect(fixTopicOf('unknown')).toBeUndefined();
    for (const topic of Object.values(FIX_TOPIC)) expect(HELP_TOPIC_IDS).toContain(topic);
  });

  it('points each term at a topic that exists', () => {
    for (const t of Object.values(TERMS)) {
      const [, , id, heading] = /^\/help\/([a-z-]+)(?:#(.+))?$/.exec(t.to)
        ? [
            '',
            '',
            ...(/^\/help\/([a-z-]+)(?:#(.+))?$/.exec(t.to) as RegExpExecArray).slice(1),
          ]
        : [];
      expect(HELP_TOPIC_IDS as readonly string[]).toContain(id);
      if (heading) {
        const topic = TOPICS[id as keyof typeof TOPICS];
        expect(topic.blocks.some((b) => b.k === 'h' && b.id === heading)).toBe(true);
      }
    }
  });
});

describe('a term opens its own help (LOOK44, LOOK63, UX-93)', () => {
  it('opens a short answer with a link to its Help section and closes with Escape', async () => {
    // LOOK354 (D599): the one-page machine view carries no term help any more, so the part is drawn by itself.
    render(
      <MemoryRouter>
        <HelpTerm term="slot" label="Slots in use" />
      </MemoryRouter>,
    );
    const ask = await screen.findByRole('button', { name: 'Slots in use' });
    expect(ask.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(ask);
    const panel = await screen.findByRole('group', { name: 'Slots' });
    expect(within(panel).getByText(/Room for one job at a time/)).toBeTruthy();
    expect(
      within(panel)
        .getByRole('link', { name: 'More about this in Help' })
        .getAttribute('href'),
    ).toBe('/help/limits#slots');
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('group', { name: 'Slots' })).toBeNull();
  });
});
