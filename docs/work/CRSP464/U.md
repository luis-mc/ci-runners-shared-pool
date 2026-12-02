# Layout fidelity, wave 4 (U): when the prototype breaks the design system

Read `N.md`, `Q.md`, `R.md` and `common.md` first. This file adds one rule to them. It overrides "match the prototype" wherever the two collide.

## The rule

1. **The design system wins on behaviour.** Wizards (steps, locks, Stop, busy state, from the shared wizard part), actions, words (`content.md`), states and every CORE-1 to CORE-7 and UX rule. If the prototype breaks one, the app keeps the rule. Example: the add-machine wizard. The app's wizard UX is correct; the prototype's Steps, Live progress and Command boxes are not ported.
2. **The prototype wins on look.** Arrangement, spacing, type, colour tokens, frame, pane order. The design system does not forbid these, so port them.
3. **Every such difference is listed.** In the pull request body, section "Deliberate differences": route, rule ID, what the prototype does, what the app does, why. No entry, no exemption.
4. **The pixel test exempts only the listed regions** (name them in the test). Everything outside them must still match. A deliberate difference must not hide ordinary drift.
5. **The owner approves each deliberate difference** with its pair image. Never decide it alone. When unsure whether a difference is a rule or a shortcut, list it as "needs owner" and keep the app's behaviour.
6. **A prototype idea the design system should adopt** goes into `docs/design-system/next-version` first, with a `CHANGES` entry. Never change the app silently.

## First candidates to check against the rules (all layouts)

- Add a machine: the shared wizard part (Steps, Back/Next, Stop, busy state).
- Bulletin repositories: rows ticked at the start ("2 selected" against "0 selected").
- Any button the prototype enables while its work is running.

Final answer as before, plus the list of deliberate differences.
