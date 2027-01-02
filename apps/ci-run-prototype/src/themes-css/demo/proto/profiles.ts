// LOOK388: the image profiles of the demo pool (GET /api/v1/image-profiles, the Profiles tab of Images): a base profile and two
// others, each with the repositories of the demo pool that picked it, so the Images tab and the repository pages agree.
import { REPOS } from '../../../data';
import type { Mock } from '../fixtures';
import type { Schemas } from './build';

type Profile = Schemas['ImageProfile'];

function profiles(): Profile[] {
  const [a, b, c, d, ...rest] = REPOS;
  return [
    {
      id: 'base',
      title: 'Base',
      kind: 'standard',
      layers: [],
      toolchains: [],
      services: [],
      repositories: [a, ...rest].filter((x): x is string => Boolean(x)),
    },
    {
      id: 'go-node',
      title: 'Go and Node builds',
      kind: 'standard',
      layers: [],
      toolchains: [
        { tool: 'go', version: '1.27.4' },
        { tool: 'node', version: '24' },
      ],
      services: [{ name: 'postgres', image: 'postgres:16' }],
      repositories: [b, c].filter((x): x is string => Boolean(x)),
    },
    {
      id: 'rust-cross',
      title: 'Rust and cross builds',
      kind: 'custom',
      layers: [
        {
          id: 'llvm',
          name: 'LLVM cross-compiler',
          purpose: 'you build for other systems from this one',
        },
      ],
      toolchains: [{ tool: 'rust', version: '1.90' }],
      services: [],
      repositories: [d].filter((x): x is string => Boolean(x)),
    },
  ];
}

export function installProfiles(mock: Mock): void {
  mock.on('GET', '/api/v1/image-profiles', () => ({ items: profiles() }));
}
