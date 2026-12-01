# Bulletin screenshot pairs (CRSP511)

Dark, 1300 and 393 px. `-proto.png` is the LOOK76 prototype (head 0b81634b) at `/l/bulletin/<screen>`; `-app.png` is
the console at commit of the CRSP511 branch with the saved look `bulletin`, against the e2e mocked controller;
`-pair.png` puts them side by side (prototype left).

Screen to app route: overview `/`, machines `/pool/machines`, machine `/pool/machines/m1`, pool `/pool`, jobs
`/pool/jobs`, repositories `/setup/pool`, suggestions `/analytics`, add-machine `/setup/machines/add`, ux
`/settings/appearance`. App only (no prototype screen): doctor, help, setup.

Top-of-page pixel difference (first 900 px, RGB distance > 48): 1300 px 17.6 to 31.0 %, 393 px 29.6 to 38.8 %. The
frame (ANSI strip, banner and sysop box, shaded rules, numbered menu, place bar, trail, title, key strip) matches;
the difference is the page bodies, which are still the console's own screens restyled, not the prototype's
per-screen compositions.
