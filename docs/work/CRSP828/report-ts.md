# CRSP828 / 829 / 830 console (TypeScript) report

Status: DONE (pushed if the pre-push hook allowed; see final reply)

- (b) Run checks again on machine Issues: shows when count>0; redetect each machine, then doctor run scope {machines}; busy Checking; error line; reloads findings, machines, runners: FIXED
- (c) offline/No heartbeat: UI derives from server state only (no client cache); machine page runners read now follows live 'runners' version and reloads: CHECKED, small fix
- (d) one fault once: machineIssues dedupes by check+subject; engine-finding hides its Docker/WSL component row: FIXED
- (e) one count: machineIssues narrows findings to the machines shown (list == page): FIXED
- (f) KVM version: real version, empty, or "not reported"; never "not installed": FIXED
- CRSP829: 90 s client limit in useFixes ("Did not finish in 90 s", button works again); Components "Does not answer" when present but not usable: FIXED
- CRSP830: counts line, jobs line, Create N button, suggestion button label: FIXED
- Tests changed: RunnerProposal.test.tsx (button "Turn on Linux containers" -> "Create 24 Linux runners", per the CRSP830 brief, no D id)
