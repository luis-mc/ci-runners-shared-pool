# LOOK214 parity: console Doctor and Help features, and where each lands in the prototype

Source: `apps/controller-console/src/screens/doctor/*` and `screens/help/*` on `origin/CRSP724-integration`.
Prototype: `apps/ci-run-prototype/src/doctor214.tsx`, `help214.tsx`, `helptopics214.tsx`.

## Doctor (`/doctor`, admin only)

| Console feature | Prototype place |
|---|---|
| Live lead "N things need you. X of N checks pass." | Status line with the shared live mark: `4 to fix, 91 pass · 14:02` |
| Live reload of findings (version stream), run polled | Values follow the sim clock (`useSim`); no refresh button |
| Auto-run when the last run is stale | Sim: checks are always fresh; `Run checks again` stays (Passing pane action) |
| Running state "Running the doctor. N checks done" + Progress | `Run checks again` busy state (shared Button busy) |
| Empty state: no run yet, "Run checks" | `?show=norun`: live line "No check has run yet." + primary `Run checks` |
| "Nothing to fix. Every check passes." | `?show=healthy`: the status line alone ("Nothing to fix, 95 pass") |
| Pane "Needs you" with FindingRow per problem | Pane "To fix": shared `Table`, one row per problem: glyph, object link, short what, Fix button |
| Status word per action (draining, offline, GitHub only, crsp only, left over, problem) | Level glyph (`Status iconOnly`, word kept for screen readers and tooltip) |
| "Fix it" with busy words per fix | Row button verb + object (`Remove old-win-9`), busy label in the row; row leaves when fixed |
| "Fix it: crsp will <does>" | Row expand "Fix does" |
| Asks first (restart_agent, clean_disk, registration removals) | Shared `Dialog` with the danger button (`Remove old-win-9`, `Delete docker-4`) |
| Fold "Details": what crsp saw, target, needs an administrator, fix command | Row expand: `FactGrid` (Why, Fix does, crsp saw, Target, Needs an admin) + `CodeBlock` command |
| Link "Open <subject>" | Object name in the row is the link to its page |
| "I'll do it myself" steps per OS + "I did this, check again" | Row expand Disclosure with the steps and the check-again button; an unreachable machine's row button is `I did this, check again` |
| Capacity hint (add a Mac) | `mac-queue` row action `Add a Mac` opens Add a machine |
| Runner leftovers pane: Remove N items, per item result, progress | Row `Remove 22` (danger) opens the existing leftovers pane; progress `Removing i of n` in the row |
| runner.logon Start / redetect | Runner trouble rows (`Register pool-6`, `Remove tart-2`, `Replace host-2`) |
| Fix all N, stops at first failure, skips asks-first | ActionBar `Fix all N` when 2+ safe fixes; asks-first fixes left out; status "Fixing N" |
| Non-admin: disabled with reason | `?show=role=viewer`: every fix and run button disabled, reason "Admins only." |
| Pane "Checks", one fold per area "Area: N pass, M with a problem above" | Pane "Passing", one folded line per group "Pool 12 pass" (no repeats of problems); expand = compact rows |
| Problem list again inside Checks | Removed (owner: no repeats) |
| Webhook advanced (public address, polling) | `More` section (shared `MoreSection`): last full check, webhook address, events mode |
| TopFinding banner on Overview | Overview Warnings card (unchanged), links now via `objectPath` from doctor214 |
| Problems on machine, runner, repository, Machines pages | Same `ProblemsPane` / `ProblemTable` (one implementation) |
| Doctor link per fix to help | Row expand link to `/help/<fix topic>` |

## Help (`/help`)

| Console feature | Prototype place |
|---|---|
| Tabs What crsp is / How crsp decides / How do I... / Words | Docs-site layout: left topic tree (Getting started, Concepts, Guides, Reference), search, one topic per address `/help/<topic>` |
| Pane What crsp is + flow + live numbers | Topic "What crsp is" (Getting started) |
| What you do (Add a machine, Add a repository, Push) | Topics "Add a machine", "Add a repository" with links into the console |
| Where a job goes (5 boxes), Why a job waits, Limits, Images, Order | Concept topics "How crsp picks a machine", "Limits", "Runner kinds and sizes", "The pool" |
| 8 How do I answers (runs-on value, add machine, why waits, why failed, re-run, macOS, less of my PC, fix a problem) | Guide topics, one per task, plus one per Doctor fix |
| Words tab (8 terms) and 5 popover terms | Reference "Words" glossary (old Now/History words dropped) |
| `?tab=` / `#hash` deep links | `/help/<topic>#<heading>` (`helpPath`) |
| HowCrspWorks strip on Overview, JobPathPicture | Not in the prototype Overview today; unchanged (out of scope) |
