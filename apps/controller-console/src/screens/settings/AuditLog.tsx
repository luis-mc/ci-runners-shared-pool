// Settings > Audit log (web-console 4.9, R5.29, UX-39, UX-112, UX-117; LOOK131). People's changes by default, each row
// one sentence from AuditEvent.sentence with its time on one line; a switch adds the machine reports (kind=machine);
// the code, actor and event id sit only under a per-row Details fold; Export stays in the toolbar. A new change
// shows up without a reload. Config export downloads the configuration without any secret; a secret is named only as
// set or not set.
import {
  Breadcrumbs,
  Button,
  Code,
  DateTime,
  Disclosure,
  Empty,
  ExportButton,
  ListToolbar,
  Page,
  PageHeader,
  Pane,
  Section,
  Stack,
  Switch,
  Text,
} from '@crsp/ui';
import { useEffect, useRef, useState } from 'react';
import { unwrap, useClient, type Schemas } from '../../api/api';
import { saveExport } from '../../api/download';
import { useVersion } from '../../live/LiveProvider';
import { useCommand } from '../../api/hooks';
import { useSession } from '../../auth/session';
import { Load } from '../common';
import type { Loaded } from '../../api/hooks';

type Event = Schemas['AuditEvent'];

const PAGE = 100;

/** The facts a row keeps for Details: the code, who, what it touched and the event id, never in the sentence (UX-117). */
function detailsOf(e: Event): string {
  const on = [e.target_type, e.target_id].filter(Boolean).join(' ');
  return [e.action, `by ${e.actor}`, on ? `on ${on}` : '', `event ${e.id}`]
    .filter(Boolean)
    .join('  ');
}

/** One change: the time, then the sentence, and the code and ids folded under Details (UX-117, UX-78). */
function AuditRow({ e }: { e: Event }) {
  return (
    <li className="ds-problem">
      <div className="ds-row">
        <span className="ds-row__main">
          <span className="ds-sub">
            <DateTime value={e.at} />
          </span>
          {e.sentence}
          <Disclosure summary="Details">
            <Code>{detailsOf(e)}</Code>
          </Disclosure>
        </span>
      </div>
    </li>
  );
}

export function AuditLogSettings() {
  const client = useClient();
  const [machines, setMachines] = useState(false);
  const [rows, setRows] = useState<Event[]>([]);
  const [next, setNext] = useState<string | undefined>(undefined);
  const [result, setResult] = useState<Loaded<Event[]>>({ state: 'loading' });
  const [tick, setTick] = useState(0);
  // The live stream tells the page each time a row is written (audit.added); no timer asks for it (CRSP613).
  const refresh = useVersion('audit');
  const first = useRef(true);
  const kind = machines ? undefined : ('person' as const);
  const query = kind ? { kind } : {};

  // The switch (and Retry) start a fresh list.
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
    // The switch is the only input.
  }, [client, machines, tick]);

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

  return (
    <Page>
      <Breadcrumbs
        trail={[{ to: '/settings', label: 'Settings' }, { label: 'Audit log' }]}
        back="← Back to {name}"
      />
      <PageHeader
        title="Audit log"
        lead="What people changed, newest first. crsp's own actions (cleaning, updates, new runners) are machine reports, hidden until you ask."
      />
      <Switch
        label="Show machine reports"
        on={machines}
        onChange={(on) => {
          setMachines(on);
          setResult({ state: 'loading' });
        }}
      />
      <Load
        result={result.state === 'ready' ? { ...result, data: rows } : result}
        what="the audit log"
        reload={() => setTick((t) => t + 1)}
      >
        {(items) => (
          <Pane
            title={machines ? 'Changes and machine reports' : 'Changes'}
            count={items.length}
          >
            <Stack>
              <ListToolbar
                label="Audit log"
                actions={
                  <ExportButton primary what="the audit log" onExport={exportAll} />
                }
              />
              {items.length === 0 ? (
                <Empty title="No changes yet. A change somebody makes in the console shows up here." />
              ) : (
                <ul className="ds-plain-list" aria-label="Audit log">
                  {items.map((e) => (
                    <AuditRow key={e.id} e={e} />
                  ))}
                </ul>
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
