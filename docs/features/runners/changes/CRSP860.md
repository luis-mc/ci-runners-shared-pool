---
change: minor
task: CRSP860
---
The pool image's extra-packages layer is now built in the machine's image build, and crsp finds the tools a repository's CI calls (rpmbuild, gpg, shellcheck, setfacl, checkmodule and the like) in its workflow steps and the scripts they call, maps them to apt packages in one data file and builds one cached layer per package set. A failed package fails the job's runner start with a plain message naming it. R5.51.
