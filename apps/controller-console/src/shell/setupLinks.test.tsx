// CRSP706, CRSP736: "Open Runners" on the Setup overview once went to an address that does not exist. Every address the
// console names under /pool, /runs and /jobs must open a screen, so no link can point at a removed address again.
import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { consoleAddress } from '../screens/doctor/serverLinks';
import { machine, renderApp, signedIn } from '../testing/mock';

afterEach(cleanup);

const sources = import.meta.glob<string>('../**/*.{ts,tsx}', {
  query: '?raw',
  import: 'default',
  eager: true,
});

/** Every `/pool/...`, `/runs/...` and `/jobs/...` address written as a plain string in a source file (not a test, not the table of old addresses). */
function setupAddresses(): string[] {
  const found = new Set<string>();
  for (const [file, text] of Object.entries(sources)) {
    if (/\.test\.tsx?$/.test(file) || file.endsWith('serverLinks.ts')) continue;
    // Comments name the removed addresses on purpose.
    const code = text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    for (const m of code.matchAll(
      /['"`](\/(?:pool|runs|jobs)\/[a-z0-9/-]*[a-z0-9])(?:[?#][^'"`]*)?['"`]/g,
    )) {
      const path = m[1] as string;
      // An address with a variable part is checked in its own screen's tests.
      if (!path.includes('$') && !path.includes(':')) found.add(path);
    }
  }
  return [...found].sort();
}

describe('every Setup address the console links to opens a screen', () => {
  const addresses = setupAddresses();

  it('finds the addresses (the scan itself works)', () => {
    expect(addresses).toContain('/pool/runners');
    expect(addresses).toContain('/pool/repositories');
  });

  it.each(addresses)('%s is a route', async (path) => {
    const api = signedIn().on('GET', '/api/v1/machines', { items: [machine()] });
    renderApp(api, path);
    await screen.findAllByRole('heading');
    expect(screen.queryByText('This page does not exist.')).toBeNull();
  });
});

// The controller names a console address in each Doctor fix and Setup step; the console turns it into today's address.
const goSources = import.meta.glob<string>(
  '../../../controller/internal/doctor/**/*.go',
  {
    query: '?raw',
    import: 'default',
    eager: true,
  },
);

describe('every address the controller sends opens a screen', () => {
  const sent = new Set<string>();
  for (const [file, text] of Object.entries(goSources)) {
    if (file.endsWith('_test.go')) continue;
    for (const m of text.matchAll(/Link:\s*"(\/[^"#?]*)/g))
      sent.add(consoleAddress(m[1] as string));
  }
  const all = [...sent].filter((p) => !p.endsWith('/')).sort();

  it('finds the links (the scan itself works)', () => {
    expect(all).toContain('/settings/updates');
  });

  it.each(all)('%s is a route', async (path) => {
    renderApp(signedIn().on('GET', '/api/v1/machines', { items: [machine()] }), path);
    await screen.findAllByRole('heading');
    expect(screen.queryByText('This page does not exist.')).toBeNull();
  });
});
