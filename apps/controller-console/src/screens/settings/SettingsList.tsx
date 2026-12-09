// Settings as the approved prototype has it (LOOK130; settings6.tsx): one list of values in the groups Pool, You and
// System side by side (CRSP658), then a plain Advanced group, all as row lists. A row opens one setting alone: its field, why it matters,
// what Save does, Save and Cancel (UX-114). Shared parts only; the words are content.md "Settings rows words".
import {
  FactGrid,
  Message,
  Page,
  PageHeader,
  Pane,
  PaneColumns,
  RowList,
  Text,
  TextLink,
  type RowItem,
} from '@crsp/ui';
import { Navigate, useParams } from 'react-router-dom';
import { AuditLogSettings } from './AuditLog';
import { SettingHost } from './SettingHost';
import { OLD_ADDRESS } from './sections';
import {
  GROUPS,
  SETTING_ROWS,
  rowOf,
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

function Group({ group, values }: { group: SettingGroup; values: Values }) {
  const items = SETTING_ROWS.filter((r) => r.group === group).map((r) =>
    itemOf(r, values),
  );
  if (group === 'System')
    items.push({
      key: 'audit',
      title: 'Audit log',
      line: 'Who changed what, as sentences',
      aside: 'Open',
      to: '/settings/audit',
    });
  if (items.length === 0) return null;
  return (
    <Pane title={group} count={items.length}>
      <RowList items={items} />
    </Pane>
  );
}

export function SettingsListPage() {
  const { values } = useSettingValues();
  return (
    <Page>
      <PageHeader
        title="Settings"
        lead="One list of values. Click one to change it on its own page."
      />
      <PaneColumns columns={3}>
        {GROUPS.filter((g) => g !== 'Advanced').map((g) => (
          <Group key={g} group={g} values={values} />
        ))}
      </PaneColumns>
      <Group group="Advanced" values={values} />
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
  if (!row) {
    const moved = OLD_ADDRESS[key];
    if (moved) return <Navigate to={`/settings/${moved}`} replace />;
    return (
      <Page>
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
  return <AuditLogSettings />;
}
