# CRSP592 report

Causes:
1. machines `TestLinkServesStoredDependencyOverPinnedTLS` (macOS, run 47213455151, 22:11 UTC): the "wrong pin" was "00"+fingerprint[2:]; when the generated CA fingerprint starts with "00" (1 in 256) the pin equals the real one and the client is served. Fix: the wrong pin always differs in the first hex digit.
2. backup `TestCorruptBackupDeleted` (Windows, run 47207431924): test setup used store.Open (full fsync); fresh migrations exceed store.DefaultDeadline (10 s) on a slow hosted Windows disk. Fix: the backup tests open with store.OpenForTests (synchronous OFF), as the store comment prescribes.

Local: both tests -count=50 -race on Linux ok; packages backup and machines -race ok.
Hosted macOS/Windows: pending.
