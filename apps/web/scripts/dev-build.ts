// Builds the site from the test fixture release into the folder named by the first argument (review and local checks, no network).
import { resolve } from 'node:path';
import { buildSite, loadSiteData } from './build.ts';
import { fixtureRelease } from '../src/testing/fixture.ts';

process.env['NODE_ENV'] = 'production';
const out = resolve(process.argv[2] ?? 'dist-review');
await buildSite(out, loadSiteData(fixtureRelease()).data);
console.log(`built into ${out}`);
