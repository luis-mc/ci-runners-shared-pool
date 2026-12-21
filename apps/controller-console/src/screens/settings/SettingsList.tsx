// Settings as the approved prototype has it (LOOK130; LOOK399, LOOK400; owner D727, D729): five tabs, each with its
// topic groups as frames stacked in one column, every group a row list. The tab is in the address (`?tab=`). A row opens
// one setting alone: its field, why it matters, what Save does, Save and Cancel (UX-114). Shared parts only; the words
// are content.md "Settings rows words" and "Settings home tabs".
import {
  FactGrid,
  Message,
  Page,
  PageHeader,
  Pane,
  RowList,
  Stack,
  Tabs,
  Text,
  TextLink,
  type RowItem,
} from '@crsp/ui';
import { Navigate, useParams, useSearchParams } from 'react-router-dom';
import { usePageCrumbs } from '../../shell/pageCrumbs';
import { AuditLogSettings } from './AuditLog';
import { SettingHost } from './SettingHost';
import { OLD_ADDRESS } from './sections';
import {
  SETTING_TABS,
  SETTING_TAB_WORDS as T,
  TAB_GROUPS,
  settingsTabPath,
  tabOfGroup,
  type SettingTab,
} from './settingTabs';
import {
  rowOf,
  rowsOf,
  useSettingValues,
  type SettingGroup,
  type SettingRow,
  type Values,
} from './settingRows';

const itemOf = (r: SettingRow, values: Values): RowItem => ({
  key: r.key,
  title: r.name,
  line: values[r.key] ?? r.fallback,
  aside: r.aside,
  to: r.to ?? `/settings/${r.key}`,
});

/** The rows a group shows; the audit log is a page, not a setting, and closes Data and history. */
function itemsOf(group: SettingGroup, values: Values): RowItem[] {
  const items = rowsOf(group).map((r) => itemOf(r, values));
  if (group === 'Data and history')
    items.push({
      key: 'audit',
      title: 'Audit log',
      line: 'Who changed what, as sentences',
      aside: 'Open',
      to: '/settings/audit',
    });
  return items;
}

function Group({ group, values }: { group: SettingGroup; values: Values }) {
  const items = itemsOf(group, values);
  if (items.length === 0) return null;
  return (
    <Pane title={group} count={items.length}>
      <RowList items={items} />
    </Pane>
  );
}

/** The tab the address names (`?tab=`); You when it is missing or unknown, so every old link to /settings still works. */
function useSettingsTab(): SettingTab {
  const [query] = useSearchParams();
  return SETTING_TABS.find((t) => t === query.get('tab')) ?? 'you';
}

export function SettingsListPage() {
  const { values } = useSettingValues();
  const tab = useSettingsTab();
  const [, setQuery] = useSearchParams();
  const count = (t: SettingTab) =>
    TAB_GROUPS[t].reduce((n, g) => n + itemsOf(g, values).length, 0);
  return (
    <Page>
      <PageHeader
        title="Settings"
        lead="One list of values. Click one to change it on its own page."
      />
      <Tabs
        label={T.label}
        tabs={SETTING_TABS.map((t) => ({ id: t, label: `${T[t]} ${count(t)}` }))}
        current={tab}
        onChange={(next) =>
          setQuery(
            (q) => {
              const n = new URLSearchParams(q);
              if (next === 'you') n.delete('tab');
              else n.set('tab', next);
              return n;
            },
            { replace: true },
          )
        }
      />
      <Stack>
        {TAB_GROUPS[tab].map((g) => (
          <Group key={g} group={g} values={values} />
        ))}
      </Stack>
      <Text>
        Last change: {values['last-change'] ?? 'none yet'}{' '}
        <TextLink to="/settings/audit">Open the audit log</TextLink>.
      </Text>
    </Page>
  );
}

/** One setting alone: the value, why it matters, what Save does, Save and Cancel. */
export function SettingPage() {
  const { key = '' } = useParams();
  const { values, reload } = useSettingValues();
  const row = rowOf(key);
  // Back is the frame's trail: Settings goes to the tab that holds this row (LOOK400).
  usePageCrumbs(
    row
      ? [
          { label: 'Settings', to: settingsTabPath(tabOfGroup(row.group)) },
          { label: row.name },
        ]
      : undefined,
  );
  if (!row) {
    const moved = OLD_ADDRESS[key];
    if (moved) return <Navigate to={`/settings/${moved}`} replace />;
    return (
      <Page>
        <PageHeader title="Settings" />
        <Message tone="note">This setting is not in the list.</Message>
      </Page>
    );
  }
  const now = values[row.key] ?? row.fallback;
  return (
    <Page>
      <PageHeader title={row.name} lead={row.why} />
      <FactGrid
        items={[
          { name: 'Now', value: now },
          { name: row.savesAtOnce ? 'When you choose' : 'After Save', value: row.effect },
        ]}
      />
      {row.savesAtOnce ? (
        <div id={row.anchor}>{row.form(reload)}</div>
      ) : row.ownPanes ? (
        <SettingHost nowLine={now} onSaved={reload}>
          <div id={row.anchor}>{row.form(reload)}</div>
        </SettingHost>
      ) : (
        <Pane title="Change it">
          <SettingHost nowLine={now} onSaved={reload}>
            <div id={row.anchor}>{row.form(reload)}</div>
          </SettingHost>
        </Pane>
      )}
    </Page>
  );
}

/** The audit log opens from the list as a page of its own; the page draws its own trail and Back link (LOOK131). */
export function AuditPage() {
  usePageCrumbs([
    { label: 'Settings', to: settingsTabPath(tabOfGroup('Data and history')) },
    { label: 'Audit log' },
  ]);
  return <AuditLogSettings />;
}
