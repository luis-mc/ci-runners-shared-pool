---
change: minor
task: CRSP823
---
D59 changes (owner decisions of 25 and 27 Dec 2026): the SSH join takes a password typed once, as well as a key file. The controller signs in with `password` and `keyboard-interactive` and, on Linux and macOS, runs the install with `sudo -S` fed the same password once (or a separate sudo password); a first `sudo -v` refuses a user who is not an administrator before anything runs. On Windows only the sign-in changes. The password is held in memory for the one join, zeroed after, and never stored, logged, put in an audit row or a URL. New plain refusals: wrong password, and a user who is not an administrator. The key way stays. R5.3a no longer says there is no password option.
