# CRSP745 brief: port the prototype's Doctor area into the console (RELEASE-131)

Branch `CRSP745-port-doctor`, task CRSP745. Read `git show origin/CRSP590-work-notes:docs/work/r130-port-common.md` and `agent-common.md` first and follow both.

## Scope
/doctor (every finding, Fix it, I'll do it myself, the machine and runner problem views and their links from other pages).

Find the prototype screens through `apps/ci-run-prototype/src/main.tsx` on `origin/LOOK145-review-1207` and port every one listed, with every tab, state and action, to the console. Doctor, Analytics and Settings are three agents working at the same time: touch only your area (see "Not yours" in the common brief).

## Added 08 Dec 00:25 (owner D382)
The owner chose "Add the missing checks too". Agent CRSP749 (branch `CRSP749-doctor-checks`) adds the missing controller checks and the per-fix fields `fix.what`, `fix.target`, `fix.command`, `fix.admin`. Read its contract when it lands (`git show origin/CRSP749-doctor-checks:docs/work/CRSP749/contract.md`) and render those fields and problem kinds; do not edit Go controller code yourself.
