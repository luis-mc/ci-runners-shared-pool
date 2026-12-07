// RES22: the Research area. A catalogue of the features of two CI-runner services (code names Phoenix and
// Wolverine) mapped to crsp, the owner's picks for implementation with their status pipeline, and what crsp has
// that the two do not. The research data is `features.json` (written by the research task); the owner's choices
// live in `research-state.json` at the app root, read and written through the dev server (`/__research/state`),
// so the orchestrator can change a status and this page shows it within 10 seconds. Shared parts only.
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useParams,
} from 'react-router-dom';
import {
  ActionBar,
  Button,
  Chips,
  Cluster,
  Disclosure,
  Empty,
  FactGrid,
  LinkButton,
  ListToolbar,
  Message,
  Page,
  PageHeader,
  Pane,
  SearchBar,
  Stack,
  Status,
  SummaryLine,
  Table,
  Tabs,
  Text,
  TextLink,
  type Column,
  type StatusKind,
} from '@crsp/ui';
import raw from './features.json?raw';
import { FilterBar, useQueryFilters } from '../filterbar';

export const RESEARCH_PATH = '/research';
export const CATALOGUE_PATH = '/research/catalogue';
export const CHOSEN_PATH = '/research/chosen';
export const STRENGTHS_PATH = '/research/strengths';
export const SOURCES_PATH = '/research/sources';
const STATE_URL = '/__research/state';
const POLL_MS = 10_000;

type Service = 'phoenix' | 'wolverine';
type Who = 'common' | Service;
type CrspStatus = 'has' | 'partial' | 'missing' | 'na';

interface How {
  how: string;
  sources: string[];
}
interface Shot {
  url: string;
  page: string;
  caption: string;
  service: Service;
}
interface Evidence {
  spec: string;
  requirements: string[];
}
interface Feature {
  id: string;
  name: string;
  area: string;
  who: Who;
  description: string;
  phoenix: How | null;
  wolverine: How | null;
  images: Shot[];
  crsp: { status: CrspStatus; note: string; gap: string; evidence: Evidence[] };
}
interface Strength {
  id: string;
  name: string;
  area: string;
  summary: string;
  evidence: Evidence[];
}
interface PageNote {
  url: string;
  title: string;
  note: string;
}
interface ResearchData {
  generated: string;
  /** False while the research is still being written: the catalogue says so, with the pages read so far. */
  complete: boolean;
  progress: { read: number; total: number };
  areas: string[];
  features: Feature[];
  strengths: Strength[];
  pages: Record<Service, PageNote[]>;
  notDone: string[];
}

const DATA = JSON.parse(raw) as ResearchData;
const BY_ID = new Map(DATA.features.map((f) => [f.id, f]));
const SERVICE: Record<Service, string> = { phoenix: 'Phoenix', wolverine: 'Wolverine' };
const WHO: Record<Who, string> = {
  common: 'Both',
  phoenix: 'Phoenix only',
  wolverine: 'Wolverine only',
};
const CRSP: Record<CrspStatus, { word: string; kind: StatusKind }> = {
  has: { word: 'Has', kind: 'ok' },
  partial: { word: 'Partial', kind: 'waiting' },
  missing: { word: 'Missing', kind: 'failed' },
  na: { word: 'Not applicable', kind: 'off' },
};

/** The pipeline of a chosen feature. The owner's buttons set `chosen`, `prototype-designing`, `approved` and
 * `unchosen`; the orchestrator sets the rest by a POST to the state address. */
const PIPELINE = [
  { id: 'chosen', label: 'Chosen', kind: 'waiting' },
  { id: 'prototype-designing', label: 'Prototype being designed', kind: 'running' },
  { id: 'prototype-ready', label: 'Prototype ready', kind: 'info' },
  { id: 'approved', label: 'Approved for implementation', kind: 'waiting' },
  { id: 'in-implementation', label: 'In implementation', kind: 'running' },
  { id: 'built', label: 'Built', kind: 'ok' },
  { id: 'live', label: 'Live', kind: 'ok' },
] as const satisfies readonly { id: string; label: string; kind: StatusKind }[];
type StepId = (typeof PIPELINE)[number]['id'];
const STEP = new Map<string, (typeof PIPELINE)[number]>(PIPELINE.map((p) => [p.id, p]));

interface FeatureState {
  status: string;
  history: { status: string; at: string; by: string }[];
  task: string | null;
  prototypePath: string | null;
}
interface StateFile {
  features: Record<string, FeatureState>;
}

/** The state file: read on load, again every 10 s, and after each change the page makes. */
function useResearchState() {
  const [state, setState] = useState<StateFile | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const r = await fetch(STATE_URL, { cache: 'no-store' });
      if (!r.ok) throw new Error(`The state address answered ${r.status}.`);
      setState((await r.json()) as StateFile);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, []);

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => void load(), POLL_MS);
    return () => window.clearInterval(timer);
  }, [load]);

  /** Sets one status on many features in one write. `what` names the button that is busy. */
  const setStatus = useCallback(
    async (ids: readonly string[], status: string, what: string) => {
      if (ids.length === 0) return;
      setBusy(what);
      try {
        const r = await fetch(STATE_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            by: 'owner',
            features: Object.fromEntries(ids.map((id) => [id, { status }])),
          }),
        });
        const body = (await r.json()) as StateFile & { error?: string };
        if (!r.ok)
          throw new Error(body.error ?? `The state address answered ${r.status}.`);
        setState(body);
        setError(null);
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      } finally {
        setBusy(null);
      }
    },
    [],
  );

  return { state, error, busy, setStatus };
}

/** The pipeline step of a feature, or null when it is not chosen. */
function stepOf(state: StateFile | null, id: string): (typeof PIPELINE)[number] | null {
  const s = state?.features[id]?.status;
  return s ? (STEP.get(s) ?? null) : null;
}

function StateError({ error }: { error: string | null }) {
  if (!error) return null;
  return (
    <Message tone="problem">
      The choices file could not be read or saved: {error} The catalogue still shows;
      choices need the prototype's own dev server.
    </Message>
  );
}

/** Shown while the research data is not complete: what is there so far, and how far the reading is. */
function Running() {
  if (DATA.complete) return null;
  return (
    <Message tone="note" dismissible={false}>
      The research is still running: {DATA.progress.read} of {DATA.progress.total} pages
      read, {DATA.features.length} features so far. This page fills in as the data is
      written.
    </Message>
  );
}

/** Code names only in what a person reads; the address itself stays. */
const coded = (text: string) =>
  text.replace(/avrea/gi, 'phoenix').replace(/runs-?on/gi, 'wolverine');

function linkWords(url: string, service?: Service): string {
  try {
    const u = new URL(url);
    const own =
      u.hostname === 'docs.avrea.com'
        ? 'phoenix'
        : u.hostname === 'runs-on.com'
          ? 'wolverine'
          : null;
    const s = service ?? own;
    const path = coded(u.pathname === '/' ? '/' : u.pathname.replace(/\/$/, ''));
    return own && s ? `${SERVICE[s]}: ${path}` : coded(`${u.hostname}${path}`);
  } catch {
    return 'Source';
  }
}

/** A link to a page on another site, in a new tab. Its words use the code names. */
function Ext({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a className="ds-link" href={href} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  );
}

function YesNo({ yes }: { yes: boolean }) {
  return <Status kind={yes ? 'ok' : 'off'} word={yes ? 'Yes' : 'No'} />;
}

function EvidenceLine({ evidence }: { evidence: readonly Evidence[] }) {
  if (evidence.length === 0) return <>No spec covers it.</>;
  return (
    <>
      {evidence
        .map(
          (e) =>
            `${e.spec}${e.requirements.length ? ` (${e.requirements.join(', ')})` : ''}`,
        )
        .join('; ')}
    </>
  );
}

/** The first sentence of a text: the table shows it, the feature page shows all of it. */
const firstSentence = (text: string) => /^.*?[.:](?=\s|$)/.exec(text)?.[0] ?? text;

const when = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });

function count<T extends string>(items: readonly T[]): Map<T, number> {
  const m = new Map<T, number>();
  for (const i of items) m.set(i, (m.get(i) ?? 0) + 1);
  return m;
}

// ---------------------------------------------------------------------------------------------------- Catalogue

export function CatalogueScreen() {
  const { state, error, busy, setStatus } = useResearchState();
  const [fv, setFv] = useQueryFilters(['q', 'area', 'who', 'crsp']);
  const query = fv.q ?? '';
  const area = fv.area ?? '';
  const who = (fv.who ?? '') as Who | '';
  const crsp = (fv.crsp ?? '') as CrspStatus | '';
  const setQuery = (v: string) => setFv('q', v);
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());

  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const matches = (f: Feature, skip?: 'area' | 'who' | 'crsp') =>
    (skip === 'area' || !area || f.area === area) &&
    (skip === 'who' || !who || f.who === who) &&
    (skip === 'crsp' || !crsp || f.crsp.status === crsp) &&
    words.every((w) =>
      `${f.name} ${f.area} ${f.description} ${f.crsp.gap} ${f.crsp.note}`
        .toLowerCase()
        .includes(w),
    );
  const shown = DATA.features.filter((f) => matches(f));
  const areaCount = count(
    DATA.features.filter((f) => matches(f, 'area')).map((f) => f.area),
  );
  const whoCount = count(
    DATA.features.filter((f) => matches(f, 'who')).map((f) => f.who),
  );
  const crspCount = count(
    DATA.features.filter((f) => matches(f, 'crsp')).map((f) => f.crsp.status),
  );

  const isChosen = (id: string) => stepOf(state, id) !== null;
  const pick = (ids: readonly string[]) => setPicked((p) => new Set([...p, ...ids]));
  const toChoose = [...picked].filter((id) => BY_ID.has(id) && !isChosen(id));
  const missingShown = shown.filter(
    (f) => f.crsp.status === 'missing' && !isChosen(f.id),
  );
  const partialShown = shown.filter(
    (f) => f.crsp.status === 'partial' && !isChosen(f.id),
  );

  const all = DATA.features;
  const n = (test: (f: Feature) => boolean) => all.filter(test).length;

  const columns: Column<Feature>[] = [
    {
      id: 'name',
      header: 'Feature',
      cell: (f) => <TextLink to={`${CATALOGUE_PATH}/${f.id}`}>{f.name}</TextLink>,
      sort: (f) => f.name.toLowerCase(),
    },
    { id: 'area', header: 'Area', cell: (f) => f.area, sort: (f) => f.area },
    {
      id: 'phoenix',
      header: 'Phoenix',
      cell: (f) => <YesNo yes={f.phoenix !== null} />,
      sort: (f) => (f.phoenix ? 0 : 1),
    },
    {
      id: 'wolverine',
      header: 'Wolverine',
      cell: (f) => <YesNo yes={f.wolverine !== null} />,
      sort: (f) => (f.wolverine ? 0 : 1),
    },
    {
      id: 'crsp',
      header: 'crsp',
      cell: (f) => (
        <Status kind={CRSP[f.crsp.status].kind} word={CRSP[f.crsp.status].word} />
      ),
      sort: (f) => ['missing', 'partial', 'has', 'na'].indexOf(f.crsp.status),
    },
    {
      id: 'gap',
      header: 'Gap',
      cell: (f) => firstSentence(f.crsp.gap),
      title: (f) => f.crsp.gap,
      secondary: true,
    },
    {
      id: 'chosen',
      header: 'Chosen',
      cell: (f) => {
        const step = stepOf(state, f.id);
        return step ? <Status kind={step.kind} word={step.label} /> : '';
      },
      sort: (f) => {
        const step = stepOf(state, f.id);
        return step ? PIPELINE.indexOf(step) : 99;
      },
    },
  ];

  interface AreaRow {
    area: string;
    features: Feature[];
  }
  const areaRows: AreaRow[] = DATA.areas.map((a) => ({
    area: a,
    features: all.filter((f) => f.area === a),
  }));
  const open = (rows: Feature[], s: CrspStatus) =>
    rows.filter((f) => f.crsp.status === s && !isChosen(f.id));
  const areaColumns: Column<AreaRow>[] = [
    { id: 'area', header: 'Area', cell: (r) => r.area },
    { id: 'all', header: 'Features', cell: (r) => r.features.length },
    {
      id: 'has',
      header: 'Has',
      cell: (r) => r.features.filter((f) => f.crsp.status === 'has').length,
    },
    {
      id: 'partial',
      header: 'Partial',
      cell: (r) => r.features.filter((f) => f.crsp.status === 'partial').length,
    },
    {
      id: 'missing',
      header: 'Missing',
      cell: (r) => r.features.filter((f) => f.crsp.status === 'missing').length,
    },
    {
      id: 'pick',
      header: 'Pick',
      cell: (r) => (
        <Cluster gap="tight">
          <Button
            disabled={open(r.features, 'missing').length === 0}
            onPress={() => pick(open(r.features, 'missing').map((f) => f.id))}
          >
            {`Pick all Missing (${open(r.features, 'missing').length})`}
          </Button>
          <Button
            disabled={open(r.features, 'partial').length === 0}
            onPress={() => pick(open(r.features, 'partial').map((f) => f.id))}
          >
            {`Pick all Partial (${open(r.features, 'partial').length})`}
          </Button>
        </Cluster>
      ),
    },
  ];

  return (
    <Page>
      <PageHeader
        title="Feature catalogue"
        lead="Every feature of Phoenix and Wolverine, and whether crsp has it. Pick features and choose them for implementation."
        hint={`${picked.size} picked`}
      />
      <ActionBar
        primary={
          <Button
            kind="primary"
            disabled={toChoose.length === 0}
            reason="Pick one or more features first."
            reasonQuiet
            busy={busy === 'choose'}
            busyLabel="Choosing"
            onPress={() => {
              void setStatus(toChoose, 'chosen', 'choose').then(() =>
                setPicked(new Set()),
              );
            }}
          >
            {toChoose.length > 0
              ? `Choose for implementation (${toChoose.length})`
              : 'Choose for implementation'}
          </Button>
        }
      />
      <StateError error={error} />
      <Running />
      <SummaryLine
        total={[
          { count: all.length, word: 'feature', plural: 'features' },
          { count: n((f) => f.who === 'common'), word: 'in both' },
          { count: n((f) => f.who === 'phoenix'), word: 'Phoenix only' },
          { count: n((f) => f.who === 'wolverine'), word: 'Wolverine only' },
        ]}
        states={[
          { count: n((f) => f.crsp.status === 'has'), word: 'crsp has' },
          {
            count: n((f) => f.crsp.status === 'partial'),
            word: 'partial',
            tone: 'warning',
          },
          {
            count: n((f) => f.crsp.status === 'missing'),
            word: 'missing',
            tone: 'danger',
          },
          { count: n((f) => f.crsp.status === 'na'), word: 'not applicable' },
        ]}
      />
      <FilterBar
        label="Features"
        search={{
          value: query,
          onChange: setQuery,
          label: 'Search features',
          placeholder: 'Search a feature, an area or a gap',
        }}
        filters={[
          {
            id: 'who',
            label: 'Who has it',
            kind: 'chips',
            allLabel: 'All',
            value: who,
            options: (['common', 'phoenix', 'wolverine'] as const).map((w) => ({
              value: w,
              label: WHO[w],
              count: whoCount.get(w) ?? 0,
            })),
          },
          {
            id: 'crsp',
            label: 'crsp',
            allLabel: 'Any crsp status',
            value: crsp,
            options: (['has', 'partial', 'missing', 'na'] as const).map((st) => ({
              value: st,
              label: CRSP[st].word,
              count: crspCount.get(st) ?? 0,
            })),
          },
          {
            id: 'area',
            label: 'Area',
            allLabel: 'Every area',
            value: area,
            options: DATA.areas.map((a) => ({
              value: a,
              label: a,
              count: areaCount.get(a) ?? 0,
            })),
          },
        ]}
        onChange={setFv}
      />
      <Pane title="Features" count={shown.length}>
        <ListToolbar
          label="Features"
          selection={
            <Cluster gap="tight">
              <Button
                disabled={shown.length === 0}
                onPress={() =>
                  pick(shown.filter((f) => !isChosen(f.id)).map((f) => f.id))
                }
              >
                {`Pick all shown (${shown.filter((f) => !isChosen(f.id)).length})`}
              </Button>
              <Button
                disabled={missingShown.length === 0}
                onPress={() => pick(missingShown.map((f) => f.id))}
              >
                {area
                  ? `Pick all Missing in ${area} (${missingShown.length})`
                  : `Pick all Missing shown (${missingShown.length})`}
              </Button>
              <Button
                disabled={partialShown.length === 0}
                onPress={() => pick(partialShown.map((f) => f.id))}
              >
                {area
                  ? `Pick all Partial in ${area} (${partialShown.length})`
                  : `Pick all Partial shown (${partialShown.length})`}
              </Button>
              <Button disabled={picked.size === 0} onPress={() => setPicked(new Set())}>
                Clear picks
              </Button>
            </Cluster>
          }
          count={`${picked.size} picked, ${toChoose.length} to choose`}
        />
        {shown.length === 0 ? (
          <Empty title="No feature matches the search and the filters." />
        ) : (
          <Table
            caption="Features of Phoenix and Wolverine, with the crsp status"
            columns={columns}
            rows={shown}
            rowKey={(f) => f.id}
            selected={picked}
            onToggle={(id) =>
              setPicked((p) => {
                const next = new Set(p);
                if (!next.delete(id)) next.add(id);
                return next;
              })
            }
            toggleLabel={(f) => `Pick ${f.name}`}
            rowLabel={(f) => f.name}
          />
        )}
      </Pane>
      <Disclosure summary="Pick by area">
        <Table
          caption="Areas, with a button that picks every Missing or Partial feature of the area"
          columns={areaColumns}
          rows={areaRows}
          rowKey={(r) => r.area}
        />
      </Disclosure>
    </Page>
  );
}

// ------------------------------------------------------------------------------------------------ Feature page

function Shots({ images }: { images: readonly Shot[] }) {
  const [failed, setFailed] = useState<ReadonlySet<string>>(new Set());
  if (images.length === 0)
    return <Text tone="muted">No public screenshot of this feature was found.</Text>;
  return (
    <div className="rs-shots">
      {images.map((s) => (
        <figure className="rs-shot" key={s.url}>
          {failed.has(s.url) ? (
            <Text tone="muted">
              The picture did not load from its site. Open the source page to see it.
            </Text>
          ) : (
            <a href={s.url} target="_blank" rel="noopener noreferrer">
              <img
                src={s.url}
                alt={coded(s.caption)}
                loading="lazy"
                referrerPolicy="no-referrer"
                onError={() => setFailed((f) => new Set([...f, s.url]))}
              />
            </a>
          )}
          <figcaption>
            {SERVICE[s.service]}: {coded(s.caption)} <Ext href={s.page}>Source page</Ext>
          </figcaption>
        </figure>
      ))}
    </div>
  );
}

function HowPane({ service, how }: { service: Service; how: How | null }) {
  return (
    <Pane title={`How ${SERVICE[service]} does it`}>
      {how ? (
        <Stack gap="tight">
          <ul className="ds-list" aria-label={`How ${SERVICE[service]} does it`}>
            {how.how.split('\n').map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          <Text tone="muted">Sources</Text>
          <ul className="ds-list" aria-label={`${SERVICE[service]} sources`}>
            {how.sources.map((u) => (
              <li key={u}>
                <Ext href={u}>{linkWords(u, service)}</Ext>
              </li>
            ))}
          </ul>
        </Stack>
      ) : (
        <Text tone="muted">{SERVICE[service]} does not have this feature.</Text>
      )}
    </Pane>
  );
}

export function FeatureScreen() {
  const { id = '' } = useParams();
  const { state, error, busy, setStatus } = useResearchState();
  const f = BY_ID.get(id);
  if (!f)
    return (
      <Page>
        <Empty
          pageTitle="Feature not found"
          title="The catalogue has no feature with this address."
          action={<LinkButton to={CATALOGUE_PATH}>Open the catalogue</LinkButton>}
        />
      </Page>
    );
  const step = stepOf(state, f.id);
  const own = state?.features[f.id];
  const index = DATA.features.indexOf(f);
  const prev = DATA.features[index - 1];
  const next = DATA.features[index + 1];
  return (
    <Page>
      <PageHeader
        title={f.name}
        lead={f.description}
        hint={step ? step.label : 'Not chosen'}
      />
      <ActionBar
        primary={
          step ? (
            <LinkButton to={CHOSEN_PATH}>Open Chosen for implementation</LinkButton>
          ) : (
            <Button
              kind="primary"
              busy={busy === 'choose'}
              busyLabel="Choosing"
              onPress={() => void setStatus([f.id], 'chosen', 'choose')}
            >
              Choose for implementation
            </Button>
          )
        }
      />
      <StateError error={error} />
      <FactGrid
        dense
        items={[
          { name: 'Area', value: f.area },
          { name: 'Who has it', value: WHO[f.who] },
          {
            name: 'crsp',
            value: (
              <Status kind={CRSP[f.crsp.status].kind} word={CRSP[f.crsp.status].word} />
            ),
          },
          {
            name: 'Chosen',
            value: step ? <Status kind={step.kind} word={step.label} /> : 'Not chosen',
          },
          { name: 'Task', value: own?.task ?? 'None yet' },
        ]}
      />
      <Pane title="crsp">
        <FactGrid
          items={[
            { name: 'What crsp does today', value: f.crsp.note },
            { name: 'Gap', value: f.crsp.gap },
            {
              name: 'Evidence (spec, requirement)',
              value: <EvidenceLine evidence={f.crsp.evidence} />,
            },
          ]}
        />
      </Pane>
      <div className="rs-two">
        <HowPane service="phoenix" how={f.phoenix} />
        <HowPane service="wolverine" how={f.wolverine} />
      </div>
      <Pane title="Screenshots" count={f.images.length}>
        <Shots images={f.images} />
      </Pane>
      <Cluster>
        <LinkButton to={CATALOGUE_PATH}>Back to the catalogue</LinkButton>
        {prev ? (
          <LinkButton to={`${CATALOGUE_PATH}/${prev.id}`}>Previous feature</LinkButton>
        ) : null}
        {next ? (
          <LinkButton to={`${CATALOGUE_PATH}/${next.id}`}>Next feature</LinkButton>
        ) : null}
      </Cluster>
    </Page>
  );
}

// ----------------------------------------------------------------------------------- Chosen for implementation

interface ChosenRow {
  feature: Feature;
  own: FeatureState;
  step: (typeof PIPELINE)[number];
}

export function ChosenScreen() {
  const { state, error, busy, setStatus } = useResearchState();
  const [filter, setFilter] = useState<StepId | ''>('');
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());

  const rows = useMemo(() => {
    const out: ChosenRow[] = [];
    for (const [id, own] of Object.entries(state?.features ?? {})) {
      const feature = BY_ID.get(id);
      const step = STEP.get(own.status);
      if (feature && step) out.push({ feature, own, step });
    }
    return out.sort(
      (a, b) =>
        PIPELINE.indexOf(a.step) - PIPELINE.indexOf(b.step) ||
        a.feature.name.localeCompare(b.feature.name),
    );
  }, [state]);
  const counts = count(rows.map((r) => r.step.id));
  const shown = filter ? rows.filter((r) => r.step.id === filter) : rows;
  const sel = rows.filter((r) => picked.has(r.feature.id));
  const ids = (step: StepId) =>
    sel.filter((r) => r.step.id === step).map((r) => r.feature.id);
  const done = (p: Promise<void>) => void p.then(() => setPicked(new Set()));

  const columns: Column<ChosenRow>[] = [
    {
      id: 'name',
      header: 'Feature',
      cell: (r) => (
        <TextLink to={`${CATALOGUE_PATH}/${r.feature.id}`}>{r.feature.name}</TextLink>
      ),
      sort: (r) => r.feature.name.toLowerCase(),
    },
    {
      id: 'area',
      header: 'Area',
      cell: (r) => r.feature.area,
      sort: (r) => r.feature.area,
    },
    {
      id: 'crsp',
      header: 'crsp',
      cell: (r) => (
        <Status
          kind={CRSP[r.feature.crsp.status].kind}
          word={CRSP[r.feature.crsp.status].word}
        />
      ),
    },
    {
      id: 'status',
      header: 'Status',
      cell: (r) => <Status kind={r.step.kind} word={r.step.label} />,
      sort: (r) => PIPELINE.indexOf(r.step),
    },
    {
      id: 'changed',
      header: 'Changed',
      cell: (r) => {
        const last = r.own.history[r.own.history.length - 1];
        return last ? `${when(last.at)} by ${last.by}` : '';
      },
      sort: (r) => r.own.history[r.own.history.length - 1]?.at ?? '',
    },
    { id: 'task', header: 'Task', cell: (r) => r.own.task ?? '' },
    {
      id: 'prototype',
      header: 'Prototype',
      cell: (r) => {
        const p = r.own.prototypePath;
        if (!p) return '';
        return p.startsWith('/') ? (
          <TextLink to={p}>Open the prototype</TextLink>
        ) : (
          <Ext href={p}>Open the prototype</Ext>
        );
      },
    },
    {
      id: 'next',
      header: 'Next step',
      cell: (r) => {
        const id = r.feature.id;
        return (
          <Cluster gap="tight">
            {r.step.id === 'chosen' ? (
              <Button
                busy={busy === `send:${id}`}
                busyLabel="Sending"
                onPress={() => void setStatus([id], 'prototype-designing', `send:${id}`)}
              >
                Send to prototype
              </Button>
            ) : null}
            {r.step.id === 'prototype-ready' ? (
              <Button
                busy={busy === `approve:${id}`}
                busyLabel="Approving"
                onPress={() => void setStatus([id], 'approved', `approve:${id}`)}
              >
                Approve prototype
              </Button>
            ) : null}
            <Button
              busy={busy === `unchoose:${id}`}
              busyLabel="Removing"
              onPress={() => void setStatus([id], 'unchosen', `unchoose:${id}`)}
            >
              Unchoose
            </Button>
          </Cluster>
        );
      },
    },
  ];

  return (
    <Page>
      <PageHeader
        title="Chosen for implementation"
        lead="The features picked from the catalogue, and where each one is on the way to Live."
        action={<LinkButton to={CATALOGUE_PATH}>Open the catalogue</LinkButton>}
      />
      <StateError error={error} />
      <Pane title="Status" count={rows.length}>
        <Chips
          label="Status"
          allLabel={`All ${rows.length}`}
          value={filter}
          onChange={setFilter}
          options={PIPELINE.map((p) => ({
            value: p.id,
            label: p.label,
            count: counts.get(p.id) ?? 0,
          }))}
        />
        <Text tone="muted">
          Your buttons: Send to prototype (Chosen to Prototype being designed), Approve
          prototype (Prototype ready to Approved for implementation) and Unchoose. The
          orchestrator sets Prototype ready, In implementation, Built and Live, and adds
          the task and the prototype link. This page reads the file again every 10
          seconds.
        </Text>
      </Pane>
      {state && rows.length === 0 ? (
        <Empty
          title="No feature is chosen yet. Pick features in the catalogue and press Choose for implementation."
          action={<LinkButton to={CATALOGUE_PATH}>Open the catalogue</LinkButton>}
        />
      ) : (
        <Pane title="Chosen features" count={shown.length}>
          <ListToolbar
            label="Chosen features"
            selection={
              <Cluster gap="tight">
                <Button
                  disabled={shown.length === 0}
                  onPress={() => setPicked(new Set(shown.map((r) => r.feature.id)))}
                >
                  {`Pick all shown (${shown.length})`}
                </Button>
                <Button disabled={picked.size === 0} onPress={() => setPicked(new Set())}>
                  Clear picks
                </Button>
                <Button
                  disabled={ids('prototype-ready').length === 0}
                  busy={busy === 'approve'}
                  busyLabel="Approving"
                  onPress={() =>
                    done(setStatus(ids('prototype-ready'), 'approved', 'approve'))
                  }
                >
                  {`Approve prototype (${ids('prototype-ready').length})`}
                </Button>
                <Button
                  disabled={sel.length === 0}
                  busy={busy === 'unchoose'}
                  busyLabel="Removing"
                  onPress={() =>
                    done(
                      setStatus(
                        sel.map((r) => r.feature.id),
                        'unchosen',
                        'unchoose',
                      ),
                    )
                  }
                >
                  {`Unchoose (${sel.length})`}
                </Button>
              </Cluster>
            }
            count={`${sel.length} picked`}
          />
          <Table
            caption="Chosen features with their status, who changed it and when"
            columns={columns}
            rows={shown}
            rowKey={(r) => r.feature.id}
            selected={picked}
            onToggle={(id) =>
              setPicked((p) => {
                const next = new Set(p);
                if (!next.delete(id)) next.add(id);
                return next;
              })
            }
            toggleLabel={(r) => `Pick ${r.feature.name}`}
            rowLabel={(r) => r.feature.name}
            detail={{
              label: 'History',
              render: (r) => (
                <ul className="ds-list" aria-label={`History of ${r.feature.name}`}>
                  {r.own.history.map((h) => (
                    <li key={`${h.at}${h.status}`}>
                      {when(h.at)}: {STEP.get(h.status)?.label ?? 'Unchosen'}, by {h.by}
                    </li>
                  ))}
                </ul>
              ),
            }}
          />
          <ActionBar
            primary={
              <Button
                kind="primary"
                disabled={ids('chosen').length === 0}
                busy={busy === 'send'}
                busyLabel="Sending"
                onPress={() =>
                  done(setStatus(ids('chosen'), 'prototype-designing', 'send'))
                }
              >
                {`Send to prototype (${ids('chosen').length})`}
              </Button>
            }
          />
        </Pane>
      )}
    </Page>
  );
}

// ------------------------------------------------------------------------------------------------ Our strengths

export function StrengthsScreen() {
  const [query, setQuery] = useState('');
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = DATA.strengths.filter((s) =>
    words.every((w) => `${s.name} ${s.area} ${s.summary}`.toLowerCase().includes(w)),
  );
  const columns: Column<Strength>[] = [
    {
      id: 'name',
      header: 'crsp feature',
      cell: (s) => s.name,
      sort: (s) => s.name.toLowerCase(),
    },
    { id: 'area', header: 'Area', cell: (s) => s.area, sort: (s) => s.area },
    {
      id: 'what',
      header: 'What it does',
      cell: (s) => s.summary,
      long: (s) => ({ full: s.summary }),
    },
    {
      id: 'evidence',
      header: 'Spec, requirement',
      cell: (s) => <EvidenceLine evidence={s.evidence} />,
      secondary: true,
    },
  ];
  return (
    <Page>
      <PageHeader
        title="Our strengths"
        lead="What crsp has that neither Phoenix nor Wolverine documents."
      />
      <Pane title="crsp only" count={shown.length}>
        <ListToolbar
          label="Strengths"
          search={
            <SearchBar value={query} onChange={setQuery} label="Search strengths" />
          }
        />
        {shown.length === 0 ? (
          <Empty title="No strength matches the search." />
        ) : (
          <Table
            caption="crsp features the two services do not have"
            columns={columns}
            rows={shown}
            rowKey={(s) => s.id}
            expandLabel="Full text"
            rowLabel={(s) => s.name}
          />
        )}
      </Pane>
    </Page>
  );
}

// ------------------------------------------------------------------------------------------------------ Sources

export function SourcesScreen() {
  const navigate = useNavigate();
  const [service, setService] = useState<Service | ''>('');
  const rows = (['phoenix', 'wolverine'] as const)
    .filter((s) => !service || s === service)
    .flatMap((s) => DATA.pages[s].map((p) => ({ ...p, service: s })));
  const used = useMemo(() => {
    const m = new Map<string, Feature[]>();
    for (const f of DATA.features)
      for (const u of [...(f.phoenix?.sources ?? []), ...(f.wolverine?.sources ?? [])])
        m.set(u, [...(m.get(u) ?? []), f]);
    return m;
  }, []);
  type Row = (typeof rows)[number];
  const columns: Column<Row>[] = [
    {
      id: 'service',
      header: 'Service',
      cell: (p) => SERVICE[p.service],
      sort: (p) => p.service,
    },
    {
      id: 'page',
      header: 'Page',
      cell: (p) => <Ext href={p.url}>{linkWords(p.url, p.service)}</Ext>,
      sort: (p) => p.url,
    },
    {
      id: 'note',
      header: 'What it covers',
      cell: (p) => coded(p.note),
      long: (p) => ({ full: coded(p.note) }),
    },
    {
      id: 'features',
      header: 'Features from it',
      cell: (p) => used.get(p.url)?.length ?? 0,
      sort: (p) => used.get(p.url)?.length ?? 0,
    },
  ];
  return (
    <Page>
      <PageHeader
        title="Pages read"
        lead={`The documentation pages behind the catalogue, read on ${DATA.generated}. Links open the real page so a claim can be checked.`}
        action={
          <Button onPress={() => void navigate(CATALOGUE_PATH)}>
            Open the catalogue
          </Button>
        }
      />
      {DATA.notDone.length > 0 ? (
        <Pane title="Not done" count={DATA.notDone.length}>
          <ul className="ds-list" aria-label="Not done">
            {DATA.notDone.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </Pane>
      ) : null}
      <Pane title="Pages" count={rows.length}>
        <Chips
          label="Service"
          allLabel="Both"
          value={service}
          onChange={setService}
          options={(['phoenix', 'wolverine'] as const).map((s) => ({
            value: s,
            label: SERVICE[s],
            count: DATA.pages[s].length,
          }))}
        />
        <Table
          caption="Documentation pages read, with a note per page"
          columns={columns}
          rows={rows}
          rowKey={(p) => p.url}
          expandLabel="Full note"
          rowLabel={(p) => linkWords(p.url, p.service)}
        />
      </Pane>
    </Page>
  );
}

// -------------------------------------------------------------------------------------------- The Research area

const SECTIONS = [
  { id: CATALOGUE_PATH, label: 'Catalogue' },
  { id: CHOSEN_PATH, label: 'Chosen for implementation' },
  { id: STRENGTHS_PATH, label: 'Our strengths' },
  { id: SOURCES_PATH, label: 'Pages read' },
] as const;

/** The Research area of the Review app: its own header and sections, outside the crsp console frame. */
export function ResearchShell() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const current =
    SECTIONS.find((s) => pathname === s.id || pathname.startsWith(`${s.id}/`))?.id ??
    CATALOGUE_PATH;
  return (
    <div className="rs-shell">
      <header className="rs-shell__head">
        <p className="rs-shell__title">Research: Phoenix and Wolverine vs crsp</p>
        <p className="rs-shell__lead">
          {DATA.features.length} features from{' '}
          {DATA.pages.phoenix.length + DATA.pages.wolverine.length} documentation pages,
          read on {DATA.generated}.
        </p>
      </header>
      <Tabs
        label="Research sections"
        tabs={SECTIONS}
        current={current}
        onChange={(id) => void navigate(id)}
      />
      <main className="rs-shell__body">
        <Routes>
          <Route
            path={RESEARCH_PATH}
            element={<Navigate to={CATALOGUE_PATH} replace />}
          />
          <Route path={CATALOGUE_PATH} element={<CatalogueScreen />} />
          <Route path={`${CATALOGUE_PATH}/:id`} element={<FeatureScreen />} />
          <Route path={CHOSEN_PATH} element={<ChosenScreen />} />
          <Route path={STRENGTHS_PATH} element={<StrengthsScreen />} />
          <Route path={SOURCES_PATH} element={<SourcesScreen />} />
          <Route path="*" element={<Navigate to={CATALOGUE_PATH} replace />} />
        </Routes>
      </main>
    </div>
  );
}
