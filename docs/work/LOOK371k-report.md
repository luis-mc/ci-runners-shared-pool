# LOOK371k report: LOOK361-look-compact (RELEASE-166)

NOT READY for merge: one failing test that no recorded decision explains.

- Merged origin/LOOK371-integration (LOOK359-terminal-crt, CRSP818-join-command). CHANGES.md: union, each C-ID once. Generated docs rebuilt with the pinned docs index.
- Changed tests (owner-decided compact Look, LOOK361/LOOK364): see the PR body.

## Failing, unexplained (not changed)

`e2e/tests/web-console/update-window-time.spec.ts:154` (4 cases: current and bulletin, at 393 and 1300 px): "radios on one edge". Settings, Updates: the option with the time pickers is a bordered box with 12 px padding, the other two options are plain rows, so the first radio sits 13 px right of the other two (x 30.8 against 17.8). The spec is identical on LOOK357-port-config and LOOK361-look-compact; it passes on LOOK357 alone and fails on LOOK361 alone, so it is not a merge effect. The LOOK364 text (every option a light box with room around the radio) would box all options; only the structured one is boxed. Not changed: no decision says the radios may differ. Needs the owner or a fix in the component CSS.
