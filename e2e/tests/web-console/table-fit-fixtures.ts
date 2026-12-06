// CRSP495: the data of the table-fit check. Five runners of one machine with the names and words a person saw cut off
// on the Runners page (/setup/pool/runners at 1840 px): a lost registration, a stopped service, a failed runner with a long
// reason, an offline runner and one the pool does not manage.
import { runner } from './fixtures';
import type { Mock } from './fixtures';

const MACHINE = { machine_id: 'm2', machine_name: 'GameRoomPC' };

export const TABLE_FIT_RUNNERS = [
  runner({
    ...MACHINE,
    id: 'f1',
    name: 'gameroompc-pool-1',
    state: 'not_registered',
    can_reregister: true,
    reason: 'registration lost, registered again',
    isolation: 'container',
    kind: 'ephemeral',
    backend: 'docker',
    keeps_state: false,
    size_class: 'normal',
  }),
  runner({
    ...MACHINE,
    id: 'f2',
    name: 'gameroompc-win-1',
    os: 'windows',
    state: 'stopped',
    can_start: true,
    reason: 'a container starts for each job of the pool',
    size_class: 'heavy',
  }),
  runner({
    ...MACHINE,
    id: 'f3',
    name: 'gameroompc-pool-2',
    state: 'failed',
    failed_reason:
      'no usable backend: docker is not running (cannot connect to the Docker daemon at unix:///var/run/docker.sock)',
  }),
  runner({ ...MACHINE, id: 'f4', name: 'gameroompc-pool-3', state: 'offline' }),
  runner({
    ...MACHINE,
    id: 'f5',
    name: 'gameroompc-pool-4',
    state: 'idle',
    managed: false,
  }),
];

/** Answers the runners list with the five runners above. */
export function tableFitData(mock: Mock): Mock {
  return mock.on('GET', '/api/v1/runners', { items: TABLE_FIT_RUNNERS });
}
