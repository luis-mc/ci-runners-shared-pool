// The routes of Settings, the update review and import pages, and the config-file page (web-console R5, LOOK129). The
// shell's route table (`App.tsx`) places them as `{settingsRoutes}`; `e2e/tests/web-console/routes.ts` reads this file.
import { Navigate, Route } from 'react-router-dom';
import { onDemand } from '../lazy';

// Settings loads on demand as one chunk (web-console R6.14); its flows outside /settings name the same chunk.
const loadSettings = () => import('./SettingsScreens');

const ConfigApplyPage = onDemand(() => loadSettings().then((m) => m.ConfigApplyPage), {
  heading: 'Apply a config file',
});
const UpdateReviewPage = onDemand(() => loadSettings().then((m) => m.UpdateReviewPage), {
  heading: (params) =>
    params.get('kind') === 'restart' ? 'Restart the service' : 'Update',
});
const AgentInstallersImportPage = onDemand(
  () => loadSettings().then((m) => m.AgentInstallersImportPage),
  { heading: 'Import agent installers' },
);
const SettingsLayout = onDemand(() => loadSettings().then((m) => m.SettingsLayout), {
  heading: 'Settings',
});
const AccessTab = onDemand(() => loadSettings().then((m) => m.AccessTab), {
  loading: 'Loading',
});
const RepositoriesTab = onDemand(() => loadSettings().then((m) => m.RepositoriesTab), {
  loading: 'Loading',
});
const ConsoleTab = onDemand(() => loadSettings().then((m) => m.ConsoleTab), {
  loading: 'Loading',
});
const ThemesTab = onDemand(() => loadSettings().then((m) => m.ThemesTab), {
  loading: 'Loading',
});
const NetworkingTab = onDemand(() => loadSettings().then((m) => m.NetworkingTab), {
  loading: 'Loading',
});
const UpdatesTab = onDemand(() => loadSettings().then((m) => m.UpdatesTab), {
  loading: 'Loading',
});
const DataTab = onDemand(() => loadSettings().then((m) => m.DataTab), {
  loading: 'Loading',
});
const AuditPage = onDemand(() => loadSettings().then((m) => m.AuditPage), {
  heading: 'Audit log',
});
const OldSettingsAddress = onDemand(
  () => loadSettings().then((m) => m.OldSettingsAddress),
  { loading: 'Loading' },
);

export const settingsRoutes = (
  <>
    <Route path="config/apply" element={<ConfigApplyPage />} />
    <Route path="settings/updates/review" element={<UpdateReviewPage />} />
    <Route
      path="settings/updates/agent-installers/import"
      element={<AgentInstallersImportPage />}
    />
    <Route path="settings/audit" element={<AuditPage />} />
    <Route path="settings" element={<SettingsLayout />}>
      <Route index element={<Navigate to="access" replace />} />
      <Route path="access" element={<AccessTab />} />
      <Route path="repositories" element={<RepositoriesTab />} />
      <Route path="console" element={<ConsoleTab />} />
      <Route path="themes" element={<ThemesTab />} />
      <Route path="networking" element={<NetworkingTab />} />
      <Route path="updates" element={<UpdatesTab />} />
      <Route path="data" element={<DataTab />} />
      <Route path="users" element={<OldSettingsAddress old="users" />} />
      <Route path="app" element={<OldSettingsAddress old="app" />} />
      <Route path="budgets" element={<OldSettingsAddress old="budgets" />} />
      <Route path="appearance" element={<OldSettingsAddress old="appearance" />} />
      <Route path="notifications" element={<OldSettingsAddress old="notifications" />} />
      <Route path="network" element={<OldSettingsAddress old="network" />} />
      <Route path="metrics" element={<OldSettingsAddress old="metrics" />} />
      <Route path="retention" element={<OldSettingsAddress old="retention" />} />
      <Route path="backups" element={<OldSettingsAddress old="backups" />} />
      <Route path="export" element={<OldSettingsAddress old="export" />} />
    </Route>
  </>
);
