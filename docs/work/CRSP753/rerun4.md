# CRSP753 rerun 4 (owner 08 Dec 13:35: "do not block agents"; D427-D431)
Branch CRSP753-ui-sync (continue it). Read docs/work/agent-common.md "Cloud e2e gate recipe" first.
Owner decisions, all to build now:
- D427 (your D400): the primary guard skips `.ds-table-sort` (the phone Sort is the table head's sort moved out).
- D428 (phone-card links): the card link gets a declared invisible 44 px hit box, like the ? word (UX-93) and the chip, limited to its own line height plus the row gap.
- D429: the page header's live mark (LOOK222) is a status, not an action: the primary guard does not count it. A screen whose only "action" was the live mark needs no primary.
- D430: sort buttons (33 px) and compact view tabs (32 px) get the same declared 44 px hit box (D428 pattern); the guard stays as it is.
- D431: the selected `All` chip in light mode reaches at least 4.5:1 (it measured 4.47 on CRSP770's base); fix the token, not the guard.
Also: commit your e2e spec patch (d3c1040d "spec changes as a patch") as real spec files and pass the gate with the recipe.
Rules in docs (UX-93/UX-16 text, next-version CHANGES entry), unit + design scans + ux-routes slices for the routes named in your report. Final message first line READY or NOT READY.
