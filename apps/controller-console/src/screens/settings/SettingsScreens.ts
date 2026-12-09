// The Settings screens load on demand as one chunk (web-console R6.14).
export { AuditPage, SettingPage, SettingsListPage } from './SettingsList';
export { ConfigApplyPage } from './ConfigAsCode';
export { UpdateCompactPage, UpdateReviewPage } from './Updates';
export { AgentInstallersWizard as AgentInstallersImportPage } from './AgentInstallers';
export { HelpSettingsList } from './HelpSettings';
// CRSP772: the tabs of the GitHub App page load with this chunk: the people, the CLI tokens and the App key are Settings parts.
export { GithubTabBody } from '../setup/GithubMore';
