// LOOK213: Setup's fifth tab, Shared services (owner decision D324): what every machine and repository uses. The idea of
// the console's page, kept simple: one table, a state and a line for each service, a link to its page. Mock data.
import {
  Page,
  PageHeader,
  Status,
  Table,
  TextLink,
  type Column,
  type StatusKind,
} from '@crsp/ui';
import { CLOUD_PATH, GITHUB_PATH, IMAGES_PATH, REGISTRY_PATH } from './places';
import { SETTINGS_WORDS, SHARED_WORDS as W } from './words';
import { GithubPanel } from './elements9';

interface Service {
  id: string;
  name: string;
  kind: StatusKind;
  word: string;
  line: string;
  to: string;
}

const SERVICES: readonly Service[] = [
  {
    id: 'github',
    name: 'GitHub App',
    kind: 'ok',
    word: 'working',
    line: 'Installed on luis-mc, the webhook answers in 41 ms.',
    to: GITHUB_PATH,
  },
  {
    id: 'registry',
    name: 'Image registry',
    kind: 'ok',
    word: 'working',
    line: 'Mirror on, 8.4 GB of 20 GB used, 118 pulls today.',
    to: REGISTRY_PATH,
  },
  {
    id: 'images',
    name: 'Images',
    kind: 'ok',
    word: 'up to date',
    line: 'Base images current, 14 GB of cached layers.',
    to: IMAGES_PATH,
  },
  {
    id: 'cloud',
    name: 'Cloud connectors',
    kind: 'off',
    word: 'off',
    line: 'Every job stays on your machines.',
    to: CLOUD_PATH,
  },
];

const COLUMNS: Column<Service>[] = [
  {
    id: 'name',
    header: W.service,
    cell: (r) => <TextLink to={r.to}>{r.name}</TextLink>,
    sort: (r) => r.name,
  },
  {
    id: 'state',
    header: W.state,
    cell: (r) => <Status kind={r.kind} word={r.word} />,
    sort: (r) => r.word,
  },
  { id: 'line', header: W.line, grow: 3, cell: (r) => r.line },
];

export function SharedServicesScreen() {
  return (
    <Page>
      <PageHeader title={W.title} lead={W.lead} />
      <Table caption={W.title} columns={COLUMNS} rows={SERVICES} rowKey={(r) => r.id} />
    </Page>
  );
}

/** LOOK215 (D306): the GitHub App page of Shared services, its one place (it left the top of Settings). */
export function GithubAppScreen() {
  return (
    <Page>
      <PageHeader title={SETTINGS_WORDS.githubTitle} lead={SETTINGS_WORDS.githubLead} />
      <GithubPanel />
    </Page>
  );
}
