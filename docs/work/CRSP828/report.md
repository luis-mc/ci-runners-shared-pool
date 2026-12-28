# CRSP828 / CRSP829 / CRSP830 (group A, RELEASE-186) report

Status: STARTED

## CRSP828 stale machine states
- (a) re-probe docker after Get ready / Run checks again / heartbeat after state change: STARTED
- (b) machine Issues "Run checks again" calls same re-probe as Doctor: STARTED
- (c) next heartbeat clears No heartbeat / offline (machine and Runners page): STARTED
- (d) one fault listed once per page: STARTED
- (e) one Issues count, one source: STARTED
- (f) KVM row real version or none: STARTED
- (g) Get ready progress line at least every 15 s: STARTED

## CRSP829 fix buttons hang
- time limit on docker, wsl, cap calls (probes 10 s, fixes 60 s): STARTED
- every fix ends with result or reason; installed-but-silent wording; Components Missing only if absent: STARTED

## CRSP830 Runners pane counts and words
- rules vs live runners count, jobs line, button named by result, suggestion button: STARTED
