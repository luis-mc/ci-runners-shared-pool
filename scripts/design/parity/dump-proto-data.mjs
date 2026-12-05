// LOOK128: dumps the deterministic data of the review prototype (pinned LOOK145-prototype-review@073bf500, owner Q-X1) to
// e2e/tests/web-console/proto-data-r2.json, so the console mocks answer the same pool, settings, audit log, Doctor
// problems and Analytics series the prototype draws. The prototype is not changed: a Vite plugin appends the exports
// this needs to its store, Doctor and Analytics modules while they load.
//   node scripts/design/parity/dump-proto-data.mjs <prototype worktree> [out.json]
// then `pnpm exec prettier --write` on the output (the repository gate checks formatting).
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = resolve(process.argv[2] ?? '');
const out = resolve(process.argv[3] ?? 'e2e/tests/web-console/proto-data-r2.json');
const src = join(root, 'apps/ci-run-prototype/src');
const require = createRequire(join(root, 'apps/ci-run-prototype/package.json'));
const { createServer } = await import(pathToFileURL(require.resolve('vite')).href);

// The code the prototype reads from the browser at load time.
globalThis.window = {
  location: { search: '', pathname: '/', href: 'http://localhost/' },
  matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
  sessionStorage: { getItem: () => null, setItem() {} },
  setTimeout,
  clearTimeout,
  setInterval,
  clearInterval,
  addEventListener() {},
  removeEventListener() {},
};
Object.defineProperty(globalThis, 'navigator', {
  value: { userAgent: 'node' },
  configurable: true,
});

const EXTRA = {
  'store.ts': 'export const __audit = INITIAL_AUDIT; export const __state = () => state;',
  'doctor6.tsx': 'export { problemsAt as __problemsAt, checksAt as __checksAt };',
  'analytics6.tsx':
    'export { repoTrends as __repoTrends, waitBySystem as __waitBySystem, failuresFor as __failuresFor, savings as __savings, suggestions as __suggestions, elsewhere as __elsewhere, dayLabels as __dayLabels };',
};
const server = await createServer({
  root: join(root, 'apps/ci-run-prototype'),
  logLevel: 'error',
  server: { middlewareMode: true, hmr: false, ws: false },
  appType: 'custom',
  plugins: [
    {
      name: 'parity-dump-exports',
      enforce: 'post',
      transform(code, id) {
        const file = id.split('?')[0];
        for (const [name, add] of Object.entries(EXTRA))
          if (file.endsWith(`/src/${name}`))
            return { code: `${code}\n${add}\n`, map: null };
        return null;
      },
    },
  ],
});

/** A value with functions and React nodes dropped, so it is plain JSON. */
const plain = (v) =>
  JSON.parse(
    JSON.stringify(v, (k, x) =>
      typeof x === 'function' || (x && typeof x === 'object' && '$$typeof' in x)
        ? undefined
        : x,
    ),
  );

try {
  const store = await server.ssrLoadModule(`${src}/store.ts`);
  const sim = await server.ssrLoadModule(`${src}/sim.tsx`);
  const data = await server.ssrLoadModule(`${src}/data.ts`);
  const doctor = await server.ssrLoadModule(`${src}/doctor6.tsx`);
  const an = await server.ssrLoadModule(`${src}/analytics6.tsx`);
  const state = store.__state();
  const DEFAULT_T = 30; // the prototype's clock when no preset or ?t= is given
  const doctorPresets = {};
  for (const p of [{ id: 'default', t: DEFAULT_T }, ...sim.PRESETS]) {
    const problems = doctor.__problemsAt(p.t, state);
    doctorPresets[p.id] = {
      t: p.t,
      problems: problems.map((x) => ({
        id: x.id,
        kind: x.kind,
        word: x.word,
        title: x.title,
        detail: x.detail,
        fix: x.fix ? plain(x.fix) : null,
        link: x.link ?? null,
        leftover: Boolean(x.leftover),
        outside: x.outside ? { summary: x.outside.summary } : null,
      })),
      checks: plain(doctor.__checksAt(p.t, state, problems)),
    };
  }
  const analytics = {};
  for (const r of store.RANGES) {
    analytics[r.id] = plain({
      range: r,
      labels: an.__dayLabels(r.id),
      repoTrends: an.__repoTrends(r.id),
      waitBySystem: an.__waitBySystem(DEFAULT_T, r.id),
      failures: an.__failuresFor(DEFAULT_T, r.id),
      savings: an.__savings(r.id),
      suggestions: an.__suggestions(r.id),
      elsewhere: an.__elsewhere(r.id),
    });
  }
  const dump = {
    source: 'apps/ci-run-prototype @ 073bf500 (LOOK145-prototype-review)',
    defaultT: DEFAULT_T,
    presets: sim.PRESETS.map((p) => ({ id: p.id, label: p.label, t: p.t, note: p.note })),
    settings: store.SETTING_DEFS.map((d) => ({
      key: d.key,
      group: d.group,
      name: d.name,
      why: d.why,
      effect: d.effect,
      field: plain(d.field),
      value: d.value,
      shown: d.show(d.value),
    })),
    audit: plain(store.__audit),
    // LOOK142: the run, job, checks, notices and failures pages (`/pool/runs7/*`, `/analytics/failures`)
    runs7: {
      presets: plain(store.R7_PRESETS),
      runs: plain(store.R7_RUNS),
      commit: plain(store.R7_COMMIT),
      checks: plain(store.R7_CHECKS),
      notices: plain(store.R7_NOTICES),
      failures: plain(store.R7_FAILURES),
      flakeTrend: plain(store.R7_FLAKE_TREND),
    },
    doctor: doctorPresets,
    analytics,
    fleet: data.MACHINES.map((m) => ({
      ...plain(m),
      windows: plain(m.windows),
    })),
    scenario: data.RUNS.map((r) => ({
      id: r.id,
      number: r.number,
      title: r.title,
      repo: r.repo,
      branch: r.branch,
      event: r.event,
      workflow: r.workflow,
      attempt: r.attempt,
      jobs: r.jobs.map((id) => {
        const j = data.JOBS.find((x) => x.id === id);
        return j
          ? {
              id: j.id,
              name: j.name,
              machine: j.machine,
              runner: j.runner,
              labels: j.labels,
              queuedAt: j.queuedAt,
              startAt: j.startAt,
              waitReason: j.waitReason ?? null,
              skipped: Boolean(j.skipped),
              secs: j.steps.reduce((s, x) => s + x.secs, 0),
            }
          : { id };
      }),
    })),
  };
  writeFileSync(out, `${JSON.stringify(dump, null, 1)}\n`);
  console.log(`wrote ${out}`);
} finally {
  await server.close();
}
