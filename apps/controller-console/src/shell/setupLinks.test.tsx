// CRSP706: "Open Runners" on the Setup overview went to /setup/runners, an address that does not exist. Every
// address the console names under /setup must open a screen, so no link can point at a removed address again.
// CRSP738: since RELEASE-129 the Setup addresses start with /pool (Repositories, Pool configuration, Machines, Runners,
// Shared services), so the scan reads the /pool addresses of Setup and the controller's links go through today's address table.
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

/** Every `/pool/...` address written as a plain string in a source file (not a test, not the table of old addresses). */
function setupAddresses(): string[] {
  const found = new Set<string>();
  for (const [file, text] of Object.entries(sources)) {
    if (/\.test\.tsx?$/.test(file) || file.endsWith('serverLinks.ts')) continue;
    // Comments name the removed addresses on purpose.
    const code = text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    for (const m of code.matchAll(
      /['"`](\/pool\/(?:repositories|configuration|machines|runners|shared)[a-z0-9/-]*)(?:[?#][^'"`]*)?['"`]/g,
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

// CRSP738: since CRSP731 the controller names an address by a constant of `consolepath` (a Go file that holds every
// console address it sends), so the scan reads those constants too.
const consolePathSource = import.meta.glob<string>(
  '../../../controller/internal/consolepath/consolepath.go',
  { query: '?raw', import: 'default', eager: true },
);

/** The fixed addresses of `consolepath` by constant name (`PoolRunners` is `/pool/runners`; `AddRunner` adds to one). */
function consolePathConstants(): Map<string, string> {
  const out = new Map<string, string>();
  const text = Object.values(consolePathSource).join('\n');
  for (const m of text.matchAll(/^\s*(\w+)\s+=\s+(\w+\s+\+\s+)?"(\/[^"]*)"/gm)) {
    const base = m[2] ? (out.get(m[2].replace(/\s*\+\s*$/, '')) ?? '') : '';
    out.set(m[1] as string, base + (m[3] as string));
  }
  return out;
}

describe('every address the controller sends opens a screen', () => {
  const sent = new Set<string>();
  const constants = consolePathConstants();
  for (const [file, text] of Object.entries(goSources)) {
    if (file.endsWith('_test.go')) continue;
    for (const m of text.matchAll(/Link:\s*"(\/[^"#?]*)/g))
      sent.add(consoleAddress(m[1] as string));
    for (const m of text.matchAll(/Link:\s*consolepath\.(\w+)\}/g)) {
      const address = constants.get(m[1] as string);
      if (address) sent.add(consoleAddress(address));
    }
  }
  const all = [...sent].filter((p) => !p.endsWith('/')).sort();

  it('finds the links (the scan itself works)', () => {
    expect(all).toContain('/pool/runners');
  });

  it.each(all)('%s is a route', async (path) => {
    renderApp(signedIn().on('GET', '/api/v1/machines', { items: [machine()] }), path);
    await screen.findAllByRole('heading');
    expect(screen.queryByText('This page does not exist.')).toBeNull();
  });
});
