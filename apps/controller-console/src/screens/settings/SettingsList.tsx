// Settings as the approved prototype has it (LOOK130; settings6.tsx): one list of values in the groups Pool, You and
// System side by side (CRSP658), then a plain Advanced group, all as row lists. A row opens one setting alone: its field, why it matters,
// what Save does, Save and Cancel (UX-114). Shared parts only; the words are content.md "Settings rows words".
import { FactGrid, Message, Page, PageHeader, Pane } from '@crsp/ui';
import { Navigate, useParams } from 'react-router-dom';
import { AuditLogSettings } from './AuditLog';
import { SettingHost } from './SettingHost';
import { SettingsPage } from './SettingsPage';
import { OLD_ADDRESS } from './sections';
import { rowOf, useSettingValues } from './settingRows';
import { PROTOTYPE_KEYS } from './settingsWords';

export function SettingsListPage() {
  return <SettingsPage />;
}

/** One setting alone: the value, why it matters, what Save does, Save and Cancel. */
export function SettingPage() {
  const { key = '' } = useParams();
  const { values, reload } = useSettingValues();
  const row = rowOf(key);
  if (!row) {
    const moved = OLD_ADDRESS[key];
    if (moved) return <Navigate to={`/settings/${moved}`} replace />;
    if (PROTOTYPE_KEYS[key]) return <SettingsPage focus={key} />;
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
