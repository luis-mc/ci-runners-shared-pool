# LOOK226 report: compact chips (D373)

Status: READY (local checks pass, branch pushed). Branch `LOOK226-compact-chips` from `origin/LOOK145-review-1207`. No PR, no CI (owner).

## What changed
- **One shared chip part** `Chip` (`packages/ui/src/components/Controls.tsx`): one text line, 28 px tall (`--ds-space-5` + `--ds-space-1`), `--ds-space-2` side padding, `--ds-space-1` between chips, `--ds-space-2` between lines. Invisible `::after` box keeps a 44 px hit area (`--ds-target-min`, UX-16); line gap is set so two hit areas never cover a chip.
- **On** = outline + accent text + bold + light tint, no solid fill. **Off** = muted border. State mark (`Status` icon) before, muted `meta` (n/m · time) after, bold `count`, `clip` (ellipsis at 28ch, whole text as `title` + accessible name), `removes` (muted ×).
- **`ChipRow`**: named group, optional lead word (*Show*). With `scroll`: if wrapping would take > 2 lines at a desk (> 1 on a phone, < 700 px) it stays one line inside `HScroll` (UX-97) with faded edges; *Every run* stays first.
- Uses of the part: `Chips` (every filter-chip row), `FilterBar` folded phone bar's active-filter chips (LOOK221), Runs > Timeline `RunPicker` (prototype), and `ChoiceChips` (component 106) takes the same size and on look (radio dot drawn at icon size inside the chip).
- Radar layout: dropped its solid fill and wide padding for chips; keeps square corners only.
- Prototype: `proto.css` `.p-runpick*` rules removed (page CSS gone); new words in `words.ts` (*Show*, *Every run*, *Runs on the timeline*).
- e2e helper `ux-guards.ts` touch check reads a chip's `::after` hit area (like the term-help button). No spec file changed.
- Docs: next-version components.md 12 and 106, content.md, CHANGES (LOOK226), change note `features/web-console/changes/LOOK226.md`, review visuals regenerated, docs_check --strict 0/0.

## Run picker height (Runs > Timeline, `?view=timeline`, 7 chips)
| Width | Before | After |
|---|---|---|
| 1300 px | 124 px (3 lines, 36 px chips) | 64 px (2 lines, 28 px chips) |
| 393 px | 385 px (7 lines, 44-49 px chips) | 92 px (1 scrolling line + scroll track) |
| 360 px | 556 px (77 px chips, titles wrapped) | 92 px |

Screenshots: `picker-before-*.png`, `picker-after-*.png`.

## Pages that use the part (checked headless at 1300, 393, 360)
`/runs?view=timeline` (picker), `/runs`, `/runs/history`, `/jobs` (state chips), `/pool/repositories` (state chips), `/pool/machines`, `/pool/runners`, `/settings/audit`, `/analytics/suggestions`, `/analytics/savings`, `/analytics/elsewhere`, `/research`, every list with a filter on at phone width (active-filter chips), `/pool/runs7?preset=runfail` Re-run dialog (choice chips). 26 chip pages crawled: 0 console errors, 0 sideways scroll, 0 chip overlaps, every chip 28 px.

## Checks
- Prototype typecheck: pass.
- `packages/ui` vitest: 136 files, 1415 tests pass (new `Chip.test.tsx`; `ChoiceChips.test.tsx` selected-look assertion updated to the outline contract).
- `scripts/design` vitest: 12 files, 240 tests pass.
- controller-console tests touching chips/filters: 14 files, 192 tests pass.
- docs_check --strict: 0 errors, 0 warnings.

## Notes for the owner
- Line gap between wrapped chip lines is 8 px (brief said 4-6 px): needed so the 44 px hit areas of two lines never cover a chip. Gap between chips on a line is 4 px.
- On a phone the scrolling picker shows the shared `HScroll` text track under the line (UX-97 says every sideways scroll box has it); that is most of the 92 px.
- Other layouts (Prompt, Classic, Bulletin, Mission, Terminal) keep their own chip corner/colour overrides; Prompt still fills an on chip. Not changed (default prototype layout is Radar). Say if those should follow.
- Not touched: LOOK223 (Table header), LOOK225 (Segmented).

Checklist: CORE-1, CORE-3, CORE-6 checked; design system next-version (v4 + next-version): components 12, 106, 93; UX-16, UX-17, UX-97; content (new words). Shared parts: `Chip`, `ChipRow`, `Chips`, `HScroll`, `Status`. No hand-made button, no `style=`, page CSS removed.
