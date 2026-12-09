// Setup's fifth tab, Shared services (prototype LOOK213, owner decision D324): what every machine and repository uses.
// CRSP767: three rows (GitHub App, Images, Cloud connectors); the image registry is folded into the Images row, as the
// prototype does. One table with no pane frame title: a state and a line for each service, a link to its page.
// The numbers are live (images, registry, caches, settings, installations, webhook). Shared parts only.
import {
  Page,
  Pane,
  PageHeader,
  Status,
  Table,
  TextLink,
  formatNumber,
  formatPast,
  type Column,
  type StatusKind,
} from '@snap/ui';
import { unwrap, useClient } from '../../../../api/api';
import { useLoad } from '../../../../api/hooks';
import { Load } from '../../../common';
import { waitWords } from '../../../settings/Overflow';
import { CLOUD_PATH, GITHUB_PATH, IMAGES_PATH } from '../../common/paths';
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

/** "4.0 GB": the unit the prototype writes (decimal, as `formatSize`). */
const gb = (bytes: number) => `${(bytes / 1e9).toFixed(1)} GB`;

export function SharedServicesPage() {
  const client = useClient();
  const { result, reload } = useLoad(async () => {
    const [images, registry, settings, installs, hub, hook] = await Promise.all([
      unwrap(client.GET('/api/v1/images')),
      unwrap(client.GET('/api/v1/registry/overview')),
      unwrap(client.GET('/api/v1/settings')),
      // The GitHub App, caches and webhook facts are the prototype's words; an answer that fails leaves them out.
      unwrap(client.GET('/api/v1/github/installations')).catch(() => undefined),
      unwrap(client.GET('/api/v1/caches/hub')).catch(() => undefined),
      unwrap(client.GET('/api/v1/app/webhook')).catch(() => undefined),
    ]);
    const rows: Service[] = [];
    const wait = settings.overflow_after_minutes ?? 0;
    const owners = [...new Set((installs?.items ?? []).map((i) => i.account_login))];
    const hookLine =
      hook === undefined
        ? ''
        : hook.state === 'off'
          ? ', jobs are found by checking GitHub every 15 seconds'
          : hook.last_delivery_at
            ? `, the webhook last delivered ${formatPast(hook.last_delivery_at, Date.now())}`
            : ', no webhook delivery yet';
    rows.push({
      id: 'github',
      name: 'GitHub App',
      kind: hook?.state === 'failing' ? 'failed' : 'ok',
      word: hook?.state === 'failing' ? 'needs you' : 'working',
      line:
        owners.length > 0
          ? `Installed on ${owners.join(', ')}${hookLine}.`
          : 'The GitHub App is set up.',
      to: GITHUB_PATH,
    });
    const bad = images.items.filter((i) => i.state === 'failed').length;
    const stale = images.items.filter((i) => i.needs_rebuild || i.state === 'not_built');
    const building = images.items.filter((i) => i.state === 'rebuilding');
    const ok = images.items.filter((i) => i.state === 'ready' && !i.needs_rebuild).length;
    const used = registry.budgets.reduce((n, b) => n + b.used_bytes, 0);
    const limit = registry.budgets.reduce((n, b) => n + b.limit_bytes, 0);
    const parts = [
      `${formatNumber(ok)} of ${formatNumber(images.items.length)} images up to date`,
      limit > 0 ? `registry ${gb(used)} of ${gb(limit)}` : `registry ${gb(used)}`,
      hub ? `caches ${gb(hub.used_bytes)} of ${gb(hub.budget_bytes)}` : undefined,
      building.length > 0
        ? `building ${building.map((i) => i.base).join(', ')}`
        : undefined,
    ].filter((x): x is string => x !== undefined);
    rows.push({
      id: 'images',
      name: 'Images',
      kind:
        bad > 0
          ? 'failed'
          : stale.length > 0
            ? 'waiting'
            : building.length > 0
              ? 'running'
              : 'ok',
      word:
        bad > 0
          ? 'needs you'
          : stale.length > 0
            ? 'waits for you'
            : building.length > 0
              ? 'building'
              : 'up to date',
      line: `${parts.join(', ')}.`,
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
          // CRSP767: the pane frame without a drawn title; the table has its caption only (prototype `SharedServicesScreen`).
          <Pane title={W.title} bare>
            <Table caption={W.title} columns={COLUMNS} rows={rows} rowKey={(r) => r.id} />
          </Pane>
        )}
      </Load>
    </Page>
  );
}
