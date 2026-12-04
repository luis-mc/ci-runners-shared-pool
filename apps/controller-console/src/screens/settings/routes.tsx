// The routes of Settings, the update review and import pages, and the config-file page (web-console R5, LOOK129). The
// shell's route table (`App.tsx`) places them as `{settingsRoutes}`; `e2e/tests/web-console/routes.ts` reads this file.
import { Route } from 'react-router-dom';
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
const SettingsListPage = onDemand(() => loadSettings().then((m) => m.SettingsListPage), {
  heading: 'Settings',
});
const SettingPage = onDemand(() => loadSettings().then((m) => m.SettingPage), {
  loading: 'Loading',
});
const AuditPage = onDemand(() => loadSettings().then((m) => m.AuditPage), {
  heading: 'Audit log',
});

export const settingsRoutes = (
  <>
    <Route path="config/apply" element={<ConfigApplyPage />} />
    <Route path="settings/updates/review" element={<UpdateReviewPage />} />
    <Route
      path="settings/updates/agent-installers/import"
      element={<AgentInstallersImportPage />}
    />
    <Route path="settings" element={<SettingsListPage />} />
    <Route path="settings/audit" element={<AuditPage />} />
    <Route path="settings/:key" element={<SettingPage />} />
  </>
);
