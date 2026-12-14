# CRSP810 report (work in progress)

Task: runner removal must always finish, from any state, with fixed step plan. Controller side only (apps/controller).

## Questions (safe defaults taken; no owner answer needed to proceed)

1. Q: Keep removal plan readable after the record is gone? Default: yes, keep a tombstone with the plan for 10 minutes; answer `removed` state instead of "no such runner or plan".
2. Q: Unstoppable Windows service: how long to wait? Default: 20 s wait, then end that service's own process tree by PID, then delete the service.
3. Q: Retry of a failed removal? Default: resumes the stored plan; done steps stay done.
4. Q: Console changes? Default: none (CRSP809 owns the console port); API only.

## Status

- [ ] tests first
- [ ] plan model + executor
- [ ] windows backend
- [ ] no start for removing runners
- [ ] API + spec + change note
- [ ] wedge detection
