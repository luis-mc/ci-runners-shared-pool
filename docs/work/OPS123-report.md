# OPS123 report
Root cause: container runner Clean up now only wiped deps, never ran clean.sh nor sent cleaned_now; ask ended by the 3 min limit. No auto heal. Old same-name GitHub registrations were treated as owned.
(c) 65-min cut: no drain path in code cuts a job (drain, update, runner swap all wait; tests exist). Not reproduced; see PR body.
