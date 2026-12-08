// The Settings topic of Help (CRSP740): one line for each setting of a group, from the console's own list of settings. It
// lives with Settings so the settings forms stay in their own chunk and Help does not pull them into the first script.
import { TextLink } from '@crsp/ui';
import { SETTING_ROWS, type SettingGroup } from './settingRows';

export function HelpSettingsList({ group }: { group: SettingGroup }) {
  return (
    <ul>
      {SETTING_ROWS.filter((r) => r.group === group).map((r) => (
        <li key={r.key}>
          <TextLink to={r.to ?? `/settings/${r.key}`}>{r.name}</TextLink>: {r.why}
        </li>
      ))}
    </ul>
  );
}
