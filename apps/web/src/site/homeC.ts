// Words of home version C "Tabs" (review only). Facts come from content.ts and pages.ts; nothing new is claimed here.
export const homeC = {
  title: 'Home version C',
  hero: {
    sub: 'A self-hosted pool that every private repository you turn on shares. It makes and removes the runners.',
    small: 'Public repositories can join too, if you turn that on.',
    primary: { label: 'Install in 3 steps', href: '#install' },
    secondary: { label: 'See it', href: '#see' },
    termTitle: 'crsp',
  },
  see: {
    title: 'See it',
    tabsLabel: 'What the pool does',
    docs: 'Read more in the docs',
    billed: 'Billed there:',
    tabs: [
      {
        id: 'pool',
        tab: 'One pool',
        heading: 'One pool, every repository',
        text: 'A machine joins the pool, not a repository. Turn a repository on and it shares the same machines.',
        href: '/docs/features/machines',
      },
      {
        id: 'where',
        tab: 'Where jobs run',
        heading: 'You choose where each job runs',
        text: 'Your machines are the default. A hosted runner is a fallback you cap. AWS is planned.',
        href: '/docs/guides/where-jobs-run',
      },
      {
        id: 'yours',
        tab: 'Your computer stays yours',
        heading: 'A load budget keeps machines usable',
        text: 'The pool stays at or below these totals on each machine, so you can keep working on it.',
        href: '/docs/features/scheduling',
        extra: 'Pause a machine from its tray icon.',
      },
      {
        id: 'caches',
        tab: 'Caches and images',
        heading: 'Caches and images stay on your network',
        text: 'Each thing is fetched or built once. Every other machine reads it from the pool.',
        href: '/docs/features/caches',
        cols: ['Caches', 'Job images'],
      },
      {
        id: 'insights',
        tab: 'Insights',
        heading: 'Where the time of a run goes',
        text: 'The pool sees every job it runs and ranks what to fix next. Nothing changes by itself.',
        href: '/docs/features/ci-run-insights',
      },
    ],
    bars: [
      { label: 'Memory', value: 85 },
      { label: 'CPU', value: 60 },
    ],
  },
  cost: {
    title: 'What it could save',
    note: 'Example',
    stays: 'stays with you each month',
    billed: 'A job sent to a hosted runner or to AWS is billed there.',
  },
  install: {
    title: 'Install in 3 steps',
    link: { label: 'Open the quickstart', href: '/docs/start/quickstart' },
  },
  closing: {
    headline: 'Start with one machine.',
    button: { label: 'Open the quickstart', href: '/docs/start/quickstart' },
  },
  links: {
    label: 'More',
    items: [
      { label: 'Docs', href: '/docs' },
      { label: 'Download', href: '/download' },
      { label: 'Questions', href: '/docs/reference/faq' },
    ],
  },
};
