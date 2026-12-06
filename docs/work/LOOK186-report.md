READY

# LOOK186 report (port plan P33, Add a machine)

Base: origin/CRSP682-integration. Draft PR base: CRSP682-integration.

## Built
- `AddMachine.tsx`: step 1 reads "System of the new machine" (Linux, macOS, Windows) and "How the machine joins" with the four ways Run a command, This PC (only when the controller PC can be added), Over SSH, Installer file. A note per system. The join code line. Buttons Next, then Get the command / Download the installer / Connect and install; Add this PC for This PC; Done says Back to Pool.
- Join steps show Runners created (`runners_ready`, P11) between Agent connected and Machine ready.
- Join code is made on press (already so; kept).
- `addMachine` layout template branch removed from the page; place line is Pool > Add a machine.
- Shared Wizard kept (Q-S1: as recommended, owner answered "As recommended").
- Docs: content.md rows, CHANGES entry, machines spec R5.3a and R5.4a, change note.
- e2e: `docs/work/LOOK186-e2e.patch` (flows-machines.spec.ts); not applied under `e2e/`. `agent-installers.spec.ts` needs no change (it tests the import wizard).

## Tests
- vitest `src/screens/machines`: 138 passed. `tsc --noEmit` clean. eslint clean. docs_check --strict 0/0.

## Open questions for the owner
1. Prototype button "I ran it" comes after the command is shown; here the code is made on press, so the button before the command is Get the command. Keep?
2. Prototype "Name" field: no machine name is sent at join (agent reports it). Not built.
3. Prototype shows the SSH host key before connect with a checkbox; console asks it in a dialog after the first call. Kept the dialog.
4. Setup address (`/setup/machines/add` to `/setup/pool/machines/add`) is P38's switch; the route is unchanged.
5. `packages/ui` still holds the unused `addMachine` layout screen type and RadarAddMachine (not my files); LOOK175/P38 can delete.
6. `AgentInstallers.tsx` and `WizardScreens.ts` needed no change.
