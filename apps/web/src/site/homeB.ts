// Words of home version B "Short" (review only). Facts come from content.ts and pages.ts; nothing new is claimed here.
import { content } from '../content.ts';
import { featurePages } from './features.ts';

const c = content;
const installSteps = c.how.steps;
const place = (id: string) => c.places.items.find((p) => p.id === id)!;
const hosted = c.cost.rows.find((r) => !r.ours && !r.planned)!;
const pool = c.cost.rows.find((r) => r.ours)!;
const perLocal = `${c.ui.perMinute} ${c.cost.localLabel}`;

export const homeB = {
  title: 'Home version B',
  eyebrow: c.hero.eyebrow,
  // Read at run time: the owner edits the headline in content.hero.
  headlineParts: c.hero.headlineParts,
  sub: 'One self-hosted pool shared by every private repository you turn on. You decide where each job runs.',
  fine: 'Public repositories can join too, if you turn that on.',
  primary: c.hero.primary,
  secondary: { label: 'Read the docs', href: '/docs' },
  cost: {
    hosted: hosted.perMinute,
    pool: pool.perMinute,
    label: perLocal,
    badge: c.ui.example,
  },
  proofLabel: 'Facts',
  proof: [
    { n: pool.perMinute, label: perLocal },
    { n: '3', label: 'systems: Windows, macOS, Linux' },
    { n: String(featurePages.length), label: 'features, each with a docs page' },
  ],
  features: [
    {
      id: 'pool',
      title: 'No runner to set up for each repository',
      text: 'A machine joins the pool, not a repository. Every repository you turn on shares it, and the pool makes and removes the runners.',
      link: { label: 'Machines', href: '/docs/features/machines' },
      items: undefined as
        { id: string; title: string; availability: 'now' | 'planned' }[] | undefined,
      stats: undefined as { k: string; v: string }[] | undefined,
    },
    {
      id: 'places',
      title: 'No job stuck when your machines are off',
      text: 'Jobs go to your machines first. You choose whether they wait, use a hosted runner up to a cap, or later go to your AWS account.',
      link: { label: 'Scheduling', href: '/docs/features/scheduling' },
      items: ['local', 'hosted', 'aws'].map((id) => ({
        id,
        title: place(id).title,
        availability: place(id).availability,
      })),
      stats: undefined,
    },
    {
      id: 'usable',
      title: 'No slow computer, no cold caches',
      text: 'Each machine stays inside a load budget, and your caches are served from your own network.',
      link: { label: 'Caches', href: '/docs/features/caches' },
      items: undefined,
      stats: [
        { k: 'Memory, at most', v: '85%' },
        { k: 'CPU, at most', v: '60%' },
        { k: 'Running jobs', v: 'never cut' },
        { k: 'actions/cache', v: 'served locally' },
      ],
    },
  ],
  allFeatures: { label: `All ${featurePages.length} features`, href: '/docs' },
  install: {
    title: 'Install in 3 steps',
    commands: installSteps[0]!.commands!,
    steps: installSteps.map((s) => ({ n: s.n, title: s.title, line: s.line })),
    link: { label: 'Quickstart', href: '/docs/start/quickstart' },
  },
  faqTitle: 'Questions',
  faq: [
    {
      q: 'Is it free?',
      a: 'The pool has no fee. On your machines you pay only for power and hardware. Hosted runners and AWS bill you.',
    },
    {
      q: 'Do my workflows change?',
      a: 'One line per job: runs-on reads a variable that the pool sets. Actions, caches, secrets and matrix builds work as before.',
    },
    {
      q: 'What if my machines are off?',
      a: 'You choose. Jobs can wait, or fall back to GitHub-hosted runners up to a cap in minutes that you set.',
    },
    {
      q: 'Can I still use my computer?',
      a: 'Yes. The load budget keeps each machine at or below 85% memory and 60% CPU by default, and the tray icon pauses it.',
    },
  ],
  closing: { line: c.closing.headline, button: c.hero.primary },
};
