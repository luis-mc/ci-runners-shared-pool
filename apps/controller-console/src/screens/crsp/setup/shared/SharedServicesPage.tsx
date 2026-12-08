// Setup's fifth tab, Shared services (prototype LOOK213, owner decision D324): what every machine and repository uses.
// One table: a state and a line for each service, a link to its page. The numbers are live (images, registry,
// settings, pool name). Shared parts only.
import {
  Page,
  PageHeader,
  Status,
  Table,
  TextLink,
  formatNumber,
  formatSize,
  type Column,
  type StatusKind,
} from '@crsp/ui';
import { unwrap, useClient } from '../../../../api/api';
import { useLoad } from '../../../../api/hooks';
import { Load } from '../../../common';
import { waitWords } from '../../../settings/Overflow';
import { CLOUD_PATH, GITHUB_PATH, IMAGES_PATH, REGISTRY_PATH } from '../../common/paths';
import { SHARED_WORDS as W } from './words';

interface Service {
  id: string;
  name: string;
  kind: StatusKind;
  word: string;
  line: string;
  to: string;
}

const COLUMNS: Column<Service>[] = [
  {
    id: 'name',
    header: W.service,
    cell: (r) => <TextLink to={r.to}>{r.name}</TextLink>,
    sort: (r) => r.name,
    kind: 'fit',
  },
  {
    id: 'state',
    header: W.state,
    cell: (r) => <Status kind={r.kind} word={r.word} />,
    sort: (r) => r.word,
    kind: 'fit',
  },
  { id: 'line', header: W.line, cell: (r) => r.line, kind: 'grow' },
];

export function SharedServicesPage() {
  const client = useClient();
  const { result, reload } = useLoad(async () => {
    const [images, registry, settings, pool] = await Promise.all([
      unwrap(client.GET('/api/v1/images')),
      unwrap(client.GET('/api/v1/registry/overview')),
      unwrap(client.GET('/api/v1/settings')),
      unwrap(client.GET('/api/v1/pool/name')),
    ]);
    const rows: Service[] = [];
    const wait = settings.overflow_after_minutes ?? 0;
    rows.push({
      id: 'github',
      name: 'GitHub App',
      kind: 'ok',
      word: 'working',
      line: `The pool is called ${pool.name}.`,
      to: GITHUB_PATH,
    });
    const running = registry.where.running;
    rows.push({
      id: 'registry',
      name: 'Image registry',
      kind: running ? 'ok' : 'failed',
      word: running ? 'working' : 'not running',
      line: running
        ? `${formatNumber(registry.last_7_days.pulls)} pulls in the last 7 days.`
        : (registry.where.why_not ?? 'Machines build their images themselves.'),
      to: REGISTRY_PATH,
    });
    const bad = images.items.filter((i) => i.state === 'failed').length;
    const stale = images.items.filter((i) => i.needs_rebuild).length;
    rows.push({
      id: 'images',
      name: 'Images',
      kind: bad > 0 ? 'failed' : stale > 0 ? 'waiting' : 'ok',
      word: bad > 0 ? 'needs you' : stale > 0 ? 'needs a rebuild' : 'up to date',
      line: `${formatNumber(images.items.length)} images, ${formatSize(
        images.items.reduce((n, i) => n + (i.size_bytes ?? 0), 0),
      )} on disk.`,
      to: IMAGES_PATH,
    });
    rows.push({
      id: 'cloud',
      name: 'Cloud connectors',
      kind: wait > 0 ? 'ok' : 'off',
      word: wait > 0 ? 'on' : 'off',
      line: wait > 0 ? waitWords(wait) : 'Every job stays on your machines.',
      to: CLOUD_PATH,
    });
    return rows;
  }, []);
  return (
    <Page>
      <PageHeader title={W.title} lead={W.lead} />
      <Load result={result} what="the shared services" reload={reload}>
        {(rows) => (
          // CRSP738: the table sits in its pane, Shared services (content.md, Setup tabs and Shared services words).
          <Table
            title={W.title}
            caption={W.title}
            columns={COLUMNS}
            rows={rows}
            rowKey={(r) => r.id}
          />
        )}
      </Load>
    </Page>
  );
}
