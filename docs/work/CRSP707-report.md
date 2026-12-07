# CRSP707 + CRSP706 report

## CRSP707
- Go: `PRNeedsMode = "needs_mode"` replaces `not_owned` (never sent now; enum value kept in openapi for old clients). Preview carries `mode`. Codegen regenerated (Go server, Go client, TS).
- Console `RunsOnPr.tsx`: ChoiceChips "Open a pull request" / "Show the change to copy" bound to PUT runs-on-change; copy mode shows the diff per file; Switch all names how many repositories are in copy mode and offers "Choose the pull request for N repositories"; needs_mode result is Needs you with the real words, never Done. Permission words and grant guide unchanged.
- AddRepository: needs_mode shown as Needs you.
- Words in design-system next-version content.md, CHANGES C2.
- Tests: Go (TestRunsOnPRCopyModeBadTargetAndOff extended), vitest RunsOnPr (copy mode, choice, Switch all with copy repos, needs_mode result).

## CRSP706
- Could not find a `/setup/runners` link in main (v0.1.71) source: every console link goes to `/setup/pool/runners`, and `consoleAddress` maps a server-sent `/setup/runners` or `/runners` to it. Not reproduced.
- Added `src/shell/setupLinks.test.tsx`: every `/setup/...` literal in console source and every Link the controller's doctor checks send must open a screen. All pass. If the owner still sees the dead link, it came from an older build.
