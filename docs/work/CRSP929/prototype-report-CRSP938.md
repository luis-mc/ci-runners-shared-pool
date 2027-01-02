# CRSP938: Windows bases on the Images page (local prototype)

Prototype only. Worktree `C:/w/proto-vm-s3` (branch `proto-CRSP921-906`). Nothing committed or pushed. Radar layout, Tokyo Night.

## Open it
http://127.0.0.1:5292/pool/configuration/images?preset=running&scheme=tokyo-night&crt=off

Server: vite on port 5292, node PID 5544.

Without `winbase` the demo has two bases: the Server 2025 evaluation (Built, default) and a Windows 11 own ISO (Building). Presets: `&winbase=none`, `downloading`, `building`, `expiring`, `expired`, `own`, `error`. `&winbase=two` goes back to the two bases (the choice is kept for the tab).

## What is there
A "Windows bases" pane above "Images in the registry", one row per ISO: edition and source (Evaluation download or Own ISO), file name and short hash, evaluation end (evaluation only), state (Missing, Downloading, Importing, Building, Built, Expires soon, Expired, Error). One row is marked Default; other built rows have "Make default". Row actions: Stop download, import or build; Download a new evaluation; Rebuild with a new evaluation; Try again. "Add a base" opens Download evaluation or Use my ISO ("Choose ISO file", the system file browser, `.iso`; name, size and short hash once picked). No licence key field. The evaluation choice is disabled while that evaluation is already listed. The two choices stay stacked (shared part as is).

## Open points
- **Upload of 5 to 9 GB.** A browser file picker gives no path, so crsp must import the file: upload and copy it to the controller's disk. A browser upload of that size is not solved: resume after a drop, the size limit of the server and any proxy, free disk on the controller, and what happens if the tab is closed. The prototype fakes the transfer.
- The short hash shown when a file is picked is demo data. A real hash covers the whole file and would be computed by crsp during or after the import.
- The build takes 45 to 90 minutes; the demo finishes a started one in 8 seconds (preset rows stand still).
- `/api/v1/windows/bases` does not exist in the contract.

## Questions
1. Removing a base is not drawn. Add "Remove"?
2. A new evaluation is drawn in the same row. The old image should stay in use until the new one passes its test; should the row show both?
3. A row in state Missing is not drawn by any preset; with no base at all the pane shows an empty text.

## Screenshots
`C:/Users/Luis/AppData/Local/Temp/claude/794ea5571bcdd477/7c008945-0ada-44c2-a2f7-9a62f0921074/scratchpad/shots938/`, each at 1300, 393 and 360 (the older single-choice shots are removed): `two`, `none`, `downloading`, `building`, `expiring`, `expired`, `own`, `error`, `add-evaluation`, `add-own`, `add-own-chosen`, `add-own-importing`, `made-default`.

## Checks
- `node walk938.mjs` (rewritten for the list): passes, 0 fails, no sideways overflow at 1300, 393, 360.
- Typecheck: no errors in the new or touched files; old ones in `ia11.ts` and `AddMachine.tsx` remain.

## Design rules (v4)
- CORE-1, CORE-2: shared parts only (Pane, Table, Status, Progress, Code, DateTime, ChoiceChips, FileField, Facts, Message, ActionBar, Button).
- CORE-3: plain words; no file paths. CORE-4: only actions that apply to the row.
- CORE-5: at most one primary in the pane (inside "Add a base"). A registry recommendation also draws a page primary.
- CORE-6: not a wizard. CORE-7: no test of its own.
- One change to a shared part, in the prototype's snapshot only (`themes-css/snap/ui/components/FileField.tsx`): an optional `chooseLabel` for the button words, and sizes above 1 GB read in GB. Recorded in `next-version/CHANGES.md`; `components.md` is not updated.

## Files
- New: `themes-css/demo/proto/winbase.ts`, `themes-css/snap/console/screens/images/WindowsBasePane.tsx`, `walk938.mjs`.
- Edited: `demo/proto/index.ts`, `screens/images/tabs/ImagesTab.tsx`, `snap/ui/components/FileField.tsx`, `docs/design-system/next-version/{content.md,CHANGES.md}`.
