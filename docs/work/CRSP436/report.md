# CRSP436 report (kept current)

Branch CRSP436-website-diff-first from origin/main 6e8bfb9b. Prototype head used: 376a7f8d (no Security page).

## Done
- Step 2: prototype files moved into apps/web/src (c06/, kit/, site/, content.ts), version E only; Security removed everywhere.
- Step 3: real paths, one HTML file per page, hydration of the same tree; no-script rendering of wizard (both ways, all steps), explorer (all tabs), command systems.
- Step 5 (in): Download rows from the release (installers only), no sample numbers.

## Next
- Steps 4, 6, 7, 8 (fonts/themes checked in browser, release workflow install scripts, tests/spec/docs, proof).

## Failing checks
- scripts/design no-app-css and raw-controls guards fail on apps/web (stylesheets, class names the shared UI does not define, raw buttons). Cannot be fixed without redrawing the approved design. Not touched; needs an owner decision.

## New words for owner review
(none yet)

## Open facts
- Whole-site hydration makes the client script ~140 kB gzip (R6.1 says under 50 kB).
