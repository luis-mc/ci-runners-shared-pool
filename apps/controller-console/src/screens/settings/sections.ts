// Where each old Settings address lives now (LOOK130): Settings is one list, and each setting opens alone at
// `/settings/<key>`. The seven tabs are gone; an old tab or section address goes to the setting that held its first
// section, so a bookmark still lands on a page that exists.

/** An old tab, section or address, and the key of the setting it now opens. */
export const OLD_ADDRESS: Record<string, string> = {
  access: 'users',
  repositories: 'public',
  themes: 'look',
  appearance: 'look',
  console: 'look',
  networking: 'notices',
  notifications: 'notices',
  network: 'port',
  data: 'history',
  retention: 'history',
  app: 'app-key',
  'github-app': 'app-key',
  'config-export': 'export',
  'public-repositories': 'public',
  overflow: 'cloud',
  'savings-rates': 'budgets',
  'insights-update': 'history',
  'config-as-code': 'export',
  github: 'app-key',
};

/** The old one-page addresses that now redirect. */
export const OLD_SETTINGS = Object.keys(OLD_ADDRESS);

/** Where an in-app link to a Settings section goes. */
export function settingsPath(old: string): string {
  return `/settings/${OLD_ADDRESS[old] ?? old}`;
}
