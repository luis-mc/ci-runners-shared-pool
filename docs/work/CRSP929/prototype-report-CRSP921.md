# CRSP921 and CRSP906: local prototype report

Prototype only. Worktree `C:/w/proto-vm-s3` (branch `proto-CRSP921-906`, from `review-1207`), not pushed, no PR, no CI. Served on **port 5292** (the owner's 5291 was not touched). Layout: Radar (the prototype default), scheme Tokyo Night.

## CRSP921: Start time on the runner page
- Runner: `GameRoomPC-vm-9` (new demo runner, Windows VM on Hyper-V). Open http://127.0.0.1:5292/pool/runners/gameroompc-vm-9-r1298241201?preset=running&scheme=tokyo-night&crt=off (also reached by clicking Setup > Runners > the row).
- Overview tab, new pane "Start time": usual start (median of the last 50 starts) against the 90 s aim, longest part, one bar per stage (where the time goes), and a table of the latest 10 starts (job, each stage, total).
- Stages are the merged code's own (`hypervvm.StageOrder`): disk, create, fence, boot, guest, worded as the Doctor check `machine.vm.start` words them. Shape follows `VmStartReport`.
- Demo states (add to the address): `&vmstart=ok` (default, 1 min 12 s), `slow` (1 min 55 s, note names the longest part), `few` (3 starts), `none` (never started one).
- Screenshots (1300 and 393): `docs/work/CRSP921/vmstart-{ok,slow,few,none}-{1300,393}.png`.

## CRSP906: Cache in S3 (AWS tab)
- Open http://127.0.0.1:5292/pool/configuration/aws?preset=running&scheme=tokyo-night&crt=off (Setup > Pool > AWS tab; it shows while an account is connected).
- New pane "Cache in S3" between Limits and AWS machines now. Off by default. Tick the switch: fields (size limit 20 GB, delete files not used for 30 days), the bucket name `crsp-cache-<account>-<region>`, the cost line (about $0.023 per GB-month, $0.46 at 20 GB). Save asks once ("Turn on the S3 cache?", says what is made, the role permission, the cost). Then Making the bucket, then Ready. When on: status, last copied back, last copied in, size against the limit, size by part (git copies, dependencies, build caches), Empty the cache (asks once).
- Demo states: `?s3=off` (default), `on` (with files), `new` (on, nothing copied back yet), `kept` (off, bucket still holds files).
- Screenshots: `docs/work/CRSP906/{1-off-default,2-ticked-fields,3-confirm-turn-on,4-making,5-on-ready-empty,6-on,6-new,6-kept,7-confirm-empty}-{1300,393}.png`.

## What I changed (in the worktree)
`fleet.ts`, `data.ts`, `demo/proto/build.ts`, `demo/proto/aws.ts`, `demo/proto/index.ts`, new `demo/proto/vmstart.ts`, `demo/proto/awscache.ts`, `crsp/setup/runners/{RunnerPage.tsx,VmStartPane.tsx,words.ts}`, `setup/{AwsCache.tsx,AwsOverflow.tsx}`. Walk scripts `walk921.mjs`, `walk906.mjs` (in the worktree root). Typecheck: no new errors (6 old ones in `ia11.ts` and `AddMachine.tsx` remain). No overflow at 1300 or 393.

## Questions for the owner
CRSP921
1. The task text named stages "clone parent disk, boot, guest service ready, runner ready". The merged code has five: disk, create, fence (closing the network), boot, guest. I used the code's. OK?
2. Runner page or machine page? The recorder is per machine; every Windows VM runner on a machine would show the same medians. Show it on each runner (as built) or only on the machine page?
3. The report does not send the start time or the repository per start (the recorder keeps the time). The prototype shows both: add them to the API?
4. "Usual start" is the median of the last 50 starts. Below 10 starts the page says so. Is 10 the right line (runners R6.5 says 20)?
5. A VM runner now reads "Ephemeral VM" instead of "Ephemeral container". OK?
6. The demo pool gets one new Windows VM runner on GameRoomPC; this adds a runner to counts on other pages. Keep it in the one world?

CRSP906
7. Who makes the bucket: crsp by API (the AWS role then needs bucket create plus read and write) or the CloudFormation stack file (you apply a stack update)? The prototype assumes crsp makes it.
8. Bucket name `crsp-cache-<account>-<region>`: OK? Tag `crsp-controller=<id>`.
9. Turning it off keeps the bucket and files (you pay until Empty the cache). Or delete on off?
10. Defaults: size limit 20 GB (oldest first), expire after 30 days unused. Confirm or change.
11. Should the switch also work when AWS is off as a place (persistent AWS machines only)? Now the pane shows whenever an account is connected.
12. Cost line uses S3 Standard at about $0.023 per GB-month for all regions. Show per-region price or keep "about"?
13. "Keeps no job logs, no secrets, no artifacts": is it right that workflow secrets are never stored? Caches could hold them by accident; confirm the wording.
14. Should the AWS budget (monthly limit) count the S3 cost too?
15. Layout: I used Radar (prototype default). Which layout is your active one, if not Radar?

Not done: nothing pushed or shipped; no spec change note (prototype first).
