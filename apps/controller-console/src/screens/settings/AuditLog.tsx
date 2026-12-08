// Settings > Audit log (web-console 4.9, R5.29, UX-39, UX-112, UX-117; LOOK131). People's changes by default, each row
// one sentence from AuditEvent.sentence with its time on one line; a switch adds the machine reports (kind=machine);
// the code, actor and event id sit only under a per-row Details fold; Export stays in the toolbar. A new change
// shows up without a reload. Config export downloads the configuration without any secret; a secret is named only as
// set or not set.
import {
  Button,
  Code,
  DateTime,
  ExportButton,
  FilterBar,
  Message,
  Page,
  PageHeader,
  Pane,
  Section,
  Stack,
  Status,
  Table,
  Text,
  useQueryFilters,
  type Column,
} from '@crsp/ui';
import { useEffect, useRef, useState } from 'react';
import { unwrap, useClient, type Schemas } from '../../api/api';
import { saveExport } from '../../api/download';
import { useVersion } from '../../live/LiveProvider';
import { useCommand } from '../../api/hooks';
import { useSession } from '../../auth/session';
import { Load } from '../common';
import type { Loaded } from '../../api/hooks';
import { AUDIT_WORDS as W } from './auditWords';

type Event = Schemas['AuditEvent'];

const PAGE = 100;

/** The facts a row keeps for Details: the code, who, what it touched and the event id, never in the sentence (UX-117). */
function detailsOf(e: Event): string {
  const on = [e.target_type, e.target_id].filter(Boolean).join(' ');
  return [e.action, `by ${e.actor}`, on ? `on ${on}` : '', `event ${e.id}`]
    .filter(Boolean)
    .join('  ');
}

/** The columns of the prototype's Audit log (settings215.tsx): When, Who, What, From; Details opens under the row. */
const COLUMNS: Column<Event>[] = [
  {
    id: 'at',
    header: W.when,
    cell: (e) => <DateTime value={e.at} />,
    sort: (e) => e.at,
    line: 2,
  },
  { id: 'who', header: W.who, cell: (e) => e.actor, sort: (e) => e.actor, line: 1 },
  { id: 'what', header: W.what, grow: 3, cell: (e) => e.sentence, line: 1, wrap: true },
  {
    id: 'kind',
    header: W.source,
    cell: (e) => (
      <Status
        kind={e.kind === 'person' ? 'info' : 'off'}
        word={e.kind === 'person' ? 'person' : 'crsp'}
      />
    ),
    sort: (e) => e.kind,
    secondary: true,
  },
];

export function AuditLogSettings() {
  const client = useClient();
  const [fv, setFv] = useQueryFilters(['from', 'who']);
  const [q, setQ] = useState('');
  const from = fv.from || 'person';
  const who = fv.who ?? '';
  const [rows, setRows] = useState<Event[]>([]);
  const [next, setNext] = useState<string | undefined>(undefined);
  const [result, setResult] = useState<Loaded<Event[]>>({ state: 'loading' });
  const [tick, setTick] = useState(0);
  // The live stream tells the page each time a row is written (audit.added); no timer asks for it (CRSP613).
  const refresh = useVersion('audit');
  const first = useRef(true);
  // The server keeps one kind, or both for `all` (CRSP747: without a kind it keeps people only).
  const query = { kind: from as 'person' | 'machine' | 'all' };

  // A change of the From chips (and Retry) starts a fresh list.
  useEffect(() => {
    let live = true;
    setResult((r) => (r.state === 'ready' ? r : { state: 'loading' }));
    unwrap(client.GET('/api/v1/audit', { params: { query: { ...query, limit: PAGE } } }))
      .then((page) => {
        if (!live) return;
        setRows(page.items);
        setNext(page.next_cursor);
        setResult({ state: 'ready', data: page.items, loadedAt: Date.now() });
      })
      .catch((e: unknown) => {
        if (!live) return;
        setResult({
          state: 'failed',
          error: e instanceof Error ? e : new Error('Failed'),
        });
      });
    return () => {
      live = false;
    };
    // The From chips are the only input.
  }, [client, from, tick]);

  // A newer change is put on top; what is loaded stays, so the list never jumps back (UX-35).
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    let live = true;
    unwrap(client.GET('/api/v1/audit', { params: { query: { ...query, limit: PAGE } } }))
      .then((page) => {
        if (!live) return;
        setRows((old) => {
          const top = old[0]?.id ?? 0;
          const fresh = page.items.filter((i) => i.id > top);
          return fresh.length ? [...fresh, ...old] : old;
        });
      })
      .catch(() => undefined); // the next audit.added tries again; the list on screen stays
    return () => {
      live = false;
    };
  }, [refresh]);

  const more = useCommand(async () => {
    const page = await unwrap(
      client.GET('/api/v1/audit', {
        params: { query: { ...query, limit: PAGE, ...(next ? { cursor: next } : {}) } },
      }),
    );
    setRows((r) => [...r, ...page.items]);
    setNext(page.next_cursor);
  });

  const exportAll = () =>
    saveExport(
      client.GET('/api/v1/exports/audit', {
        params: { query: { format: 'csv' as const } },
        parseAs: 'blob',
      }),
      'crsp-audit.csv',
    );

  const people = [...new Set(rows.map((e) => e.actor))].sort();
  const shown = rows.filter(
    (e) =>
      (!who || e.actor === who) &&
      (!q || `${e.sentence} ${detailsOf(e)}`.toLowerCase().includes(q.toLowerCase())),
  );
  const countOf = (k: 'person' | 'machine') => rows.filter((e) => e.kind === k).length;
  const word = `${shown.length} ${shown.length === 1 ? 'change' : 'changes'}`;

  return (
    <Page>
      <PageHeader title={W.title} lead={W.lead} />
      <FilterBar
        label={W.title}
        search={{ value: q, onChange: setQ, label: W.search }}
        filters={[
          {
            id: 'from',
            label: W.source,
            kind: 'chips',
            value: from,
            options: [
              {
                value: 'all',
                label: 'All',
                ...(from === 'all' ? { count: rows.length } : {}),
              },
              {
                value: 'person',
                label: W.person,
                ...(from === 'all' || from === 'person'
                  ? { count: countOf('person') }
                  : {}),
              },
              {
                value: 'machine',
                label: W.machine,
                ...(from === 'all' || from === 'machine'
                  ? { count: countOf('machine') }
                  : {}),
              },
            ],
          },
          {
            id: 'who',
            label: W.who,
            allLabel: 'Everyone',
            value: who,
            options: people.map((p) => ({ value: p, label: p })),
          },
        ]}
        onChange={setFv}
        count={word}
      />
      <Load
        result={result.state === 'ready' ? { ...result, data: rows } : result}
        what="the audit log"
        reload={() => setTick((t) => t + 1)}
      >
        {() => (
          <Pane
            title={W.title}
            count={shown.length}
            actions={<ExportButton primary what="the audit log" onExport={exportAll} />}
          >
            <Stack>
              {shown.length === 0 ? (
                <Message tone="note">{rows.length === 0 ? W.empty : W.noMatch}</Message>
              ) : (
                <Table<Event>
                  caption={W.title}
                  columns={COLUMNS}
                  rows={shown}
                  rowKey={(e) => String(e.id)}
                  rowLabel={(e) => e.sentence}
                  fold="lines"
                  expandLabel="Details"
                  detail={{
                    label: 'Details',
                    render: (e) => <Code>{detailsOf(e)}</Code>,
                  }}
                />
              )}
              {next ? (
                <Button
                  onPress={() => void more.run()}
                  busy={more.busy}
                  busyLabel="Loading more"
                >
                  Load more
                </Button>
              ) : null}
            </Stack>
          </Pane>
        )}
      </Load>
    </Page>
  );
}

export function ConfigExportSettings() {
  const client = useClient();
  const session = useSession();
  const exportConfig = () =>
    saveExport(
      client.GET('/api/v1/exports/config', { parseAs: 'blob' }),
      'crsp-config.yaml',
    );
  return (
    <Section title="Config export">
      <Stack>
        <Text>
          The configuration as a file. It holds no secret: each secret is named and marked
          set or not set.
        </Text>
        <ExportButton
          label="Export config"
          what="the configuration"
          onExport={exportConfig}
          disabled={!session.can('admin')}
          reason={session.whyNot('admin')}
        />
      </Stack>
    </Section>
  );
}
