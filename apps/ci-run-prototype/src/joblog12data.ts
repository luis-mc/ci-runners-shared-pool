// LOOK201 mock log data: turns a job's steps into the log GitHub shows for it (Set up job, Run actions/checkout@v5,
// Run pnpm test, Post Run ..., Complete job), with ##[group] sections, [command] lines, ##[error] and ##[warning].
// Pure functions of the job at the simulated second: the same job at the same second gives the same lines. Prototype only.
import {
  dur,
  machineById,
  runnerShort,
  type JobState,
  type JobView,
  type MachineDef,
  type StepState,
  type StepView,
} from './data';

export type LogKind = 'plain' | 'command' | 'group' | 'error' | 'warning' | 'notice';

export interface LogLine {
  /** Number inside its step, the one an anchor link uses. */
  no: number;
  ts: string;
  kind: LogKind;
  text: string;
}
export interface LogGroup {
  id: number;
  head: LogLine;
  lines: readonly LogLine[];
}
export type LogItem =
  { type: 'line'; line: LogLine } | { type: 'group'; group: LogGroup };

export interface LogStep {
  n: number;
  name: string;
  state: StepState;
  secs: number;
  items: readonly LogItem[];
  lineCount: number;
  /** The first error line, where a failed step opens. */
  errorNo?: number | undefined;
}
export interface JobLog {
  jobId: number;
  name: string;
  state: JobState;
  elapsed: number;
  steps: readonly LogStep[];
}

export interface LogHit {
  jobId: number;
  jobName: string;
  step: number;
  stepName: string;
  no: number;
  text: string;
}

const hash = (s: string): number => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
};
const hex = (seed: string, len: number): string => {
  let out = '';
  for (let i = 0; out.length < len; i += 1)
    out += hash(`${seed}/${i}`).toString(16).padStart(8, '0');
  return out.slice(0, len);
};
const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/** The step name read as the command GitHub would print after `Run`. */
function commandOf(name: string): string | undefined {
  const n = name.toLowerCase();
  if (n.startsWith('run actions/') || n.startsWith('set up ') || n.startsWith('post '))
    return undefined;
  if (n.startsWith('run ')) return name.slice(4);
  if (n === 'lint') return 'pnpm lint';
  if (n === 'typecheck') return 'pnpm typecheck';
  if (n === 'unit tests' || n === 'test' || n.startsWith('test (')) return 'pnpm test';
  if (n === 'install dependencies') return 'pnpm install --frozen-lockfile';
  if (n === 'build web') return 'pnpm --filter web build';
  if (n.startsWith('e2e')) return 'pnpm e2e:gating';
  if (n.startsWith('go test')) return 'go test ./... -race -count=1';
  if (n === 'go vet') return 'go vet ./...';
  if (n.startsWith('get pnpm store'))
    return 'echo "STORE_PATH=$(pnpm store path)" >> "$GITHUB_OUTPUT"';
  if (n.startsWith('start preview')) return 'pnpm --filter web preview --port 4173 &';
  if (n.startsWith('wait for preview')) return 'npx wait-on http://127.0.0.1:4173';
  if (n.startsWith('write job summary'))
    return 'node scripts/ci/summary.mjs >> "$GITHUB_STEP_SUMMARY"';
  if (n.startsWith('install playwright'))
    return 'pnpm exec playwright install --with-deps chromium';
  if (n.startsWith('dependency scan')) return 'pnpm audit --audit-level=high';
  return `./scripts/ci/${slug(name)}.sh`;
}

const ENV = ['  CI: true', '  PNPM_HOME: /work/_tool/pnpm', '  FORCE_COLOR: 1'];

function runGroup(cmd: string): string[] {
  return [
    `##[group]Run ${cmd}`,
    cmd,
    'shell: /usr/bin/bash -e {0}',
    'env:',
    ...ENV,
    '##[endgroup]',
  ];
}

function actionGroup(action: string, withs: readonly string[]): string[] {
  return [
    `##[group]Run ${action}`,
    'with:',
    ...withs.map((w) => `  ${w}`),
    'env:',
    ...ENV,
    '##[endgroup]',
  ];
}

interface Ctx {
  job: JobView;
  machine: MachineDef;
  repo: string;
  repoName: string;
  sha: string;
  full: string;
  work: string;
}

function setUpJob(c: Ctx): string[] {
  const d = c.job.def;
  const actions = [
    'actions/checkout@v5',
    'pnpm/action-setup@v4',
    'actions/setup-node@v5',
    'actions/cache@v4',
  ];
  return [
    "Current runner version: '2.330.0'",
    '##[group]Operating System',
    c.machine.osLabel,
    c.machine.arch === 'arm64' ? 'arm64' : 'x86_64',
    'LTS',
    '##[endgroup]',
    '##[group]Runner',
    `Runner name: '${d.runner ? runnerShort(d.runner, d.machine) : 'unassigned'}'`,
    `Machine: ${c.machine.name} (${c.machine.hardware})`,
    `Runner labels: self-hosted, ${d.labels.join(', ')}`,
    '##[endgroup]',
    '##[group]GITHUB_TOKEN Permissions',
    'Contents: read',
    'Metadata: read',
    'Packages: read',
    '##[endgroup]',
    'Secret source: Actions',
    'Prepare workflow directory',
    'Prepare all required actions',
    'Getting action download info',
    ...actions.map((a) => `Download action repository '${a}' (SHA:${hex(a, 40)})`),
    `Complete job name: ${d.name}`,
  ];
}

function checkout(c: Ctx): string[] {
  const w = c.work;
  const prRef = c.job.run.pr ? `pull/${c.job.run.pr.number}/merge` : c.job.run.branch;
  const ref = c.job.run.pr ? `refs/remotes/${prRef}` : `refs/remotes/origin/${prRef}`;
  return [
    ...actionGroup('actions/checkout@v5', [
      `repository: ${c.repo}`,
      'token: ***',
      'ssh-strict: true',
      'persist-credentials: true',
      'clean: true',
      'fetch-depth: 1',
      'lfs: false',
      'submodules: false',
      'set-safe-directory: true',
    ]),
    `Syncing repository: ${c.repo}`,
    '##[group]Getting Git version info',
    `Working directory is '${w}'`,
    '[command]/usr/bin/git version',
    'git version 2.51.0',
    '##[endgroup]',
    `Temporarily overriding HOME='/work/_temp/${hex(`${c.full}h`, 8)}' before making global git config changes`,
    'Adding repository directory to the temporary git global config as a safe directory',
    `[command]/usr/bin/git config --global --add safe.directory ${w}`,
    `Deleting the contents of '${w}'`,
    '##[group]Initializing the repository',
    `[command]/usr/bin/git init ${w}`,
    "hint: Using 'master' as the name for the initial branch. This default branch name",
    'hint: is subject to change. To configure the initial branch name to use in all',
    'hint: of your new repositories, which will suppress this warning, call:',
    `Initialized empty Git repository in ${w}/.git/`,
    `[command]/usr/bin/git remote add origin https://github.com/${c.repo}`,
    '##[endgroup]',
    '##[group]Disabling automatic garbage collection',
    '[command]/usr/bin/git config --local gc.auto 0',
    '##[endgroup]',
    '##[group]Setting up auth',
    '[command]/usr/bin/git config --local --name-only --get-regexp core\\.sshCommand',
    "[command]/usr/bin/git submodule foreach --recursive sh -c \"git config --local --name-only --get-regexp 'core\\.sshCommand' && git config --local --unset-all 'core.sshCommand' || :\"",
    '[command]/usr/bin/git config --local http.https://github.com/.extraheader AUTHORIZATION: basic ***',
    '##[endgroup]',
    '##[group]Fetching the repository',
    `[command]/usr/bin/git -c protocol.version=2 fetch --no-tags --prune --no-recurse-submodules --depth=1 origin +${c.full}:${ref}`,
    `From https://github.com/${c.repo}`,
    ` * [new ref]         ${c.full} -> ${prRef}`,
    '##[endgroup]',
    '##[group]Determining the checkout info',
    '##[endgroup]',
    '[command]/usr/bin/git sparse-checkout disable',
    '[command]/usr/bin/git config --local --unset-all extensions.worktreeConfig',
    '##[group]Checking out the ref',
    `[command]/usr/bin/git checkout --progress --force ${ref}`,
    `HEAD is now at ${c.sha} ${c.job.run.pr?.title ?? c.job.run.title}`,
    '##[endgroup]',
    '[command]/usr/bin/git log -1 --format=%H',
    c.full,
  ];
}

function setupAction(name: string, c: Ctx): string[] | undefined {
  if (/^Set up pnpm/i.test(name))
    return [
      ...actionGroup('pnpm/action-setup@v4', [
        'version: 10.22.0',
        'dest: /work/_tool/setup-pnpm',
        'run_install: null',
      ]),
      '##[group]Running self-installer...',
      'Installation Completed!',
      '##[endgroup]',
    ];
  if (/^Set up Node/i.test(name)) {
    const v = /\d+(\.\d+)?/.exec(name)?.[0] ?? '24';
    return [
      ...actionGroup('actions/setup-node@v5', [
        `node-version: ${v}`,
        'cache: pnpm',
        'always-auth: false',
        'check-latest: false',
      ]),
      `Found in cache @ /opt/hostedtoolcache/node/${v}.11.1/x64`,
      '##[group]Environment details',
      `node: v${v}.11.1`,
      'npm: 11.6.2',
      'yarn: 1.22.22',
      '##[endgroup]',
      '[command]/work/_tool/pnpm/pnpm --version',
      '10.22.0',
      '[command]/work/_tool/pnpm/pnpm store path --silent',
      `/work/_tool/pnpm-store/v10`,
      `Cache hit for: node-cache-${c.machine.os}-${c.machine.arch}-pnpm-${hex('lock', 64)}`,
      'Received 104857600 of 209715200 (50.0%), 62.5 MBs/sec',
      'Cache Size: ~200 MB (209715200 B)',
      '[command]/usr/bin/tar -xf /work/_temp/cache.tzst -P -C /work/repo --use-compress-program unzstd',
      'Cache restored successfully',
    ];
  }
  if (/^Set up Go/i.test(name))
    return [
      ...actionGroup('actions/setup-go@v6', ['go-version: 1.27', 'cache: true']),
      'Setup go version spec 1.27',
      'Found in cache @ /opt/hostedtoolcache/go/1.27.4/x64',
      'Added go to the path',
      '##[group]Go environment',
      '[command]go env',
      'GOARCH=' + (c.machine.arch === 'arm64' ? 'arm64' : 'amd64'),
      'GOMODCACHE=/work/_tool/go/pkg/mod',
      '##[endgroup]',
    ];
  if (/^Restore (pnpm cache|Playwright)/i.test(name))
    return [
      ...actionGroup('actions/cache@v4', [
        `path: ${/Playwright/i.test(name) ? '/state/ms-playwright' : '/work/_tool/pnpm-store/v10'}`,
        `key: ${c.machine.os}-${hex(name, 16)}`,
      ]),
      `Cache hit for: ${c.machine.os}-${hex(name, 16)}`,
      'Received 335544320 of 335544320 (100.0%), 118.2 MBs/sec',
      'Cache Size: ~320 MB (335544320 B)',
      'Cache restored successfully',
      `Cache restored from key: ${c.machine.os}-${hex(name, 16)}`,
    ];
  if (/^Upload /i.test(name)) {
    const art = name.replace(/^Upload /i, '');
    return [
      ...actionGroup('actions/upload-artifact@v5', [
        `name: ${art}`,
        `path: ${art}/`,
        'retention-days: 14',
        'if-no-files-found: warn',
      ]),
      `With the provided path, there will be 14 files uploaded`,
      `Artifact name is valid!`,
      `Root directory input is valid!`,
      `Beginning upload of artifact content to blob storage`,
      `Uploaded bytes 4225024`,
      `Finished uploading artifact content to blob storage!`,
      `SHA256 digest of uploaded artifact zip is ${hex(art, 64)}`,
      `Finalizing artifact upload`,
      `Artifact ${art}.zip successfully finalized. Artifact ID ${1000000000 + (hash(art) % 90000000)}`,
      `Artifact ${art} has been successfully uploaded! Final size is 4225024 bytes.`,
    ];
  }
  return undefined;
}

function post(name: string, c: Ctx): string[] {
  const what = name.replace(/^Post (Run )?/, '');
  const lines = ['Post job cleanup.'];
  if (/checkout/.test(what))
    lines.push(
      '[command]/usr/bin/git version',
      'git version 2.51.0',
      `Temporarily overriding HOME='/work/_temp/${hex(`${c.full}p`, 8)}' before making global git config changes`,
      `[command]/usr/bin/git config --local --name-only --get-regexp core\\.sshCommand`,
      '[command]/usr/bin/git config --local --unset-all http.https://github.com/.extraheader',
    );
  else if (/cache|Playwright/i.test(what))
    lines.push('Cache hit occurred on the primary key, not saving cache.');
  else if (/Node|pnpm/i.test(what))
    lines.push(
      '[command]/work/_tool/pnpm/pnpm store path --silent',
      '/work/_tool/pnpm-store/v10',
      'Cache hit occurred on the primary key, not saving cache.',
    );
  return lines;
}

/** One made-up progress line for a step, in the words of the step's own tool; none when the tool is unknown (the
 * step then shows only its real lines). LOOK207: pick the tool from the step name first (a `swift test` or `go test`
 * step never gets JavaScript test lines), and pick list items with an unsigned shift (no `undefined`). */
function padLine(cmd: string | undefined, name: string, i: number): string | undefined {
  const h = hash(`${name}/${i}`);
  const pick = <T>(xs: readonly T[], k: number): T => xs[k % xs.length] as T;
  const ms = 4 + (h % 180);
  const c = `${name} ${cmd ?? ''}`.toLowerCase();
  if (/\bgo (test|vet|build)\b/.test(c))
    return `ok  \tgithub.com/luis-mc/${pick(['agent', 'pool', 'runner', 'ipc'], h)}/pkg${i}\t${(ms / 100).toFixed(3)}s`;
  if (/xcodebuild build/.test(c))
    return `CompileSwift normal arm64 Sources/ComicsOrganizer/${pick(['Library', 'Reader', 'Import', 'Shelf'], h)}View${i}.swift`;
  if (/swift test|xcodebuild test/.test(c))
    return `Test Case '-[${pick(['CoreTests', 'ImportTests', 'ShelfTests'], h)} test${pick(['Opens', 'Sorts', 'Reads', 'Saves'], h >>> 3)}${i}]' passed (0.${String(ms).padStart(3, '0')} seconds).`;
  if (/swift|xcode|cargo|python|pytest/.test(c)) return undefined;
  if (/pnpm install|npm ci|npm install/.test(c))
    return `Progress: resolved ${200 + i * 7}, reused ${180 + i * 6}, downloaded ${h % 9}, added ${100 + i * 6}`;
  if (/pnpm (test|e2e)|vitest|playwright|pnpm e2e/.test(c))
    return `  ✓ packages/${pick(['ui', 'core', 'api', 'web', 'agent'], h)}/src/${pick(['board', 'auth', 'runs', 'jobs', 'tray', 'pool'], h >>> 3)}${i}.test.ts (${3 + (h % 14)} tests) ${ms}ms`;
  if (/pnpm .*build|vite build/.test(c))
    return `dist/assets/${pick(['index', 'vendor', 'runs', 'chunk'], h)}-${hex(`${name}${i}`, 8)}.js   ${(3 + (h % 90)).toFixed(2)} kB │ gzip: ${(1 + (h % 30)).toFixed(2)} kB`;
  if (/pnpm lint|eslint/.test(c))
    return `  checked packages/${pick(['ui', 'core', 'api'], h)}/src/file${i}.ts`;
  return undefined;
}

const parseRaw = (raw: string): { kind: LogKind; text: string } | 'endgroup' => {
  if (raw === '##[endgroup]') return 'endgroup';
  if (raw.startsWith('##[group]')) return { kind: 'group', text: raw.slice(9) };
  if (raw.startsWith('##[error]')) return { kind: 'error', text: raw.slice(9) };
  if (raw.startsWith('##[warning]')) return { kind: 'warning', text: raw.slice(11) };
  if (raw.startsWith('##[notice]')) return { kind: 'notice', text: raw.slice(10) };
  if (raw.startsWith('[command]')) return { kind: 'command', text: raw };
  if (/^\s*[✘✕]|\bfailed\b|Error:/.test(raw)) return { kind: 'error', text: raw };
  return { kind: 'plain', text: raw };
};

const RECORDING_START = Date.UTC(2026, 11, 4, 7, 53, 32) / 1000;
const stamp = (secs: number, seed: string): string =>
  `${new Date(Math.round((RECORDING_START + secs) * 1000)).toISOString().slice(0, 23)}${String(hash(seed) % 10000).padStart(4, '0')}Z`;

function rawStep(s: StepView, c: Ctx): string[] {
  const name = s.name;
  const cmd = commandOf(name);
  let out: string[];
  if (name === 'Set up job') out = setUpJob(c);
  else if (name === 'Complete job')
    out = [
      'Cleaning up orphan processes',
      ...(c.job.state === 'failed'
        ? [`Terminate orphan process: pid (${2000 + (hash(c.full) % 9000)}) (node)`]
        : []),
    ];
  else if (/^Run actions\/checkout/.test(name)) out = checkout(c);
  else if (/^Post /.test(name)) out = post(name, c);
  else if (setupAction(name, c)) out = setupAction(name, c) ?? [];
  else {
    const body = cmd ? runGroup(cmd) : [];
    const pad =
      s.state === 'running'
        ? Math.min(120, Math.floor(s.secs * 3))
        : Math.min(40, s.secs * 2);
    const padding = Array.from({ length: pad }, (_, i) => padLine(cmd, name, i)).filter(
      (l): l is string => l !== undefined,
    );
    const logs = s.log.map((l) => {
      if (/^Error: Process completed/.test(l))
        return '##[error]Process completed with exit code 1.';
      if (/^Error:/.test(l)) return `##[error]${l.slice(7)}`;
      if (/advisory|deprecat|warn/i.test(l)) return `##[warning]${l}`;
      return l;
    });
    out = [...body, ...padding, ...logs];
  }
  if (s.state === 'failed' && !out.some((l) => l.startsWith('##[error]')))
    out.push('##[error]Process completed with exit code 1.');
  return out;
}

function toItems(
  raws: readonly string[],
  base: number,
  secs: number,
  seed: string,
): { items: LogItem[]; count: number; errorNo?: number | undefined } {
  const items: LogItem[] = [];
  let no = 0;
  let open: { id: number; head: LogLine; lines: LogLine[] } | undefined;
  let errorNo: number | undefined;
  const total = Math.max(1, raws.length);
  raws.forEach((raw, i) => {
    const p = parseRaw(raw);
    if (p === 'endgroup') {
      if (open) items.push({ type: 'group', group: open });
      open = undefined;
      return;
    }
    no += 1;
    const line: LogLine = {
      no,
      ts: stamp(base + (secs * i) / total, `${seed}/${i}`),
      kind: p.kind,
      text: p.text,
    };
    if (p.kind === 'error' && errorNo === undefined) errorNo = no;
    if (p.kind === 'group') {
      if (open) items.push({ type: 'group', group: open });
      open = { id: no, head: line, lines: [] };
    } else if (open) open.lines.push(line);
    else items.push({ type: 'line', line });
  });
  if (open) items.push({ type: 'group', group: open });
  return { items, count: no, errorNo };
}

/** The log GitHub shows for the job at the simulated second: every step that started, its lines, its groups. */
export function buildJobLog(job: JobView): JobLog {
  const d = job.def;
  const run = job.run;
  const machine = machineById(d.machine) as MachineDef;
  const repoName = run.repo.replace(/^[^/]+\//, '');
  const c: Ctx = {
    job,
    machine,
    repo: run.repo,
    repoName,
    sha: run.sha,
    full: (run.sha + hex(`${run.id}`, 33)).slice(0, 40),
    work: `/work/${repoName}/${repoName}`,
  };
  let at = d.queuedAt === d.startAt ? d.startAt : d.startAt;
  const steps: LogStep[] = job.steps.map((s) => {
    const start = at;
    at += s.state === 'pending' || s.state === 'skipped' ? 0 : s.secs;
    if (s.state === 'pending' || s.state === 'skipped')
      return { n: s.n, name: s.name, state: s.state, secs: 0, items: [], lineCount: 0 };
    const r = toItems(rawStep(s, c), start, Math.max(1, s.secs), `${d.id}/${s.n}`);
    return {
      n: s.n,
      name: s.name,
      state: s.state,
      secs: s.secs,
      items: r.items,
      lineCount: r.count,
      errorNo: r.errorNo,
    };
  });
  return { jobId: d.id, name: d.name, state: job.state, elapsed: job.elapsed, steps };
}

/** Every line of the log that holds the text, in order, flat (a group's lines included). */
export function searchJobLog(log: JobLog, query: string): LogHit[] {
  const q = query.trim().toLowerCase();
  if (q.length < 2) return [];
  const hits: LogHit[] = [];
  for (const s of log.steps)
    for (const it of s.items) {
      const lines = it.type === 'line' ? [it.line] : [it.group.head, ...it.group.lines];
      for (const l of lines)
        if (l.text.toLowerCase().includes(q))
          hits.push({
            jobId: log.jobId,
            jobName: log.name,
            step: s.n,
            stepName: s.name,
            no: l.no,
            text: l.text,
          });
    }
  return hits;
}

export const stepWord = (s: LogStep): string =>
  s.state === 'pending' ? 'not started' : s.state === 'skipped' ? 'skipped' : dur(s.secs);
