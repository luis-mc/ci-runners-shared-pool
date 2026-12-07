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
import { CLOUD_PATH, GITHUB_PATH, IMAGES_PATH } from './places';
import { SHARED_WORDS as W } from './words';
import { useRegistry } from './registry217';
import { useServices } from './services217data';
import { gb, imagesSummary } from './images218';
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
    id: 'images',
    name: 'Images',
    kind: 'ok',
    word: 'up to date',
    line: '',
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
  // LOOK218 (D346): one Images row; it reads the same summary as the Images page's status line.
  const reg = useRegistry();
  const v = useServices();
  const { t } = useSim();
  const im = imagesSummary(reg, v, t);
  const rows = SERVICES.map((r) =>
    r.id === 'images'
      ? {
          ...r,
          kind: (im.failed
            ? 'failed'
            : im.waiting
              ? 'waiting'
              : im.running
                ? 'running'
                : 'ok') as StatusKind,
          word: im.failed
            ? 'needs you'
            : im.waiting
              ? 'waits for you'
              : im.running
                ? 'building'
                : 'up to date',
          line: `${im.ok} of ${im.all} images up to date, registry ${gb(im.regUsed)} of ${im.regBudget} GB, caches ${gb(im.cacheUsed)} of ${im.cacheBudget} GB${im.running ? `, building ${im.running.image}` : ''}.`,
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
