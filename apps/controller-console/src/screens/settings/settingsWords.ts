// The words of the Settings page, as the prototype has them (words.ts SETTINGS_WORDS, TIME_WORDS) and
// docs/design-system/next-version/content.md "Settings, four sections".
export const SETTINGS_WORDS = {
  title: 'Settings',
  lead: 'App-wide settings. A change saves at once. Pool and machine values are in Setup.',
  scope: 'Default',
  viewer: 'Only an admin changes settings.',
  viewerNote: 'You are a viewer: you can look, an admin changes settings.',
  installed: 'Installed',
  available: 'Available',
  upToDate: 'up to date',
  update: 'Update now',
  updating: 'Updating',
  backupNow: 'Back up now',
  backingUp: 'Backing up',
  exportConfig: 'Export config',
  auditOpen: 'Audit log',
  lastChange: 'Last change',
  noChange: 'none yet',
  more: 'More settings',
  from: 'From',
  until: 'Until',
  backupAt: 'At',
  backups: 'Backups',
  backupsUnit: 'days',
  // LOOK218: the line at the top of Settings naming where the values that left Settings live.
  movedLead: 'Pool values live in Setup:',
  movedPool: 'Pool configuration',
  movedDefaults: 'Machines > Default settings',
  movedInstallers: 'Agent installers',
  movedGithub: 'GitHub App',
  and: 'and',
  updatesPage: 'Updates and the service',
  updatesPageLine: 'Check now, restart, import installers, remove crsp',
  sameTimes: 'Choose a From that differs from Until.',
} as const;

/** The four sections, in reading order: two rows of two on desktop. */
export const SECTIONS = [
  { id: 'appearance', title: 'Appearance and sign-in' },
  { id: 'updates', title: 'Updates' },
  { id: 'notices', title: 'Notices and history' },
  { id: 'advanced', title: 'Advanced' },
] as const;

export type SectionId = (typeof SECTIONS)[number]['id'];

/** The section each setting key sits in, so `/settings/<key>` scrolls to it (settings215.tsx). */
export const SECTION_OF: Record<string, SectionId> = {
  look: 'appearance',
  'sign-in': 'appearance',
  users: 'appearance',
  'signin-address': 'appearance',
  updates: 'updates',
  'agent-installers': 'updates',
  notices: 'notices',
  history: 'notices',
  logs: 'notices',
  port: 'advanced',
  backups: 'advanced',
  export: 'advanced',
  'cli-tokens': 'advanced',
  'tray-links': 'advanced',
  webhooks: 'advanced',
  'app-key': 'advanced',
  metrics: 'advanced',
  budgets: 'advanced',
};

/** The prototype's own setting keys that the console names otherwise (store.ts SETTING_DEFS): their address opens
 * Settings at the section, as the prototype's `/settings/<key>` does (CRSP747). */
export const PROTOTYPE_KEYS: Record<string, SectionId> = {
  signin: 'appearance',
  viewers: 'appearance',
  address: 'appearance',
  notify: 'notices',
  backup: 'advanced',
  tokens: 'advanced',
  tray: 'advanced',
};
