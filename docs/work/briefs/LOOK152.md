# LOOK152: prototype cards keep the console's original look and colours

STEP ZERO: `git fetch origin CRSP590-work-notes && git show origin/CRSP590-work-notes:docs/work/agent-common.md` and follow it. Branch `LOOK152-proto-cards` off **origin/LOOK145-prototype-review**, push first, DRAFT PR into `LOOK145-prototype-review`. Repo PUBLIC. Never --no-verify, never touch .gitleaksignore/.gitleaks.toml, no AI attribution, never force-push. Another agent (LOOK150) changes the prototype's Setup machines list and Add runners pane at the same time: do not touch those. Final message: READY or NOT READY, head sha, PR, what changed, screenshot paths, tests.

Owner (05 Dec 20:00), comparing the console Overview to the prototype Now: "keep the original layout in console colors, e.g. in the cards; update prototype".

Console today (`apps/controller-console`, Overview stat cards; shared `packages/ui` StatTile/card parts and tokens): each card has a **coloured left bar and a coloured label by state** (Running green ✓, Starting cyan ▶, Queued yellow ◷, No runner fits red ✕, Minutes saved / Money saved blue-grey), a big number with a small unit, and a coloured link line "Open the running jobs ›". The prototype Now cards (Running, Waiting, "Failed, last 15 min") are plain grey boxes.

Do: in `apps/ci-run-prototype`, every summary card (Now's Running / Waiting / Failed cards, and any other card row in the prototype: Analytics landing tiles, Doctor summary, machine meters if they are cards) uses the console's card part and its state tones: same left bar, label colour, icon, number + unit size, link colour, in every layout and both themes. Use the shared `packages/ui` part and tokens the console uses; no app CSS, no hand-made card. Keep the prototype's words and content (e.g. "0 of 20 runners busy on 5 machines", "See them ›"). Tone by meaning: running = ok/green, waiting = warn/yellow, failed = problem/red, starting = info/cyan, neutral facts = muted.

Check every layout at 360, 393 and 1300 px with the prototype's own tests; screenshots of Now in radar (dark) and one light layout under `docs/work/shots/LOOK152/` on your branch.
