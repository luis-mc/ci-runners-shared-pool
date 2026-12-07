# shared report (CRSP735 WP-C2, items 5 and 6)

Built
- Shared services (/pool/shared, fifth Setup tab already in shell/areas/setup.ts): `crsp/setup/shared/SharedServicesPage.tsx` is the prototype table (Service, State, Now) with live rows for GitHub App, Image registry, Images, Cloud connectors, each linked to its sub-page (routes and wizards unchanged). Words in `shared/words.ts`; test `SharedServicesPage.test.tsx`.
- Add machine (/pool/machines/add): wizard kept; lead now says "shows up in Setup"; Done button "Open Machines". Step/lock/Stop/busy still from the shared Wizard.
- Old `/setup/pool/machines` links in MachineReady, MachineRestart and dependencies/ReadyDoor moved to `/pool/machines`.
- Tests: old `/setup/...` addresses in AddMachine, MachineRestart, MachineReady, wizards, crsp518-parts tests moved to `/pool/...`.
- Docs: content.md section and CHANGES C18.

Left (not mine)
- screens/runners/AddRunners.tsx still uses /setup/pool/... addresses and the `^/setup/` return check (wizards.test "Back to Turn on the pool" fails).
- shell tests (Shell, header, setupLinks), dependencies/Downloads.test, crsp518-parts Machine page test (multiple Facts regions) fail on old addresses or other agents' work.
