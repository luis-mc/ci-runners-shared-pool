# CRSP782 report

Task: Help > Settings loading stand-in scrolls sideways 4 px at 360 px (CI run 48153702541).
Branch: CRSP782-help-loading-overflow (off origin/main), release RELEASE-139.

## Steps
1. [x] Branch, report, draft PR.
2. [ ] Find the 4 px element in the stand-in and fix at cause (shared part from @crsp/ui only).
3. [ ] e2e check of the stand-in at 360, 393, 1300 px (hold the chunk, wait on the loading signal).
4. [ ] Run touched unit tests + help e2e; docs note or `Docs: none`.
5. [ ] Remove docs/work, branch gate --e2e-only, push.
