# LOOK462: push plan (17 Dec 16:20)

#1079 and your old draft #1080 were merged/closed at 14:57 by a tool; that is known. Your fixes are good; finish like this:
1. Keep your local commit. When your e2e gate run ends PASS: `git fetch origin main && git merge origin/main` (main = 3ac08112 = same tree as 6275859e, so it should be clean).
2. Push your branch as `LOOK462-r175-ci-fix` (recreate it on origin) and open a NEW draft PR to main titled 'LOOK462: RELEASE-175 CI fix'. Body: status, fixes, the D693 changed-tests list (test, decision, old -> new).
3. Do not open a ready PR and do not merge: the orchestrator joins your branch into LOOK462-integration (which already carries LOOK429) and opens the one ready PR.
If the gate shows a real failure, fix it first; if unexplained, write it in the PR body and stop.
