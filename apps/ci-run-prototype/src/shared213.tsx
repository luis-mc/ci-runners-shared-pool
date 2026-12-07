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
import { SHARED_WORDS as W } from './words';
import { pullsToday, useRegistry, usedGb } from './registry217';
import { useSim } from './sim';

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
  // LOOK217: the registry row reads the registry model, so its figures match the registry page.
  const reg = useRegistry();
  const { t } = useSim();
  const used = (usedGb(reg, 'standard') + usedGb(reg, 'custom')).toFixed(1);
  const budget = reg.settings.stdBudget + reg.settings.customBudget;
  const rows = SERVICES.map((r) =>
    r.id === 'registry'
      ? {
          ...r,
          line: `Mirror ${reg.mirrorOn ? 'on' : 'off'}, ${used} GB of ${budget} GB used, ${pullsToday(reg, t)} pulls today.`,
        }
      : r,
  );
  return (
    <Page>
      <PageHeader title={W.title} lead={W.lead} />
      <Table caption={W.title} columns={COLUMNS} rows={rows} rowKey={(r) => r.id} />
    </Page>
  );
}
