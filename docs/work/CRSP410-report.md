# CRSP410 report
Status: READY. See PR body for the before/after tables.
Root causes: live wrapper hid timeline/batch/commit readers (fixed with jobsdata.As); repos page waited on GitHub (stored first, single-flight background refresh, parallel permission checks).
No frontend files touched.
