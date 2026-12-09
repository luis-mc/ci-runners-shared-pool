# CRSP782 report: NOT READY

Task: Help > Settings loading stand-in scrolls sideways 4 px at 360 px (CI run 48153702541).
Branch CRSP782-help-loading-overflow (off origin/main 7d7d40f0), draft PR #964, release RELEASE-139.

## Done
- Toolchain per agent-common.md (Node 24, go1.27.4, gitleaks 8.30.1, golangci-lint 2.15.0, dev-standards, Playwright via chromium-1243 links); bin/crsp built from this branch.
- Draft PR opened first.

## Finding: the brief's premise does not hold
- CI log of run 48153702541 (job "e2e shard 3"): the failure is help.spec.ts:134, `/help/settings`, received 4 at 360 px only (393, 1278, 1300 pass).
- Line 134 in that run equals line 134 on main today, so the CRSP781 waits (loading text count 0, `Network ports` link visible) were already in place and passed before the measure. The 4 px is therefore measured on the LOADED Settings list, not on the stand-in.
- Locally, with this branch's build, no overflow is found anywhere:
  - stand-in held on (route holds the SettingsScreens chunk), 360/393/1300 px, 10 layouts (current, bulletin, mission, neon, phosphor, pixel, prompt, radar, sheet, gates), scrollWidth sampled for 2 s: always equal to clientWidth;
  - text size 100-160 %, no overflow;
  - rAF sampling from document start through navigation /help/settings, /help/what, /help/settings at 360/393/1300: no frame with overflow;
  - help.spec.ts "360 px" passes 3 of 3.
- So the 4 px is not reproducible here (cloud box has other fonts than the CI runner), and the element is not identified. Fixing blind would be a guess.
- Side observation, not an overflow: the stand-in progress bar (`.ds-state` is a grid with `justify-items: start`) is only 38 px wide in the Terminal look; its 20 cells are 0 px wide, so the bar draws nothing. Separate defect, left alone.

## Needed to continue
One of: the Playwright trace / screenshot / error-context.md artifact of that CI failure (artifact `test-results` of job e2e shard 3), or confirmation that the failing state is the loaded list. With the element named, the fix is in the shared part and the e2e check (hold the chunk, wait on `Loading the settings`, run measureDomLayout at 360/393/1300) can be added.

## Not done
Fix, e2e check of the stand-in, change note. No spec, known list or assertion was touched.
