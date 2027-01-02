# CRSP929 report: S3 cache switch in AWS setup

Branch `CRSP929-s3-cache`, draft PR #1199.

## Done
- Console: pane "Cache in S3" on Setup > Pool configuration > AWS, between Limits and "AWS machines now", only while AWS is connected. Shared parts only.
- API: GET/PUT `/api/v1/aws/cache`, POST `/api/v1/aws/cache/empty` (owner for changes).
- Controller: bucket `crsp-cache-<account>-<region>`, tag `crsp-controller=<id>`, lifecycle, size trim every 5 min, off deletes files then bucket, never touches a bucket without its tag. Real S3 adapter + fake S3.
- Stack file: S3 rights on that one bucket only.
- Runners on AWS machines get no package proxy grant (nothing from the owner's machines).
- Docs: aws-overflow spec section 14, change note, design-system next-version words + CHANGES.

## Read before merge
- **No machine copies caches to or from the bucket yet.** Not in this task's scope ("create, tag, lifecycle, delete"), and per-job launch is not built. The pane words (prototype's) say machines copy caches. With the switch on, the bucket stays empty; "Last copied back/in" read "Not yet".
- D297 to D304 are not in `docs/project/content/operations/decisions.json` on any pushed branch (last: D163). Built from the task's own summary of the owner answers.
- Stacks made before this change have no S3 rights: turning on says to disconnect, delete the stack, connect again.

## Open points for the owner
1. Disconnect with the cache on leaves the bucket (the question says so). Delete it instead?
2. The bucket name shows the full account id (the decided name), though UX-18 keeps account ids short elsewhere.

## Parity with the CRSP906 prototype
Compared from the prototype source (the patch); no prototype screenshot was on the branch.
1. "Delete files not used for / Files nobody read..." is now "Delete files older than / Files this many days old are deleted by S3": S3 expires by age, not by last use.
2. Off deletes: new question text, button "Turn off and delete" (busy "Deleting"), state "Deleting the bucket".
3. The "off but the bucket still holds files" state and note are gone.
4. Turn-on question: role line and last cost line reworded for the above.
5. "Empty the cache" shows only with no unsaved change; otherwise Cancel shows.
6. The status block also shows during the first "Making the bucket".
7. Size bar uses decimal GB (as sizes are printed), prototype used GiB.
8. New: refusal messages; one bucket line in Connect Review; one line in the Disconnect question.
9. The real tab also has the page's own Save bar, so two Save buttons are on the page.

## Checks
- Branch gate (smoke): PASS on d0320727.
- `go test` aws, api, runners, cmd/crsp, addresses; vitest AWS configuration screens (43).
- Playwright settings-save-bar, settings-no-dead-bar, setup-cloud, settings-tabs, ux-action-bar: 93 passed (installed Chromium via a temporary config).
- Playwright a11y, ux-routes, ux-static: 572 passed (same config).
- Scripted render with mocked API, 8 states at 1300, 393, 360: no sideways overflow.
- No test deleted or changed to accept new behaviour; one case added to TestAddPassesThePackageProxyGrant, AWS routes added to TestAwsOperationsAnswer501's list.

## Not verified
- Real AWS (no call made). The S3 adapter and stack policy are untested against AWS.
- Full e2e and release-only lifecycle (LC-*) suites: CI.
