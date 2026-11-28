---
change: minor
task: CRSP407
---
The runs-on pull request moves a job whose `runs-on` names a GitHub-hosted runner as a literal (`ubuntu-*`, `windows-*`, `macos-*`, with or without a version, bare, quoted or as a one-item list on one line) to `${{ fromJSON(vars.CRSP_<JOB> || vars.CRSP_RUNS_ON_<OS>) }}` with no hosted default (owner decision D174: those workflows run only on crsp). A matrix or input expression, a self-hosted label list and a multi-line `runs-on` are left and named as before; a patched file patches to nothing. The preview and the pull request body say these jobs will no longer run on GitHub-hosted runners and need `CRSP_RUNS_ON_<OS>`, and the preview names a pool that is off for the repository and a missing variable. The doctor (R5.30) warns "runs on GitHub-hosted, not crsp" for such a job, with the pull request as the fix, and reads it as routed once patched (R5.107, R5.113).
