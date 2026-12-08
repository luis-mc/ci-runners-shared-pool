---
change: minor
task: CRSP750
---
CI runs each test once where it can find something new: Windows and macOS run only the Go packages with OS-specific code (Linux keeps every package with -race); ux-routes is one test per route and state with every check, mode and width inside, and it also runs the native scroll bar check; duplicate e2e cases removed.
