// LOOK401 (owner D727, D729; prototype LOOK400): Settings home as five tabs, each holding its related groups as stacked
// frames. This file has no component, so Help can name the tabs without pulling the settings forms into its chunk.
// Words: content.md "Settings home tabs".
export type SettingGroup =
  | 'You'
  | 'People and access'
  | 'Updates'
  | 'Notices'
  | 'GitHub'
  | 'Data and history'
  | 'Network'
  | 'Jobs';

export const SETTING_TABS = ['you', 'access', 'updates', 'data', 'network'] as const;
export type SettingTab = (typeof SETTING_TABS)[number];

export const SETTING_TAB_WORDS = {
  label: 'Settings sections',
  you: 'You',
  access: 'Access',
  updates: 'Updates and notices',
  data: 'Data',
  network: 'Network and jobs',
} as const;

/** The groups each tab shows, in order, as frames in one column. */
export const TAB_GROUPS: Record<SettingTab, readonly SettingGroup[]> = {
  you: ['You'],
  access: ['People and access', 'GitHub'],
  updates: ['Updates', 'Notices'],
  data: ['Data and history'],
  network: ['Network', 'Jobs'],
};

/** Every group in the order of the tabs. */
export const GROUPS: readonly SettingGroup[] = SETTING_TABS.flatMap((t) => TAB_GROUPS[t]);

export const tabOfGroup = (g: SettingGroup): SettingTab =>
  SETTING_TABS.find((t) => TAB_GROUPS[t].includes(g)) ?? 'you';

/** The address of a tab of the home page; You is the page without `?tab=`. */
export const settingsTabPath = (tab: SettingTab): string =>
  tab === 'you' ? '/settings' : `/settings?tab=${tab}`;
