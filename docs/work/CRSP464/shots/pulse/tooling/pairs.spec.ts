import { mkdirSync } from 'node:fs';
import { test, type Page } from '@playwright/test';
import { signedIn } from '../e2e/tests/web-console/fixtures';
import { jobsAndDoctor } from '../e2e/tests/web-console/jobs-doctor-fixtures';
import { NOW, liveEvents, protoApi } from './proto-fixture';

const OUT = process.env.SHOTS_OUT ?? 'out';
const PROTO = process.env.PROTO_URL ?? 'http://localhost:4180';
const APP = process.env.APP_URL ?? 'http://localhost:5190';
/** prototype screen -> app route */
export const ROUTES: [string, string][] = (process.env.ROUTES ?? 'jobs:/pool/jobs')
  .split(',')
  .map((x) => x.split(':') as [string, string]);
const WIDTHS = (process.env.WIDTHS ?? '1300,393').split(',').map(Number);

async function freeze(page: Page) {
  await page.clock.setFixedTime(NOW);
}

for (const [screen, route] of ROUTES)
  for (const width of WIDTHS) {
    test(`${screen} ${width}`, async ({ page }) => {
      mkdirSync(OUT, { recursive: true });
      await page.setViewportSize({ width, height: 900 });
      await freeze(page);
      await page.goto(`${PROTO}/l/${process.env.LAYOUT ?? "pulse"}/${screen}?mode=dark`);
      await page.waitForTimeout(800);
      // Rule 2: the review scaffolding (gallery bar) is not part of the layout.
      await page.addStyleTag({ content: '.shell-bar, .shell-bar-room { display: none !important; }' });
      await page.screenshot({ path: `${OUT}/${screen}-${width}-proto.png`, fullPage: true });

      const mock = protoApi(jobsAndDoctor(signedIn()));
      await mock.install(page);
      await liveEvents(page);
      await page.goto(`${APP}${route}`);
      await page.waitForTimeout(1500);
      await page.screenshot({ path: `${OUT}/${screen}-${width}-app.png`, fullPage: true });
    });
  }
