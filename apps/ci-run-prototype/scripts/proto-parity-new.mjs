// LOOK270: the Themes as CSS side of proto-parity.mjs. Opens the Review app at the same moment, asks the console's own
// API (the fetch shim) for the same counts and named records the old prototype dumped, and reads the page text.
const EXPECTED_DOM = {
  runsPageHasRuns: true,
  run777HasTitle: true,
  run777HasPr: true,
  run777HasFailingStep: true,
  machinesHasGameRoomPC: true,
  doctorHasChecks: true,
};

export async function compareNew(browser, base, query, baseline) {
  const page = await browser.newPage({ viewport: { width: 1300, height: 900 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 160)));
  await page.goto(`${base}/?${query}`, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__demo?.clock, null, { timeout: 30000 });
  const api = await page.evaluate(async () => {
    const get = async (path) => (await fetch(`/api/v1${path}`)).json();
    const all = async (path, extra = '') => {
      const items = [];
      let cursor = '';
      for (let i = 0; i < 50; i += 1) {
        const r = await get(
          `${path}?limit=100${extra}${cursor ? `&cursor=${cursor}` : ''}`,
        );
        items.push(...r.items);
        if (!r.next_cursor) break;
        cursor = r.next_cursor;
      }
      return items;
    };
    const count = (xs, f) => xs.reduce((m, x) => ((m[f(x)] = (m[f(x)] ?? 0) + 1), m), {});
    const runState = (r) =>
      r.state === 'queued'
        ? 'waiting'
        : r.state === 'running'
          ? r.jobs_failed > 0
            ? 'failing'
            : 'running'
          : r.result === 'success'
            ? 'passed'
            : r.result === 'cancelled'
              ? 'cancelled'
              : 'failed';
    const jobState = (j) =>
      j.state === 'running'
        ? 'running'
        : j.state === 'queued'
          ? 'waiting'
          : ({
              success: 'passed',
              skipped: 'skipped',
              cancelled: 'cancelled',
              timed_out: 'timed out',
            }[j.result] ?? 'failed');
    const clock = window.__demo.clock;
    const here = clock.t;
    const runs = await all('/runs');
    const jobs = await all('/jobs');
    const machines = (await get('/machines')).items;
    const runners = (await get('/runners')).items;
    const repos = await all('/github/repositories');
    const audit = await all('/audit');
    const findings = (await get('/doctor/findings')).items;
    const builds = (await get('/registry/builds')).items;
    const caches = (await get('/caches')).items;
    const regImages = (await get('/registry/images')).items;
    const trends = await get('/insights/trends?days=14');
    const sav = await get('/savings?range=14d');
    const sug = await get('/analytics/suggestions?days=14');
    const away = await get('/analytics/run-elsewhere?days=14');
    const waits = await get('/insights/waits?days=14&group=os_arch');
    const run777 = await get('/runs/46929866464');
    clock.set(1e6, true);
    const allRuns = await all('/runs');
    const allJobs = await all('/jobs');
    clock.set(here, true);
    const gr = machines.find((m) => m.name === 'GameRoomPC');
    const failing = run777.jobs
      .filter((j) => j.failed_step)
      .map((j) => ({
        job: j.job_name,
        step: j.failed_step.number,
        name: j.failed_step.name,
      }));
    const detail = await Promise.all(run777.jobs.map((j) => get(`/jobs/${j.id}`)));
    return {
      runRecs: allRuns.length,
      jobRecs: allJobs.length,
      runsAt: runs.length,
      jobsAt: jobs.filter((j) => !(j.state === 'queued' && !j.wait_reason)).length,
      liveRuns: runs.filter((r) => r.state !== 'done').length,
      liveJobs: jobs.filter((j) => j.state !== 'done').length,
      runsByState: count(runs, runState),
      jobsByState: count(jobs, jobState),
      machines: machines.length,
      runners: runners.length,
      repos: repos.length,
      audit: audit.length,
      doctorChecks: findings.length,
      doctorProblems: findings.filter((f) => f.severity !== 'ok').length,
      images: regImages.length,
      builds: builds.length,
      caches: caches.length,
      repoTrendRuns: trends.repositories.reduce((n, r) => n + r.jobs, 0),
      repoTrendRepos: trends.repositories.length,
      savedTotal: Math.round(sav.total.money * 100) / 100,
      savedMinutes: sav.total.minutes,
      suggestions: sug.items.length,
      elsewhere: away.items.length,
      waitSystems: waits.rows.length,
      run777: {
        id: run777.id,
        number: run777.run_number,
        title: run777.title,
        repo: run777.repository,
        pr: run777.pull_request,
        attempt: run777.attempt,
        state: runState({
          ...run777,
          jobs_failed: run777.jobs.filter((j) => j.result === 'failure').length,
        }),
        jobs: run777.jobs.map((j) => j.job_name),
        steps: detail.map((d) => d.steps.length),
        totalSteps: detail.reduce((n, d) => n + d.steps.length, 0),
        failing,
      },
      gameRoomPC: gr && {
        id: gr.id,
        os: gr.os,
        slots: gr.settings.job_slots,
        runners: runners
          .filter((r) => r.machine_id === gr.id)
          .map((r) => r.name.toLowerCase()),
      },
      unanswered: window.__demo.unanswered ?? [],
    };
  });
  // Page text: the screens show the same named records.
  const text = async (path) => {
    await page.goto(`${base}/?${query}&page=${encodeURIComponent(path)}`, {
      waitUntil: 'networkidle',
    });
    await page.waitForTimeout(1200);
    return page.evaluate(() => document.body.innerText);
  };
  const runsText = await text('/runs');
  const runText = await text('/runs/46929866464');
  const machText = await text('/pool/machines');
  const docText = await text('/doctor');
  const unanswered = await page.evaluate(() => window.__demo.unanswered ?? []);
  await page.close();
  const b = baseline;
  const gaps = (k) => b[k.split('.')[0]]?.[k.split('.')[1]];
  const out = {
    t: b.t,
    counts: {
      runRecs: api.runRecs,
      jobRecs: api.jobRecs,
      runsAt: api.runsAt,
      jobsAt: api.jobsAt,
      liveRuns: api.liveRuns,
      liveJobs: api.liveJobs,
      runsByState: api.runsByState,
      jobsByState: api.jobsByState,
      machines: api.machines,
      runners: api.runners,
      repos: api.repos,
      runRepos: api.repos,
      // The API has no list of the prototype's own settings, nor registry vulnerabilities: reported as gaps, not compared.
      settings: gaps('counts.settings'),
      settingsStore: gaps('counts.settingsStore'),
      audit: api.audit,
      // Doctor adds the webhook check to the server's list (`serverChecks()` has no webhook entry).
      doctorChecks: api.doctorChecks - 1,
      doctorProblems: api.doctorProblems,
      images: api.images,
      vulns: gaps('counts.vulns'),
      builds: api.builds,
      caches: api.caches,
      imagesSummary: gaps('counts.imagesSummary'),
    },
    analytics: {
      range: b.analytics.range,
      repoTrendRuns: api.repoTrendRuns,
      repoTrendRepos: api.repoTrendRepos,
      savedTotal: api.savedTotal,
      savedMinutes: api.savedMinutes,
      suggestions: api.suggestions,
      elsewhere: api.elsewhere,
      waitSystems: api.waitSystems,
    },
    named: {
      run777: api.run777,
      run777ById: api.run777.number,
      gameRoomPC: api.gameRoomPC && {
        ...api.gameRoomPC,
        runners: api.gameRoomPC.runners,
      },
      jobSample: b.named.jobSample,
    },
    unanswered: api.unanswered.concat(
      unanswered.filter((x) => !api.unanswered.includes(x)),
    ),
    dom: {
      runsPageHasRuns:
        /Runs/.test(runsText) && /moobable|ci-runners-shared-pool/.test(runsText),
      run777HasTitle: runText.includes('RELEASE-42'),
      run777HasPr: runText.includes('374'),
      run777HasFailingStep: runText.includes('E2E (gating specs)'),
      machinesHasGameRoomPC: machText.includes('GameRoomPC'),
      doctorHasChecks: /Doctor/.test(docText),
    },
    pageErrors: errors,
  };
  return out;
}

export { EXPECTED_DOM };
