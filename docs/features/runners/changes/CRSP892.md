---
change: minor
task: CRSP892
---
A Windows job VM core is built behind a driver interface: create a differencing disk and a VM, a network fence that blocks the home and office network, a guest service that receives the JIT config over a Hyper-V socket, stop, list, and a start-up sweep that deletes only crsp's own VMs. It is off and unused until a repository turns it on; the real Hyper-V driver is unproven until the hand spike.
