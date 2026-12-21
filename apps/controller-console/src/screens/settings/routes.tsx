// The routes of Settings, the update review and import pages, and the config-file page (web-console R5, LOOK129). The
// shell's route table (`App.tsx`) places them as `{settingsRoutes}`; `e2e/tests/web-console/routes.ts` reads this file.
import { Navigate, Route } from 'react-router-dom';
import { onDemand } from '../lazy';
import { PoolServiceFrame } from '../crsp/setup/configuration/PoolServiceFrame';
import { AWS_PATH, WHERE_PATH } from '../crsp/setup/configuration/configPaths';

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
// CRSP636: one setting opens alone and its heading is the setting's name, which the address alone cannot say; while the
// chunk loads the page still has its one heading, the screen's own (UX-4, the h1 check of every route).
const SettingPage = onDemand(() => loadSettings().then((m) => m.SettingPage), {
  heading: 'Settings',
});
// LOOK190 (Q-S2), LOOK473, LOOK-compare112: the AWS tab of Setup > Pool is the AWS page of the prototype; the old Settings address answers with it.
export const AwsTabPage = onDemand(
  () => import('../crsp/setup/configuration/AwsPage').then((m) => m.AwsPage),
  { loading: 'Loading' },
);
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
    <Route path="settings/cloud" element={<Navigate to={AWS_PATH} replace />} />
    {/* CRSP767: the pool values left Settings; their old addresses open the page that has them now. */}
    {['memory', 'cpu'].map((k) => (
      <Route
        key={k}
        path={`settings/${k}`}
        element={<Navigate to="/pool/machines/defaults" replace />}
      />
    ))}
    {['public', 'timeout', 'order'].map((k) => (
      <Route
        key={k}
        path={`settings/${k}`}
        element={<Navigate to="/pool/configuration" replace />}
      />
    ))}
    {/* LOOK473 (LOOK407): the old Cloud connectors address opens Where jobs run, as in the prototype; the form is the AWS tab. */}
    <Route
      path="pool/configuration/cloud"
      element={<Navigate to={WHERE_PATH} replace />}
    />
    <Route
      path={AWS_PATH.slice(1)}
      element={
        <PoolServiceFrame>
          <AwsTabPage />
        </PoolServiceFrame>
      }
    />
    <Route path="settings/:key" element={<SettingPage />} />
  </>
);
