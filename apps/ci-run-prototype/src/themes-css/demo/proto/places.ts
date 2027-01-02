// LOOK407 (owner D735 to D745, 16 Dec): the fake controller side of the one Where jobs run tab. Not in the contract yet: the
// console reaches it through an untyped view of the client (as awsApi.ts does).
//   GET /api/v1/places    the rule, the places in order, the money used this month, where jobs go now
//   PUT /api/v1/places    any of: triggers, missing_system, order, places (by id), hosted_labels
// Places: your machines (fixed first, not listed here), GitHub-hosted runners, AWS, other runners by label. The demo world has
// AWS off and GitHub-hosted off, $0 (D788), so every state of the tab shows.
import { MACHINES } from '../../../fleet';
import type { Mock } from '../fixtures';

export type PlaceId = 'hosted' | 'aws' | 'other';
export type System = 'linux' | 'windows' | 'macos';

interface Place {
  id: PlaceId;
  enabled: boolean;
  systems: System[];
  limit_usd: number;
  /** Minutes a month for one repository, and for all together; 0 means no limit. */
  cap_minutes?: number;
  total_cap_minutes?: number;
  spent_usd: number;
  spent_minutes: number;
  /** Other runners by label only. */
  label: string;
  price_usd_per_minute: number;
}

interface State {
  triggers: {
    no_machine: { on: boolean; minutes: number };
    waited: { on: boolean; minutes: number };
  };
  missing_system: 'fail' | 'send';
  order: PlaceId[];
  places: Record<PlaceId, Place>;
  hosted_labels: Record<System, string>;
}

const fresh = (): State => ({
  triggers: { no_machine: { on: true, minutes: 3 }, waited: { on: true, minutes: 10 } },
  missing_system: 'fail',
  order: ['hosted', 'aws', 'other'],
  places: {
    hosted: {
      id: 'hosted',
      enabled: false,
      systems: ['linux', 'windows'],
      limit_usd: 0,
      spent_usd: 0,
      spent_minutes: 0,
      label: '',
      price_usd_per_minute: 0,
    },
    aws: {
      id: 'aws',
      enabled: false,
      systems: ['linux', 'windows'],
      limit_usd: 40,
      cap_minutes: 0,
      total_cap_minutes: 0,
      spent_usd: 0,
      spent_minutes: 0,
      label: '',
      price_usd_per_minute: 0,
    },
    other: {
      id: 'other',
      enabled: false,
      systems: ['linux'],
      limit_usd: 0,
      spent_usd: 0,
      spent_minutes: 0,
      label: '',
      price_usd_per_minute: 0,
    },
  },
  hosted_labels: { linux: '', windows: '', macos: '' },
});

let state: State = fresh();

/** True while a system no pool machine can take is not sent to the places (the pool default). Doctor reads it. */
export const missingSystemFails = (): boolean => state.missing_system === 'fail';

const NAME: Record<PlaceId, string> = {
  hosted: 'GitHub-hosted runners',
  aws: 'AWS',
  other: 'Other runners by label',
};

/** Where jobs go now: the repositories whose jobs are not on your machines, and why. */
function going() {
  const rows: { repo: string; kind: 'sent' | 'fail'; goes_to: string; why: string }[] =
    [];
  const h = state.places.hosted;
  const t = state.triggers;
  if (t.no_machine.on && h.enabled) {
    rows.push({
      repo: 'luis-mc/ci-runners-shared-pool',
      kind: 'sent',
      goes_to: NAME.hosted,
      why: `No Windows machine has been up for ${Math.max(6, t.no_machine.minutes + 3)} min.`,
    });
  }
  if (t.waited.on && h.enabled) {
    rows.push({
      repo: 'luis-mc/lan-link',
      kind: 'sent',
      goes_to: NAME.hosted,
      why: `A Linux job waited ${t.waited.minutes + 2} min while every machine was busy.`,
    });
  }
  const sendsMac = state.missing_system === 'send';
  const macPlace = state.order
    .map((id) => state.places[id])
    .find((p) => p.enabled && p.systems.includes('macos'));
  if (sendsMac && macPlace)
    rows.push({
      repo: 'luis-mc/moobable',
      kind: 'sent',
      goes_to: NAME[macPlace.id],
      why: 'No machine offers macOS, so the jobs go to the places at once.',
    });
  else
    rows.push({
      repo: 'luis-mc/moobable',
      kind: 'fail',
      goes_to: 'Not run, the jobs fail',
      why: sendsMac
        ? 'No machine offers macOS and no place in the list runs macOS.'
        : 'No machine offers macOS, and the pool is set to not send those jobs away. Change it above, or add a Mac machine.',
    });
  return rows;
}

function answer() {
  const slots = MACHINES.reduce((n, m) => n + m.slots, 0);
  return {
    ...state,
    places: state.order.map((id) => ({ ...state.places[id] })),
    machines: { count: MACHINES.length, slots },
    going: going(),
  };
}

type Body<T> = { body?: T };
type Put = {
  triggers?: Partial<State['triggers']>;
  missing_system?: State['missing_system'];
  order?: PlaceId[];
  places?: Partial<Record<PlaceId, Partial<Place>>>;
  hosted_labels?: Partial<State['hosted_labels']>;
};

export function installPlaces(mock: Mock): void {
  mock
    .on('GET', '/api/v1/places', () => answer())
    .on('PUT', '/api/v1/places', (c: Body<Put>) => {
      const b = c.body ?? {};
      if (b.triggers?.no_machine)
        state.triggers.no_machine = { ...b.triggers.no_machine };
      if (b.triggers?.waited) state.triggers.waited = { ...b.triggers.waited };
      if (b.missing_system) state.missing_system = b.missing_system;
      if (b.order) state.order = b.order.filter((id) => id in state.places);
      for (const [id, patch] of Object.entries(b.places ?? {}) as [
        PlaceId,
        Partial<Place>,
      ][]) {
        const p = state.places[id];
        if (!p || !patch) continue;
        const next = { ...p, ...patch, id };
        // The month's spend is the controller's, never the page's.
        next.spent_usd = id === 'aws' ? (next.enabled ? 11.37 : 0) : p.spent_usd;
        state.places[id] = next;
      }
      if (b.hosted_labels)
        state.hosted_labels = {
          ...state.hosted_labels,
          ...b.hosted_labels,
        } as State['hosted_labels'];
      return answer();
    });
}
