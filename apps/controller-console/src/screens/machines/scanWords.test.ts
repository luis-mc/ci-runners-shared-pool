// CRSP825: the reasons of the Found but not valid tab. A reason is about how a machine is deployed, never about the service on it.
import { describe, expect, it } from 'vitest';
import { SCAN_WORDS } from './scanWords';

const base = {};

describe('SCAN_WORDS.ruling', () => {
  it('words a Proxmox host, a router or access point, a machine of the pool and a container', () => {
    expect(
      SCAN_WORDS.ruling(
        { ...base, ruled_out: { class: 'proxmox_host', signals: ['port_8006'] } },
        false,
      ),
    ).toEqual({
      why: 'This is a Proxmox host. crsp runs in a VM on it, not on the host.',
      seen: 'web page on port 8006',
    });
    expect(
      SCAN_WORDS.ruling(
        { ...base, ruled_out: { class: 'router_or_ap', signals: ['upnp_ap'] } },
        false,
      ),
    ).toEqual({
      why: 'This is a router or access point. It is not a computer for CI jobs.',
      seen: 'it answers as a Wi-Fi access point (UPnP)',
    });
    expect(
      SCAN_WORDS.ruling(
        { ...base, ruled_out: { class: 'in_pool', signals: ['same_machine'] } },
        false,
      ),
    ).toEqual({
      why: 'This machine is already in your pool.',
      seen: 'same name and system as a machine in Machines',
    });
    expect(SCAN_WORDS.ruling(base, true)).toEqual({
      why: 'This is a container, not a machine. crsp needs a full machine or VM.',
      seen: 'machine type: lxc, read after you signed in',
    });
  });

  it('rules out nothing for a machine that runs a service, a Proxmox guest or a machine with no ruling', () => {
    expect(SCAN_WORDS.ruling(base, false)).toBeUndefined();
    expect(SCAN_WORDS.ruling({ ...base, proxmox: 'container' }, false)).toBeUndefined();
    expect(SCAN_WORDS.ruling({ ...base, proxmox: 'vm' }, false)).toBeUndefined();
  });

  it('names no service in any reason', () => {
    const all = [
      SCAN_WORDS.whyProxmox,
      SCAN_WORDS.whyRouter,
      SCAN_WORDS.whyContainer,
      SCAN_WORDS.whyInPool,
      ...[
        'port_8006',
        'gateway',
        'upnp_router',
        'upnp_ap',
        'router_page',
        'network_vendor',
        'same_machine',
      ].map(SCAN_WORDS.seen),
    ].join(' ');
    expect(all).not.toMatch(/plex|home assistant|dns|media/i);
  });

  it('tells the container stop in one sentence with the address', () => {
    expect(SCAN_WORDS.containerStopped('192.168.1.152')).toBe(
      '192.168.1.152 is a container, not a machine. crsp needs a full machine or VM. Nothing was installed. Go back to Find: it is now on Found but not valid.',
    );
  });
});
