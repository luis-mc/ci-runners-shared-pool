// LOOK217 (owner, 07 Dec; D306): the shared services live under Setup only. Each service page is /pool/shared/<service>,
// under the Setup tab with Shared services lit, its crumb Setup > Shared services > <service>. The old /settings/shared/*
// addresses redirect here. The Image registry page is the product's registry (docs/features/registry/spec.md): a status
// line, then tabs Images, Mirror, Retention, Scans, Settings, each with its real data and actions. Shared parts only.
import { useState } from 'react';
import { Navigate, useParams, useSearchParams } from 'react-router-dom';
import {
  Button,
  Dialog,
  FactGrid,
  Message,
  NumberField,
  Page,
  PageHeader,
  Pane,
  RowDetail,
  SelectField,
  SettingRow,
  SettingRows,
  Status,
  Switch,
  Table,
  Tabs,
  type Column,
  type StatusKind,
} from '@crsp/ui';
import { usePageCrumbs } from './crumbs207';
import { Live } from './pages5';
import { useSim } from './sim';
import { clock, repoShort } from './data';
import { SHARED_SERVICES_PATH } from './links';
import { SHARED_PATH } from './places';
import {
  FREE_DISK_GB,
  REG_ADDRESS,
  REG_DEFAULTS,
  REG_SOFTWARE,
  SCAN_TOOLS,
  VIEWER,
  agoWord,
  cleanUpNow,
  deleteImage,
  keyShort,
  nextClean,
  pullNow,
  pullsToday,
  replaceImage,
  rollBack,
  scanAgain,
  setMirror,
  setRegSetting,
  setUpstream,
  sevCount,
  useRegistry,
  usedGb,
  type Layer,
  type RegImage,
  type RegSettings,
  type RegStore,
  type Sev,
  type Upstream,
  type Vuln,
} from './registry217';
import { REGISTRY_WORDS as W, SERVICE_WORDS as S } from './words';

// ---------------------------------------------------------------------------------------------------------------
// Addresses, crumbs, redirects

/** The page's crumb: Setup > Shared services > <service>. */
export function useServiceCrumbs(service: string): void {
  usePageCrumbs([
    { label: S.setup, to: '/pool' },
    { label: 'Shared services', to: SHARED_SERVICES_PATH },
    { label: service },
  ]);
}

/** The old address of a service page (/settings/shared/<service>) opens its page under Setup. */
export function OldSharedRedirect() {
  const { service = '' } = useParams();
  return (
    <Navigate to={service ? `${SHARED_PATH}/${service}` : SHARED_SERVICES_PATH} replace />
  );
}

/** The tab of a page with tabs, kept in `?tab=` so a link and a reload open the same tab. */
export function useTab<T extends string>(tabs: readonly T[]): [T, (id: string) => void] {
  const [q, setQ] = useSearchParams();
  const asked = q.get('tab');
  const first = tabs[0] as T;
  const tab = tabs.find((x) => x === asked) ?? first;
  return [tab, (id: string) => setQ(id === first ? {} : { tab: id }, { replace: true })];
}

// ---------------------------------------------------------------------------------------------------------------
// Image registry

const TABS = ['images', 'mirror', 'retention', 'scans', 'settings'] as const;
type Tab = (typeof TABS)[number];
const TAB_LABEL: Record<Tab, string> = {
  images: W.tabImages,
  mirror: W.tabMirror,
  retention: W.tabRetention,
  scans: W.tabScans,
  settings: W.tabSettings,
};

const STATE_KIND: Record<RegImage['state'], StatusKind> = {
  current: 'ok',
  variant: 'info',
  superseded: 'off',
  staged: 'waiting',
  refused: 'failed',
};
const SEV_KIND: Record<Sev, StatusKind> = {
  critical: 'failed',
  high: 'failed',
  medium: 'waiting',
  low: 'off',
};
const SEVS: readonly Sev[] = ['critical', 'high', 'medium', 'low'];

const gb = (n: number) => `${n.toFixed(1)} GB`;
/** `crsp/custom/luis-mc-moobable/node22` -> `moobable/node22`; `crsp/std/linux-base` -> `linux-base`. */
const shortName = (name: string) =>
  name.replace(/^crsp\/std\//, '').replace(/^crsp\/custom\/[^-]+-[^-]+-/, '');

function scanCell(i: RegImage) {
  if (i.scan === 'failed') return <Status kind="failed" word="scan failed" />;
  if (i.scan === 'pending') return <Status kind="waiting" word="not scanned yet" />;
  if (i.scan === 'running') return <Status kind="running" word="scanning" />;
  const worst = SEVS.find((s) => i.vulns[s] > 0);
  if (!worst || worst === 'low')
    return <Status kind="ok" word={worst ? `${i.vulns.low} low` : 'clean'} />;
  return <Status kind={SEV_KIND[worst]} word={`${i.vulns[worst]} ${worst}`} />;
}

/** What needs the owner first: a failed scan, a critical finding, a budget near full, an update that waits for a yes. */
function needs(
  s: RegStore,
): {
  id: string;
  tone: 'problem' | 'needs-you';
  text: string;
  act?:
    | { label: string; busy: string; on: () => void; busyKey: string }
    | { tab: Tab; label: string };
}[] {
  const out: ReturnType<typeof needs> = [];
  for (const i of s.images.filter((x) => x.scan === 'failed'))
    out.push({
      id: `scan-${i.id}`,
      tone: 'problem',
      text: `Scan failed: ${i.name}:${keyShort(i.tag)}. ${i.scanWhy ?? ''}`,
      act: {
        label: W.scanAgain,
        busy: W.scanning,
        on: () => scanAgain(i.id),
        busyKey: `scan-${i.id}`,
      },
    });
  const crit = s.vulns.filter((v) => v.sev === 'critical');
  if (crit.length)
    out.push({
      id: 'critical',
      tone: 'problem',
      text: `${crit.length} critical: ${crit.map((v) => `${v.pkg} ${v.have} (${v.id})`).join(', ')}. Fixed in ${crit[0]?.fixed ?? ''}.`,
      act: { tab: 'scans', label: 'Open Scans' },
    });
  for (const kind of ['custom', 'standard'] as const) {
    const used = usedGb(s, kind);
    const budget = kind === 'custom' ? s.settings.customBudget : s.settings.stdBudget;
    if (used / budget >= 0.85)
      out.push({
        id: `budget-${kind}`,
        tone: 'needs-you',
        text: `${kind === 'custom' ? 'Custom' : 'Standard'} images: ${gb(used)} of ${budget} GB. Pushes stop at the budget; machines then build locally.`,
        act: { label: W.cleanNow, busy: W.cleaning, on: cleanUpNow, busyKey: 'clean' },
      });
  }
  for (const i of s.images.filter((x) => x.updateBy)) {
    const next = s.images.find((x) => x.id === i.updateBy);
    if (next)
      out.push({
        id: `upd-${i.id}`,
        tone: 'needs-you',
        text: `${repoShort(i.repos[0] ?? i.name)} has a new image ${keyShort(next.tag)} (${next.note ?? 'stack changed'}). Its runners stay on ${keyShort(i.tag)} until you say yes.`,
        act: {
          label: W.replace,
          busy: W.replacing,
          on: () => replaceImage(i.id),
          busyKey: `replace-${i.id}`,
        },
      });
  }
  return out;
}

export function RegistryScreen() {
  useServiceCrumbs(W.title);
  const s = useRegistry();
  const { t } = useSim();
  const [tab, setTab] = useTab(TABS);
  const used = usedGb(s, 'standard') + usedGb(s, 'custom');
  const budget = s.settings.stdBudget + s.settings.customBudget;
  const lead = needs(s);
  const word = s.busy.clean ? W.readOnly : lead.length ? W.needsYou : W.working;
  const pull = pullNow(s, t);
  return (
    <Page>
      <PageHeader title={W.title} />
      <Live
        text={`${word} · ${gb(used)} of ${budget} GB · ${REG_SOFTWARE} · ${REG_ADDRESS} · ${pullsToday(s, t)} pulls today${pull ? ` · pulling ${pull.image.profile} to ${pull.machine}, ${pull.done} of ${pull.of} GB` : ''} (${clock(t)})`}
      />
      {lead.map((n) => (
        <Message
          key={n.id}
          tone={n.tone}
          action={
            n.act && 'tab' in n.act ? (
              <Button
                onPress={() => setTab(n.act && 'tab' in n.act ? n.act.tab : 'images')}
              >
                {n.act.label}
              </Button>
            ) : n.act ? (
              <Button
                kind="primary"
                busy={Boolean(s.busy[n.act.busyKey])}
                busyLabel={n.act.busy}
                disabled={VIEWER}
                reason={S.viewer}
                onPress={n.act.on}
              >
                {n.act.label}
              </Button>
            ) : undefined
          }
        >
          {n.text}
        </Message>
      ))}
      <Tabs
        label={`${W.title} ${S.tabs}`}
        tabs={TABS.map((id) => ({ id, label: TAB_LABEL[id] }))}
        current={tab}
        onChange={setTab}
      />
      {tab === 'images' ? <ImagesTab s={s} t={t} /> : null}
      {tab === 'mirror' ? <MirrorTab s={s} /> : null}
      {tab === 'retention' ? <RetentionTab s={s} /> : null}
      {tab === 'scans' ? <ScansTab s={s} /> : null}
      {tab === 'settings' ? <SettingsTab s={s} /> : null}
    </Page>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// Images

const LAYER_COLS: Column<Layer>[] = [
  { id: 'd', header: W.layer, cell: (l) => <code>{l.digest}</code> },
  { id: 'f', header: W.from, cell: (l) => l.from },
  {
    id: 's',
    header: W.size,
    cell: (l) => (l.mb >= 1000 ? gb(l.mb / 1000) : `${l.mb} MB`),
    sort: (l) => l.mb,
  },
  { id: 'n', header: W.sharedBy, cell: (l) => String(l.shared), sort: (l) => l.shared },
];

function ImageDetail({ i, s }: { i: RegImage; s: RegStore }) {
  const [ask, setAsk] = useState(false);
  const busy = Boolean(s.busy[`delete-${i.id}`]);
  return (
    <RowDetail>
      <FactGrid
        dense
        items={[
          { name: W.image, value: i.name },
          { name: 'Key', value: <code>{i.tag}</code> },
          { name: W.unique, value: gb(i.uniqueGb) },
          { name: 'Profile', value: `${i.profile}, ${i.arch}, ${i.kind}` },
          { name: W.state, value: i.note ? `${i.state}: ${i.note}` : i.state },
          {
            name: 'Repositories',
            value: i.repos.length ? i.repos.map(repoShort).join(', ') : 'none',
          },
          { name: 'Jobs', value: i.jobs.length ? i.jobs.join(', ') : 'none' },
          { name: W.machines, value: String(i.inUse) },
          {
            name: W.sbom,
            value: i.packages
              ? `${i.packages} ${W.packages.toLowerCase()}: ${i.sbomTop.join(', ')}`
              : 'not scanned yet',
          },
          {
            name: 'Vulnerabilities',
            value:
              i.scan === 'done'
                ? SEVS.map((x) => `${i.vulns[x]} ${x}`).join(', ')
                : i.scan === 'failed'
                  ? `scan failed: ${i.scanWhy ?? ''}`
                  : 'not scanned yet',
          },
        ]}
      />
      <Table
        caption={`${W.layers}: ${i.name}`}
        columns={LAYER_COLS}
        rows={i.layers}
        rowKey={(l) => l.digest}
        compact
      />
      <span>
        <Button
          busy={i.scan === 'running'}
          busyLabel={W.scanning}
          disabled={VIEWER}
          reason={S.viewer}
          onPress={() => scanAgain(i.id)}
        >
          {W.scanAgain}
        </Button>{' '}
        <Button
          kind="danger"
          busy={busy}
          busyLabel={W.deleting}
          disabled={VIEWER || i.inUse > 0}
          reason={VIEWER ? S.viewer : W.inUseNo}
          onPress={() => setAsk(true)}
        >
          {W.delete}
        </Button>
      </span>
      {ask ? (
        <Dialog
          title={W.deleteQ}
          onClose={() => setAsk(false)}
          primary={{
            label: W.delete,
            kind: 'danger',
            onPress: () => {
              setAsk(false);
              deleteImage(i.id);
            },
          }}
        >
          <FactGrid
            dense
            items={[
              { name: W.image, value: `${i.name}:${keyShort(i.tag)}` },
              {
                name: 'Repositories',
                value: i.repos.length
                  ? `${i.repos.map(repoShort).join(', ')}: the next job builds it again`
                  : 'none',
              },
              { name: 'Frees', value: `${gb(i.uniqueGb)} at the next cleanup` },
            ]}
          />
        </Dialog>
      ) : null}
    </RowDetail>
  );
}

function ImagesTab({ s, t }: { s: RegStore; t: number }) {
  const cols: Column<RegImage>[] = [
    {
      id: 'name',
      header: W.image,
      grow: 3,
      cell: (i) => shortName(i.name),
      title: (i) => i.name,
      sort: (i) => i.name,
      line: 1,
    },
    {
      id: 'key',
      header: W.tags,
      cell: (i) => <code>{`${keyShort(i.tag)} ${i.arch}`}</code>,
      sort: (i) => i.tag,
      line: 1,
    },
    {
      id: 'state',
      header: W.state,
      cell: (i) => <Status kind={STATE_KIND[i.state]} word={i.state} />,
      sort: (i) => i.state,
      line: 2,
    },
    { id: 'size', header: W.size, cell: (i) => gb(i.gb), sort: (i) => i.gb, line: 2 },
    {
      id: 'last',
      header: W.lastPull,
      cell: (i) => agoWord(i.lastPull, t),
      sort: (i) => i.lastPull ?? 1e9,
      secondary: true,
    },
    {
      id: 'pulls',
      header: W.pulls,
      cell: (i) => String(i.pulls7),
      sort: (i) => i.pulls7,
      secondary: true,
    },
    {
      id: 'used',
      header: W.usedBy,
      grow: 2,
      cell: (i) => (i.repos.length ? i.repos.map(repoShort).join(', ') : '—'),
      secondary: true,
    },
    {
      id: 'scan',
      header: W.scan,
      cell: scanCell,
      sort: (i) => (i.scan === 'failed' ? -1 : -i.vulns.critical * 100 - i.vulns.high),
      line: 2,
    },
  ];
  if (!s.images.length) return <p className="p-empty">{W.noImages}</p>;
  return (
    <Table
      caption={W.tabImages}
      columns={cols}
      rows={s.images}
      rowKey={(i) => i.id}
      fold="lines"
      rowLabel={(i) => `${i.name} ${keyShort(i.tag)}`}
      detail={{ label: W.details, render: (i) => <ImageDetail i={i} s={s} /> }}
      action={{
        label: W.act,
        wide: true,
        name: (i) => `${i.name} ${keyShort(i.tag)}`,
        press: (i) =>
          i.updateBy
            ? {
                label: W.replace,
                onPress: () => replaceImage(i.id),
                busy: Boolean(s.busy[`replace-${i.id}`]),
                busyLabel: W.replacing,
                disabled: VIEWER,
                reason: S.viewer,
              }
            : i.rollbackTo
              ? {
                  label: W.rollBack,
                  onPress: () => rollBack(i.id),
                  busy: Boolean(s.busy[`rollback-${i.id}`]),
                  busyLabel: W.rollingBack,
                  disabled: VIEWER,
                  reason: S.viewer,
                }
              : null,
      }}
    />
  );
}

// ---------------------------------------------------------------------------------------------------------------
// Mirror

function MirrorTab({ s }: { s: RegStore }) {
  const on = s.upstreams.filter((u) => u.on);
  const pulls = on.reduce((n, u) => n + u.pulls7, 0);
  const hit = pulls
    ? Math.round(on.reduce((n, u) => n + u.hit * u.pulls7, 0) / pulls)
    : 0;
  const cols: Column<Upstream>[] = [
    { id: 'h', header: W.upstream, cell: (u) => u.host, sort: (u) => u.host },
    {
      id: 'o',
      header: W.state,
      cell: (u) => (
        <Status
          kind={u.on && s.mirrorOn ? 'ok' : 'off'}
          word={u.on && s.mirrorOn ? 'mirrored' : 'off'}
        />
      ),
    },
    { id: 'c', header: W.cached, cell: (u) => gb(u.gb), sort: (u) => u.gb },
    {
      id: 'r',
      header: W.hitRate,
      cell: (u) => (u.pulls7 ? `${u.hit}%` : '—'),
      sort: (u) => u.hit,
    },
    { id: 'p', header: W.pulls, cell: (u) => String(u.pulls7), sort: (u) => u.pulls7 },
    { id: 's', header: W.saved, cell: (u) => gb(u.savedGb), sort: (u) => u.savedGb },
    {
      id: 'sw',
      header: W.mirrorOn,
      cell: (u) => (
        <Switch
          label={u.host}
          on={u.on}
          busy={Boolean(s.busy[`up-${u.host}`])}
          disabledReason={
            VIEWER ? S.viewer : !s.mirrorOn ? 'The mirror is off.' : undefined
          }
          onChange={(v) => setUpstream(u.host, v)}
        />
      ),
    },
  ];
  return (
    <>
      <FactGrid
        dense
        items={[
          {
            name: W.mirrorOn,
            value: s.mirrorOn ? 'on' : 'off: engines pull from upstream',
          },
          { name: W.hitRate, value: pulls ? `${hit}%` : '—' },
          {
            name: W.cached,
            value: `${gb(s.upstreams.reduce((n, u) => n + u.gb, 0))} of ${s.settings.mirrorBudget} GB`,
          },
          { name: W.saved, value: gb(on.reduce((n, u) => n + u.savedGb, 0)) },
        ]}
      />
      <SettingRows>
        <SettingRow
          name={W.mirrorOn}
          control={
            <Switch
              label={W.mirrorOn}
              on={s.mirrorOn}
              busy={Boolean(s.busy.mirror)}
              disabledReason={VIEWER ? S.viewer : undefined}
              onChange={setMirror}
            />
          }
          scope={W.defaultScope}
          defaultText="on"
          same={s.mirrorOn}
          onUseDefault={() => setMirror(true)}
        />
      </SettingRows>
      <Table
        caption={W.upstream}
        columns={cols}
        rows={s.upstreams}
        rowKey={(u) => u.host}
      />
    </>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// Retention

function NumRow({
  k,
  label,
  unit,
  min,
  max,
  error,
}: {
  k: keyof RegSettings;
  label: string;
  unit: string;
  min: number;
  max: number;
  error?: string | undefined;
}) {
  const s = useRegistry();
  const val = s.settings[k] as number;
  const def = REG_DEFAULTS[k] as number;
  return (
    <SettingRow
      name={label}
      control={
        <NumberField
          label={label}
          value={val}
          unit={unit}
          min={min}
          max={max}
          error={error}
          onChange={(n) => setRegSetting(k, n)}
        />
      }
      scope={W.defaultScope}
      defaultText={`${def} ${unit}`}
      same={val === def}
      onUseDefault={() => setRegSetting(k, def)}
    />
  );
}

function ReadOnlySettings({
  s,
  keys,
}: {
  s: RegStore;
  keys: readonly [keyof RegSettings, string][];
}) {
  return (
    <FactGrid
      dense
      items={keys.map(([k, name]) => ({ name, value: String(s.settings[k]) }))}
    />
  );
}

function RetentionTab({ s }: { s: RegStore }) {
  const plan = nextClean(s);
  const most = FREE_DISK_GB / 2;
  const over =
    s.settings.stdBudget + s.settings.customBudget > most
      ? `${W.tooHigh}: at most ${most} GB.`
      : undefined;
  return (
    <>
      <FactGrid
        dense
        items={[
          {
            name: 'Standard',
            value: `${gb(usedGb(s, 'standard'))} of ${s.settings.stdBudget} GB`,
          },
          {
            name: 'Custom',
            value: `${gb(usedGb(s, 'custom'))} of ${s.settings.customBudget} GB`,
          },
          { name: W.lastClean, value: s.cleaned },
          {
            name: 'Next cleanup',
            value: `${s.settings.cleanupDay} ${s.settings.cleanupTime}`,
          },
        ]}
      />
      {VIEWER ? (
        <ReadOnlySettings
          s={s}
          keys={[
            ['stdBudget', W.budgetStd],
            ['customBudget', W.budgetCustom],
            ['unusedDays', W.unusedDays],
            ['keepOldDays', W.keepOldDays],
            ['variantDays', W.variantDays],
            ['variantUnusedDays', W.variantUnused],
          ]}
        />
      ) : (
        <SettingRows>
          <NumRow
            k="stdBudget"
            label={W.budgetStd}
            unit="GB"
            min={5}
            max={most}
            error={over}
          />
          <NumRow
            k="customBudget"
            label={W.budgetCustom}
            unit="GB"
            min={5}
            max={most}
            error={over}
          />
          <NumRow k="unusedDays" label={W.unusedDays} unit="days" min={1} max={365} />
          <NumRow k="keepOldDays" label={W.keepOldDays} unit="days" min={0} max={90} />
          <NumRow k="variantDays" label={W.variantDays} unit="days" min={1} max={90} />
          <NumRow
            k="variantUnusedDays"
            label={W.variantUnused}
            unit="days"
            min={1}
            max={90}
          />
        </SettingRows>
      )}
      <Pane title={W.alone} count={plan.alone.length}>
        <Table
          caption={W.alone}
          columns={[
            {
              id: 'w',
              header: W.image,
              grow: 3,
              cell: (x: { what: string; gb: number }) => x.what,
            },
            {
              id: 'g',
              header: W.size,
              cell: (x: { what: string; gb: number }) => gb(x.gb),
            },
          ]}
          rows={plan.alone}
          rowKey={(x) => x.what}
          compact
        />
      </Pane>
      <Pane title={W.ask} count={plan.ask.length}>
        {plan.ask.length ? (
          <Table
            caption={W.ask}
            columns={[
              {
                id: 'n',
                header: W.image,
                grow: 3,
                cell: (i: RegImage) => `${i.name}:${keyShort(i.tag)}`,
              },
              {
                id: 'w',
                header: 'Why',
                cell: (i: RegImage) =>
                  i.lastPull === null
                    ? 'never pulled, no repository'
                    : 'no repository uses it',
              },
              { id: 'g', header: W.size, cell: (i: RegImage) => gb(i.uniqueGb) },
            ]}
            rows={plan.ask}
            rowKey={(i) => i.id}
            compact
          />
        ) : (
          <p className="p-empty">Nothing.</p>
        )}
      </Pane>
      <span>
        <Button
          kind="primary"
          busy={Boolean(s.busy.clean)}
          busyLabel={W.cleaning}
          disabled={VIEWER}
          reason={S.viewer}
          onPress={cleanUpNow}
        >
          {W.cleanNow}
        </Button>
      </span>
    </>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// Scans

function ScansTab({ s }: { s: RegStore }) {
  const name = (id: string) => {
    const i = s.images.find((x) => x.id === id);
    return i ? `${shortName(i.name)}:${keyShort(i.tag)}` : id;
  };
  const cols: Column<Vuln>[] = [
    {
      id: 's',
      header: W.severity,
      cell: (v) => <Status kind={SEV_KIND[v.sev]} word={v.sev} />,
      sort: (v) => SEVS.indexOf(v.sev),
      line: 1,
    },
    {
      id: 'i',
      header: W.vuln,
      cell: (v) => <code>{v.id}</code>,
      sort: (v) => v.id,
      line: 1,
    },
    { id: 'p', header: W.pkg, cell: (v) => `${v.pkg} ${v.have}`, line: 2 },
    { id: 'f', header: W.fixed, cell: (v) => v.fixed, line: 2 },
    {
      id: 'm',
      header: W.inImages,
      grow: 3,
      cell: (v) => v.images.map(name).join(', '),
      secondary: true,
    },
  ];
  const failed = s.images.filter((i) => i.scan === 'failed').length;
  const pending = s.images.filter(
    (i) => i.scan === 'pending' || i.scan === 'running',
  ).length;
  return (
    <>
      <FactGrid
        dense
        items={[
          ...SEVS.map((x) => ({ name: x, value: String(sevCount(s, x)) })),
          { name: 'Not scanned yet', value: String(pending) },
          { name: 'Scan failed', value: String(failed) },
          { name: 'Tools', value: SCAN_TOOLS },
        ]}
      />
      {s.vulns.length ? (
        <Table
          caption={W.tabScans}
          columns={cols}
          rows={s.vulns}
          rowKey={(v) => v.id}
          fold="lines"
        />
      ) : (
        <p className="p-empty">{W.noVulns}</p>
      )}
    </>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// Settings

const FOLDERS = ['<data_dir>/registry', '/srv/crsp/registry', 'D:\\crsp\\registry'];
const MIRROR_FOLDERS = [
  '<data_dir>/registry-mirror',
  '/srv/crsp/registry-mirror',
  'D:\\crsp\\registry-mirror',
];
const DAYS = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];
const TIMES = ['00:00', '01:00', '02:00', '03:00', '04:00', '05:00', '22:00', '23:00'];

function ChoiceRow({
  k,
  label,
  choices,
}: {
  k: keyof RegSettings;
  label: string;
  choices: readonly string[];
}) {
  const s = useRegistry();
  const val = String(s.settings[k]);
  const def = String(REG_DEFAULTS[k]);
  return (
    <SettingRow
      name={label}
      control={
        <SelectField
          label={label}
          value={val}
          choices={choices.map((c) => ({ value: c, label: c }))}
          onChange={(x) => setRegSetting(k, x as never)}
        />
      }
      scope={W.defaultScope}
      defaultText={def}
      same={val === def}
      onUseDefault={() => setRegSetting(k, def as never)}
    />
  );
}

function SettingsTab({ s }: { s: RegStore }) {
  return (
    <>
      <FactGrid
        dense
        items={[
          { name: 'Software', value: REG_SOFTWARE },
          { name: 'Address', value: `${REG_ADDRESS}, private network only` },
          { name: 'TLS', value: 'Controller CA, fingerprint pinned; on 5 of 5 machines' },
          {
            name: 'Access',
            value:
              'Machine tokens, 10 min; pull all, push own staging only; people use the console',
          },
          { name: 'Pinning', value: 'Pull by digest; tags never change' },
          { name: 'Telemetry', value: 'none' },
        ]}
      />
      {VIEWER ? (
        <ReadOnlySettings
          s={s}
          keys={[
            ['folder', W.folder],
            ['cleanupDay', W.cleanupDay],
            ['cleanupTime', W.cleanupTime],
            ['mirrorFolder', W.mirrorFolder],
            ['mirrorBudget', W.mirrorBudget],
            ['recheckMin', W.recheck],
          ]}
        />
      ) : (
        <SettingRows>
          <ChoiceRow k="folder" label={W.folder} choices={FOLDERS} />
          <ChoiceRow k="cleanupDay" label={W.cleanupDay} choices={DAYS} />
          <ChoiceRow k="cleanupTime" label={W.cleanupTime} choices={TIMES} />
          <ChoiceRow k="mirrorFolder" label={W.mirrorFolder} choices={MIRROR_FOLDERS} />
          <NumRow
            k="mirrorBudget"
            label={W.mirrorBudget}
            unit="GB"
            min={1}
            max={FREE_DISK_GB / 2}
          />
          <NumRow k="recheckMin" label={W.recheck} unit="min" min={1} max={10080} />
        </SettingRows>
      )}
    </>
  );
}
