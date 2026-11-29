// Words of home version D (review only). Facts come from content.ts and pages.ts; nothing new is claimed here.
import { content } from '../content.ts';

const c = content;
const hosted = c.cost.rows.find((r) => !r.ours && !r.planned)!;
const pool = c.cost.rows.find((r) => r.ours)!;

export const homeD = {
  title: 'Home version D',
  nav: 'Page position',
  bands: ['Start', 'Problem', 'Places', 'Change', 'Cost', 'Install'],
  hero: {
    eyebrow: c.hero.eyebrow,
    head: c.hero.headlineParts,
    sub: 'A self-hosted pool of runners that every private repository you turn on shares.',
    fine: 'Public repositories can join too, if you turn that on.',
    primary: c.hero.primary,
    secondary: { label: 'Read the docs', href: '/docs' },
  },
  problem: {
    title: 'One pool instead of a runner each',
    line: 'The pool makes and removes the runners, so no machine sits idle.',
    before: 'Before',
    after: 'After',
    repos: ['api', 'web', 'docs'],
    runner: 'runner',
    machine: 'machine',
    pool: 'pool',
    // The pool is machines plus the runners it makes on them, per system and kind (cli spec R5.19: machine, OS,
    // backend, persistent or ephemeral). Demo names, as in the console preview.
    poolTitle: 'One pool',
    // A machine has slots; a slot holds one runner, and a runner takes one job at a time.
    machines: [
      { name: 'build-01', system: 'Linux', slots: 4 },
      { name: 'desk-win', system: 'Windows', slots: 3 },
      { name: 'mac-mini', system: 'macOS', slots: 2 },
    ],
    slot: 'runner',
    legend:
      'Each box is a slot for one runner, and a runner takes one job at a time. The pool makes the runner when a job needs it and removes it after.',
    anyRepo: 'Any repository can use any free slot.',
    // Before: a plain self-hosted runner is registered to one repository, so each repository needs its own
    // runner on each system it builds for.
    beforeRunners: [
      { name: 'linux runner', on: 'build-01' },
      { name: 'windows runner', on: 'desk-win' },
      { name: 'macos runner', on: 'mac-mini' },
    ],
    beforeSum:
      '9 runners to register and keep up by hand. Each one serves a single repository.',
  },
  places: {
    title: 'You choose where each job runs',
    line: 'Your machines come first. Other places only when you say so.',
    items: c.places.items.map((p, i) => ({
      id: p.id,
      title: p.title,
      availability: p.availability,
      line: [
        'Free, fast, on your network.',
        'A fallback with a monthly cap.',
        'Overflow machines the pool starts.',
      ][i]!,
    })),
  },
  change: {
    title: 'One line changes',
    line: 'The pool opens the pull request and you merge it.',
    fileName: c.workflow.fileName,
    diff: c.workflow.diff,
  },
  cost: {
    title: c.cost.title,
    big: `${pool.perMinute} ${c.ui.perMinute}`,
    local: c.cost.localLabel,
    hosted: `${hosted.perMinute} ${c.ui.perMinute}`,
    badge: c.cost.badge,
    assumption: c.cost.assumption,
    limits:
      'Power and hardware are yours, and public repositories run free on hosted runners anyway.',
  },
  install: {
    title: c.how.title,
    commands: c.how.steps[0]!.commands!,
    steps: c.how.steps.map((s) => s.title),
    primary: { label: 'Read the quickstart', href: '/docs/start/quickstart' },
    links: [
      { label: 'Docs', href: '/docs' },
      { label: 'Download', href: '/download' },
      { label: 'FAQ', href: '/docs/reference/faq' },
    ],
  },
};
