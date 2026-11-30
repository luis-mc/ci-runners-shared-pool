# CRSP465 + CRSP466 report (in progress)

A1 CRSP465: theme data moved to packages/ui/src/themeData.ts (old path re-exports); Palette gains onok, onwaiting, onproblem, onnote; gen-themes keys tokens.css by data-theme-id (old data-theme-name and data-pal selectors kept); data-theme-id set by theme-init.js, applyThemeName/applyPalette, ThemePreview, swatches.
New key values equal the old computed text colours: every pair already passed 4.5:1 in all 24 forms, so no key was adjusted. Declaration set of tokens.css identical before and after.
