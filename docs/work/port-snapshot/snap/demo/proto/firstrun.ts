// LOOK416 (F1, F2, F5, D802): the fake controller side of the First run moment. Nothing here is in the contract yet; the console reaches
// the consents through an untyped view of the client (as places.ts and aws.ts are reached).
//   GET|PUT /api/v1/setup/consents        { use_this_pc, scan_network, this_pc_joined }: the two first-run consents, both on
//   POST    /api/v1/setup/github-app/name-check, /api/v1/setup/github-app   the App is made when the form goes to GitHub
//   POST    /api/v1/setup/machines-done   "that is all my computers"
//   GET     /api/v1/setup                 (fixtures.ts) steps by what this tab has done
// LOOK420 (N4, D806): the First run moment is its own world: This PC, the machines the person adds and the persona's five repositories, with
// no run or job of the demo pool. Its lists are cut where they are built (core.ts, repos.ts) by `firstRunWorld()`; every other moment keeps the
// full demo world.
// The App form goes to a page of this prototype (a same-origin post_url), which stands for GitHub's page and brings the person back.
import type { Mock } from '../fixtures';
import { MACHINES } from '../../../fleet';
import { THIS_PC } from './added';
import { anyTurnedOn, endFirstRun, firstRun, setFirstRun, thisPcJoin } from './world';

/** The answer of GET /api/v1/setup: the steps of a fresh install, or all done in the full pool. */
export function setupAnswer(): unknown {
  const fr = firstRun();
  if (!fr || fr.done)
    return {
      has_app: true,
      has_owner: true,
      setup_link_redeemed: true,
      steps: { connect_github: 'done', first_machine: 'done', first_repository: 'done' },
    };
  const repoOn = anyTurnedOn();
  if (fr.github && repoOn) endFirstRun();
  return {
    has_app: fr.github,
    has_owner: fr.github,
    setup_link_redeemed: true,
    ...(fr.github
      ? {
          app: {
            slug: 'crsp-home',
            owner_login: 'luis-mc',
            permissions: { actions: 'write', administration: 'write', metadata: 'read' },
          },
        }
      : {}),
    steps: {
      connect_github: fr.github ? 'done' : 'todo',
      // LOOK420 (N1, D804): Add machines stays open until "That is all my computers"; a machine that joins does not close it.
      // LOOK423 (D807): Turn on opens before the last machine has joined; once a repository is on, the step is over and the machines still joining go on in the background.
      first_machine: fr.github && (fr.skippedMachines || repoOn) ? 'done' : 'todo',
      first_repository: fr.github && repoOn ? 'done' : 'todo',
    },
  };
}

type Body<T> = { body?: T };

export function installFirstRun(mock: Mock): void {
  const consents = () => {
    const fr = firstRun();
    return {
      use_this_pc: fr?.usePc ?? true,
      scan_network: fr?.scan ?? true,
      this_pc_joined: MACHINES.some((m) => m.name === THIS_PC.name),
    };
  };
  mock
    .on('GET', '/api/v1/setup/consents', () => consents())
    .on('PUT', '/api/v1/setup/consents', (c: Body<{ use_this_pc?: boolean; scan_network?: boolean }>) => {
      const b = c.body ?? {};
      const fr = firstRun();
      const patch: { usePc?: boolean; scan?: boolean } = {};
      if (b.use_this_pc !== undefined) patch.usePc = b.use_this_pc;
      if (b.scan_network !== undefined) patch.scan = b.scan_network;
      setFirstRun(patch);
      if (patch.scan !== undefined) {
        try {
          window.sessionStorage.setItem('crsp-proto-scan', patch.scan ? 'on' : 'off');
        } catch {
          // A tab without storage keeps nothing.
        }
      }
      // Joining later, when GitHub is connected already.
      if (fr?.github && b.use_this_pc === true) thisPcJoin();
      return consents();
    })
    .on('POST', '/api/v1/setup/github-app/name-check', () => ({ checked: true, taken: false }))
    .on('POST', '/api/v1/setup/github-app', () => {
      // The demo makes the App now; the person is sent to the prototype's own page that stands for GitHub and comes back.
      const here = new URL(window.location.href);
      here.pathname = '/setup';
      here.searchParams.set('app', 'created');
      here.searchParams.set('wizard', '1');
      const fr = setFirstRun({ github: true });
      if (fr?.usePc) thisPcJoin();
      return {
        post_url: here.pathname + here.search,
        manifest: {},
        state: 'demo',
      };
    })
    .on('POST', '/api/v1/setup/machines-done', () => {
      setFirstRun({ skippedMachines: true });
      return {};
    });
}
